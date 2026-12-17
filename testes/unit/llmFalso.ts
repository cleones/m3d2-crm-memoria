// LLM falso para os testes: devolve as respostas programadas, em ordem, e grava cada chamada.
import type { Mensagem, Opcoes, Responder, RespostaLLM } from "../../src/clients/tipos.ts";

export type Chamada = { mensagens: Mensagem[]; opcoes: Opcoes };

export function criarLlmFalso(respostas: (string | Error)[]) {
    const chamadas: Chamada[] = [];
    const fila = [...respostas];
    const llm: Responder = async (mensagens, opcoes = {}) => {
        chamadas.push({ mensagens, opcoes });
        const proxima = fila.shift();
        if (proxima === undefined) throw new Error("llm falso sem resposta programada");
        if (proxima instanceof Error) throw proxima;
        const r: RespostaLLM = { texto: proxima, tokensEntrada: 100, tokensSaida: 10, modelo: "falso", latenciaMs: 1 };
        return r;
    };
    return { llm, chamadas };
}
