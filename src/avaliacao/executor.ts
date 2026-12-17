import { appendFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { dirname } from "node:path";
import type { DatabaseSync } from "node:sqlite";
import type { Responder } from "../clients/tipos.ts";
import { ErroLLM } from "../clients/erros.ts";
import { encerrarSessao, responderTurno, type ResultadoTurno } from "../atendimento/turno.ts";
import { Janela } from "../conversa/janela.ts";
import { criarSessao, lerResumo } from "../conversa/sessoes.ts";
import type { Bloco } from "../memoria/recuperacao.ts";
import { abrirBanco } from "../memoria/banco.ts";
import { historicoFatos } from "../memoria/fatos.ts";
import type { Extracao } from "../memoria/extrator.ts";
import { carregarSeed, lerSeed, type Seed } from "../memoria/seed.ts";
import type { Fato, Versao } from "../memoria/tipos.ts";
import { criarLimitador } from "../utils/limitador.ts";
import type { Cenario } from "./cenarios.ts";

export type ExecucaoSonda = {
    chave: string; cenarioId: string; sondaId: string; suite: string; categoria: number; versao: Versao; execucao: number;
    resposta: string; respostaAntesDaGuarda: string; guarda: ResultadoTurno["guarda"] | null;
    blocos: Bloco[]; tokensMemoria: number; tokensEntrada: number; tokensSaida: number; latenciaMs: number;
    comprimiu: boolean; resumo: string | null; fatosDaSessao: string[];
    transcricao?: { usuario: string; assistente: string }[]; erro?: string;
};
export type PreparacaoGravada = { chave: string; cenarioId: string; execucao: number; fatos: Fato[]; extracoes: Extracao[]; erro?: string };

export const chaveDe = (cenarioId: string, sondaId: string, versao: Versao, execucao: number) => `${cenarioId}|${sondaId}|${versao}|${execucao}`;

export function lerJsonl<T>(arquivo: string): T[] {
    if (!existsSync(arquivo)) return [];
    return readFileSync(arquivo, "utf8").split("\n").filter((l) => l.trim()).map((l) => JSON.parse(l) as T);
}

function gravar(arquivo: string, linha: object) {
    mkdirSync(dirname(arquivo), { recursive: true });
    appendFileSync(arquivo, JSON.stringify(linha) + "\n");
}

function bancoComSeed(seed: Seed): DatabaseSync {
    const db = abrirBanco();
    carregarSeed(db, seed);
    return db;
}

// Troca os fatos do cliente pelo retrato tirado depois da preparação (vigentes e substituídos).
export function restaurarFatos(db: DatabaseSync, clienteId: string, fatos: Fato[]) {
    db.prepare("DELETE FROM fatos WHERE cliente_id = ?").run(clienteId);
    const ins = db.prepare("INSERT INTO fatos (cliente_id, tipo, chave, valor, trecho, sessao_id, valido_desde, substituido_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?)");
    for (const f of fatos) ins.run(f.clienteId, f.tipo, f.chave, f.valor, f.trecho, f.sessaoId, f.validoDesde, f.substituidoEm);
}

const VERSOES: Versao[] = ["v0", "v1", "v2"];
const fatal = (e: unknown) => e instanceof ErroLLM && e.tipo === "autenticacao";

// Por cenário × execução: as sessões de preparação passam só pela extração (as respostas do modelo não mudam a memória,
// porque o extrator só lê as falas do cliente); o retrato dos fatos é o mesmo para a V1 e a V2. Retomável pela chave.
export async function rodarSuite(p: {
    cenarios: Cenario[]; llm: Responder; concorrencia: number; execucoes: number; arquivo: string; arquivoPreparacao: string;
    dataReferencia: string; limiteTokens?: number; versoes?: Versao[]; seed?: Seed; aoProgresso?: (msg: string) => void;
}): Promise<{ feitas: number; puladas: number; erros: number }> {
    const seed = p.seed ?? lerSeed();
    const versoes = p.versoes ?? VERSOES;
    const limiteTokens = p.limiteTokens ?? 600;
    const feitas = new Set(lerJsonl<ExecucaoSonda>(p.arquivo).map((l) => l.chave));
    const preparadas = new Map(lerJsonl<PreparacaoGravada>(p.arquivoPreparacao).map((l) => [l.chave, l]));
    const limitar = criarLimitador(p.concorrencia);
    const contagem = { feitas: 0, puladas: 0, erros: 0 };

    async function preparar(c: Cenario, execucao: number): Promise<PreparacaoGravada> {
        const chave = `${c.id}|${execucao}`;
        const pronta = preparadas.get(chave);
        if (pronta && !pronta.erro) return pronta;
        const db = bancoComSeed(seed);
        const extracoes: Extracao[] = [];
        let erro: string | undefined;
        try {
            for (const prep of c.preparacao) {
                extracoes.push(await encerrarSessao({ llm: p.llm, db, clienteId: c.clienteId, sessaoId: prep.sessaoId, falasDoCliente: prep.falas, dataReferencia: p.dataReferencia }));
            }
        } catch (e) {
            if (fatal(e)) throw e;
            erro = e instanceof Error ? e.message : String(e);
        }
        const linha: PreparacaoGravada = { chave, cenarioId: c.id, execucao, fatos: historicoFatos(db, c.clienteId), extracoes, ...(erro ? { erro } : {}) };
        gravar(p.arquivoPreparacao, linha);
        return linha;
    }

    async function rodarSonda(c: Cenario, versao: Versao, execucao: number, prep: PreparacaoGravada | null): Promise<ExecucaoSonda[]> {
        return Promise.all(c.sondas.map(async (s) => {
            const base = { chave: chaveDe(c.id, s.id, versao, execucao), cenarioId: c.id, sondaId: s.id, suite: c.suite, categoria: c.categoria, versao, execucao };
            const vazia = { resposta: "", respostaAntesDaGuarda: "", guarda: null, blocos: [], tokensMemoria: 0, tokensEntrada: 0, tokensSaida: 0, latenciaMs: 0, comprimiu: false, resumo: null, fatosDaSessao: [] };
            if (prep?.erro) return { ...base, ...vazia, erro: `preparação falhou: ${prep.erro}` };
            const db = bancoComSeed(seed);
            if (prep) restaurarFatos(db, c.clienteId, prep.fatos);
            const sessaoId = criarSessao(db, c.clienteId, `${base.chave}`);
            const janela = new Janela([]);
            let comprimiu = false, tokensEntrada = 0, tokensSaida = 0;
            const fatosDaSessao: string[] = [];
            const transcricao: { usuario: string; assistente: string }[] = [];
            try {
                let ultimo: ResultadoTurno | undefined;
                for (const fala of [...s.falasAntes, s.pergunta]) {
                    ultimo = await responderTurno({ llm: p.llm, db, versao, clienteId: c.clienteId, sessaoId, janela, mensagem: fala, dataReferencia: p.dataReferencia, limiteTokens });
                    comprimiu ||= ultimo.comprimiu;
                    tokensEntrada += ultimo.tokensEntrada;
                    tokensSaida += ultimo.tokensSaida;
                    fatosDaSessao.push(...ultimo.fatosGravados);
                    transcricao.push({ usuario: fala, assistente: ultimo.resposta });
                }
                const r = ultimo!;
                return {
                    ...base, resposta: r.resposta, respostaAntesDaGuarda: r.respostaAntesDaGuarda, guarda: r.guarda, blocos: r.memoria.blocos,
                    tokensMemoria: r.memoria.tokens, tokensEntrada, tokensSaida, latenciaMs: r.latenciaMs, comprimiu, resumo: lerResumo(db, sessaoId), fatosDaSessao, transcricao,
                };
            } catch (e) {
                if (fatal(e)) throw e;
                return { ...base, ...vazia, erro: e instanceof Error ? e.message : String(e) };
            }
        }));
    }

    const unidades: Promise<void>[] = [];
    for (const c of p.cenarios) {
        for (let execucao = 1; execucao <= p.execucoes; execucao++) {
            const pendentes = versoes.filter((v) => c.sondas.some((s) => !feitas.has(chaveDe(c.id, s.id, v, execucao))));
            contagem.puladas += (versoes.length - pendentes.length) * c.sondas.length;
            if (pendentes.length === 0) continue;
            unidades.push(limitar(async () => {
                const precisaMemoria = pendentes.some((v) => v !== "v0") && c.preparacao.length > 0;
                const prep = precisaMemoria ? await preparar(c, execucao) : null;
                for (const versao of pendentes) {
                    for (const linha of await rodarSonda(c, versao, execucao, prep)) {
                        if (feitas.has(linha.chave)) continue;
                        gravar(p.arquivo, linha);
                        feitas.add(linha.chave);
                        contagem.feitas++;
                        if (linha.erro) contagem.erros++;
                    }
                }
                p.aoProgresso?.(`${c.id} execução ${execucao}: ok`);
            }));
        }
    }
    await Promise.all(unidades);
    return contagem;
}
