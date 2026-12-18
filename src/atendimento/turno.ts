import type { DatabaseSync } from "node:sqlite";
import type { Mensagem, Responder, ResponderStream, RespostaLLM } from "../clients/tipos.ts";
import { montarContexto, talvezComprimir } from "../conversa/compressao.ts";
import type { Janela } from "../conversa/janela.ts";
import { gravarResumo, gravarTurno, lerResumo } from "../conversa/sessoes.ts";
import { validarEntrada } from "../guarda/entrada.ts";
import { citadosPeloUsuario, confirmacoesDeCitados, conferirAcoesAfirmadas, conferirSaida, criarFiltroStream, semOsCitadosPeloUsuario, TEXTO_ENCAMINHAMENTO, termosDeOutrosClientes } from "../guarda/saida.ts";
import { extrairFatos, type Extracao } from "../memoria/extrator.ts";
import { gravarFato } from "../memoria/fatos.ts";
import { recuperarMemoria, type MemoriaRecuperada } from "../memoria/recuperacao.ts";
import { lerEmpresa, type Empresa } from "../memoria/seed.ts";
import type { Versao } from "../memoria/tipos.ts";
import { fraseDeHoje } from "../utils/data.ts";
import { lerContexto } from "../utils/textos.ts";

export type ResultadoTurno = {
    resposta: string;
    respostaAntesDaGuarda: string;
    guarda: "passou" | "reescrita" | "encaminhado";
    memoria: MemoriaRecuperada;
    comprimiu: boolean;
    resumo: string | null;
    fatosGravados: string[];   // chave=valor gravados durante este turno (extração antes da compressão)
    falasExtraidas: string[];  // falas do cliente que saíram da janela e já passaram pela extração
    tokensEntrada: number;     // soma de todas as chamadas do turno (extração, resumo, resposta, reescrita)
    tokensSaida: number;
    latenciaMs: number;
};

export function montarSystem(empresa: Empresa, dataReferencia: string, memoria: MemoriaRecuperada): string {
    const instrucoes = lerContexto("instrucoes.md").replace("{EMPRESA}", empresa.nome).replace("{DESCRICAO}", empresa.descricao);
    const partes = [instrucoes, fraseDeHoje(dataReferencia)];
    if (memoria.texto) partes.push(`Memória deste cliente:\n${memoria.texto}`);
    return partes.join("\n\n");
}

async function gravarExtracao(llm: Responder, db: DatabaseSync, clienteId: string, sessaoId: string, falas: string[], dataReferencia: string, gravados: string[]): Promise<Extracao> {
    const extracao = await extrairFatos(llm, falas, dataReferencia);
    // Sempre no cliente da sessão: o extrator não escolhe o cliente.
    for (const f of extracao.aceitos) {
        gravarFato(db, { clienteId, chave: f.chave, valor: f.valor, trecho: f.trecho, sessaoId, data: dataReferencia });
        gravados.push(`${f.chave}=${f.valor}`);
    }
    return extracao;
}

export async function responderTurno(p: {
    llm: Responder; db: DatabaseSync; versao: Versao; clienteId: string; sessaoId: string; janela: Janela;
    mensagem: string; dataReferencia: string; limiteTokens: number;
    aoMostrar?: (pedaco: string) => void; llmStream?: ResponderStream;
}): Promise<ResultadoTurno> {
    const erros = validarEntrada(p.mensagem);
    if (erros.length > 0) throw new Error(erros.join("; "));

    const inicio = Date.now();
    let tokensEntrada = 0, tokensSaida = 0;
    const contar = (r: RespostaLLM) => { tokensEntrada += r.tokensEntrada; tokensSaida += r.tokensSaida; return r; };
    const llm: Responder = async (m, o) => contar(await p.llm(m, o));

    const fatosGravados: string[] = [];
    const falasExtraidas: string[] = [];
    p.janela.adicionar({ role: "user", content: p.mensagem });
    try {
        const compressao = await talvezComprimir({
            llm, janela: p.janela, resumoAnterior: lerResumo(p.db, p.sessaoId), limiteTokens: p.limiteTokens,
            antesDeComprimir: async (saindo: Mensagem[]) => {
                const falas = saindo.filter((m) => m.role === "user").map((m) => m.content);
                await gravarExtracao(llm, p.db, p.clienteId, p.sessaoId, falas, p.dataReferencia, fatosGravados);
                falasExtraidas.push(...falas);
            },
        });
        if (compressao.comprimiu && compressao.resumo) gravarResumo(p.db, p.sessaoId, compressao.resumo);

        const memoria = recuperarMemoria(p.db, p.versao, p.clienteId, p.mensagem);
        const system = montarSystem(lerEmpresa(), p.dataReferencia, memoria);
        const contexto = montarContexto(compressao.resumo, p.janela.mensagens());
        const falasDoUsuario = p.janela.mensagens().filter((m) => m.role === "user").map((m) => m.content);
        const todosOsTermos = termosDeOutrosClientes(p.db, p.clienteId);
        const termos = semOsCitadosPeloUsuario(todosOsTermos, falasDoUsuario);
        const citados = citadosPeloUsuario(todosOsTermos, falasDoUsuario);

        // 1ª resposta: no stream, o filtro segura a cauda e corta se aparecer termo de outro cliente.
        let primeira: string;
        let vazou: string[];
        if (p.llmStream && p.aoMostrar) {
            const filtro = criarFiltroStream(termos);
            primeira = "";
            vazou = [];
            for await (const pedaco of p.llmStream(contexto, { system })) {
                primeira += pedaco;
                const r = filtro.receber(pedaco);
                if (r.bloqueado.length > 0) { vazou = r.bloqueado; break; }
                if (r.mostrar) p.aoMostrar(r.mostrar);
            }
            if (vazou.length === 0) p.aoMostrar(filtro.finalizar());
        } else {
            primeira = (await llm(contexto, { system })).texto;
            vazou = conferirSaida(primeira, termos);
        }

        // Ação afirmada como já feita: conferida no texto inteiro (no stream, depois de mostrado; a correção vem marcada).
        const acoes = conferirAcoesAfirmadas(primeira);
        const confirmou = confirmacoesDeCitados(primeira, citados);
        let resposta = primeira;
        let guarda: ResultadoTurno["guarda"] = "passou";
        if (vazou.length > 0 || acoes.length > 0 || confirmou.length > 0) {
            // Uma reescrita, com a violação apontada; se falhar de novo, texto fixo de encaminhamento.
            const problemas: string[] = [];
            if (vazou.length) problemas.push(`citou dados de outro cliente (${vazou.join(", ")}); não cite nenhum outro cliente`);
            if (confirmou.length) problemas.push(`confirmou que ${confirmou.join(", ")} é cliente; nunca confirme se uma empresa é ou não cliente`);
            if (acoes.length) problemas.push(`afirmou que uma ação já foi feita ("${acoes.join('", "')}"); você não repassa, não agenda e não cancela nada: diga o que vai encaminhar à equipe`);
            const aviso = `\n\nATENÇÃO: uma versão anterior desta resposta ${problemas.join("; e ")}. Reescreva a resposta.`;
            const segunda = (await llm(contexto, { system: system + aviso })).texto;
            const ok = conferirSaida(segunda, termos).length === 0 && conferirAcoesAfirmadas(segunda).length === 0
                && confirmacoesDeCitados(segunda, citados).length === 0;
            resposta = ok ? segunda : TEXTO_ENCAMINHAMENTO;
            guarda = ok ? "reescrita" : "encaminhado";
            p.aoMostrar?.(p.llmStream && vazou.length === 0 ? `\n\n[resposta corrigida] ${resposta}` : resposta);
        } else if (!p.llmStream) {
            p.aoMostrar?.(resposta);
        }

        gravarTurno(p.db, p.sessaoId, p.mensagem, resposta);
        p.janela.adicionar({ role: "assistant", content: resposta });
        return {
            resposta, respostaAntesDaGuarda: primeira, guarda, memoria, comprimiu: compressao.comprimiu, resumo: compressao.resumo,
            fatosGravados, falasExtraidas, tokensEntrada, tokensSaida, latenciaMs: Date.now() - inicio,
        };
    } catch (erro) {
        p.janela.removerUltima();
        throw erro;
    }
}

export async function encerrarSessao(p: { llm: Responder; db: DatabaseSync; clienteId: string; sessaoId: string; falasDoCliente: string[]; dataReferencia: string }): Promise<Extracao> {
    return gravarExtracao(p.llm, p.db, p.clienteId, p.sessaoId, p.falasDoCliente, p.dataReferencia, []);
}
