// Chatbot de terminal: uma sessão por id, presa ao cliente, com a memória da versão escolhida.
// uso: npm run chat -- --cliente c03 --versao v0|v1|v2 [--sessao <id>] [--mostrar-memoria]
import { randomUUID } from "node:crypto";
import * as readline from "node:readline/promises";
import { mensagemDeConfiguracao, responder, responderStream } from "./clients/llm.ts";
import { ErroLLM } from "./clients/erros.ts";
import type { Responder } from "./clients/tipos.ts";
import { abrirBancoDoCli, exigirCliente, lerArgumentos } from "./chat/argumentos.ts";
import { Janela } from "./conversa/janela.ts";
import { abrirSessao, ErroSessaoDeOutroCliente } from "./conversa/sessoes.ts";
import { encerrarSessao, responderTurno } from "./atendimento/turno.ts";
import { recuperarMemoria } from "./memoria/recuperacao.ts";
import { lerEmpresa } from "./memoria/seed.ts";
import { withRetry } from "./utils/withRetry.ts";

const LIMITE_TOKENS_CONVERSA = 1500;

function sair(mensagem: string): never {
    console.error(mensagem);
    process.exit(1);
}

let args: ReturnType<typeof lerArgumentos>;
try { args = lerArgumentos(process.argv.slice(2)); } catch (e) { sair((e as Error).message); }

const db = abrirBancoDoCli();
let cliente;
try { cliente = exigirCliente(db, args.clienteId); } catch (e) { sair((e as Error).message); }

const sessaoId = args.sessaoId ?? randomUUID();
let historico;
try { historico = abrirSessao(db, sessaoId, args.clienteId); } catch (e) {
    if (e instanceof ErroSessaoDeOutroCliente) sair(e.message);
    throw e;
}

const { dataReferencia, nome } = lerEmpresa();
const llm: Responder = (m, o) => withRetry(() => responder(m, o));
const janela = new Janela(historico);
const falasPendentes: string[] = []; // falas desta execução que ainda não passaram pela extração

console.log(`${nome} · cliente ${cliente.razaoSocial} · versão ${args.versao} · sessão ${sessaoId}`);
if (historico.length > 0) console.log(`(sessão retomada com ${historico.length} mensagens)`);

let encerrada = false;
async function encerrar() {
    if (encerrada) return;
    encerrada = true;
    try {
        const e = await encerrarSessao({ llm, db, clienteId: args.clienteId, sessaoId, falasDoCliente: falasPendentes, dataReferencia });
        for (const f of e.aceitos) console.log(`[memória] gravado: ${f.chave} = ${f.valor}`);
        if (e.falhou) console.log("[memória] a extração falhou; nada gravado desta sessão");
    } catch (erro) {
        console.error(`[memória] erro na extração: ${erro instanceof Error ? erro.message : erro}`);
    }
    console.log(`Para continuar esta conversa: npm run chat -- --cliente ${args.clienteId} --versao ${args.versao} --sessao ${sessaoId}`);
}

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
rl.on("SIGINT", () => rl.close());

while (true) {
    let mensagem: string;
    try { mensagem = await rl.question("\nVocê: "); } catch { break; } // Ctrl+C ou fim da entrada
    if (mensagem.trim().toLowerCase() === "sair") break;
    if (args.mostrarMemoria) {
        const m = recuperarMemoria(db, args.versao, args.clienteId, mensagem);
        console.log(`[memória: ${m.blocos.join(", ") || "nenhuma"} · ${m.tokens} tokens]`);
    }
    process.stdout.write("Assistente: ");
    try {
        const r = await responderTurno({
            llm, db, versao: args.versao, clienteId: args.clienteId, sessaoId, janela, mensagem, dataReferencia,
            limiteTokens: LIMITE_TOKENS_CONVERSA, llmStream: responderStream, aoMostrar: (t) => process.stdout.write(t),
        });
        falasPendentes.push(mensagem);
        for (const f of r.falasExtraidas) {
            const i = falasPendentes.indexOf(f);
            if (i >= 0) falasPendentes.splice(i, 1);
        }
        if (r.comprimiu) console.log("\n[conversa comprimida: as mensagens antigas viraram resumo]");
        for (const f of r.fatosGravados) console.log(`[memória] gravado: ${f}`);
        if (r.guarda !== "passou") console.log(`\n[guarda: ${r.guarda}]`);
        process.stdout.write("\n");
    } catch (erro) {
        if (erro instanceof ErroLLM) console.error(`\n[erro] ${mensagemDeConfiguracao(erro)}`);
        else console.error(`\n[erro] ${erro instanceof Error ? erro.message : erro}`);
    }
}
rl.close();
await encerrar();
