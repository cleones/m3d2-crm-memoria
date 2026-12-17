import Openai from "openai";
import { ErroLLM, traduzirErroDoSdk } from "./erros.ts";
import { MAX_TOKENS_PADRAO, type Mensagem, type Opcoes, type RespostaLLM } from "./tipos.ts";

let cliente: Openai | undefined;

// OPENAI_BASE_URL troca o provedor (Gemini, Groq, Ollama...) sem mudar o resto do código.
function obterCliente(): Openai {
    if (!process.env.OPENAI_API_KEY) {
        throw new ErroLLM({ tipo: "autenticacao", provedor: "openai", mensagem: "OPENAI_API_KEY ausente" });
    }
    cliente ??= new Openai({
        apiKey: process.env.OPENAI_API_KEY,
        baseURL: process.env.OPENAI_BASE_URL || undefined,
        maxRetries: 0, // uma camada de retry só: a do withRetry
    });
    return cliente;
}

// Na OpenAI o system prompt é a primeira mensagem da lista.
function parametros(mensagens: Mensagem[], opcoes: Opcoes) {
    return {
        model: opcoes.modelo ?? (process.env.OPENAI_MODEL || "gpt-4o-mini"),
        max_tokens: opcoes.maxTokens ?? MAX_TOKENS_PADRAO,
        messages: [...(opcoes.system ? [{ role: "system" as const, content: opcoes.system }] : []), ...mensagens],
    };
}

export async function responderOpenai(mensagens: Mensagem[], opcoes: Opcoes = {}): Promise<RespostaLLM> {
    const inicio = Date.now();
    try {
        const resposta = await obterCliente().chat.completions.create(parametros(mensagens, opcoes));
        return {
            texto: resposta.choices[0]?.message.content ?? "",
            tokensEntrada: resposta.usage?.prompt_tokens ?? 0,
            tokensSaida: resposta.usage?.completion_tokens ?? 0,
            modelo: resposta.model,
            latenciaMs: Date.now() - inicio,
        };
    } catch (erro) {
        throw traduzirErroDoSdk(erro, "openai", Openai);
    }
}

export async function* responderOpenaiStream(mensagens: Mensagem[], opcoes: Opcoes = {}): AsyncGenerator<string> {
    try {
        const stream = await obterCliente().chat.completions.create({ ...parametros(mensagens, opcoes), stream: true });
        for await (const chunk of stream) {
            const pedaco = chunk.choices[0]?.delta?.content; // o chunk final de uso vem sem choices
            if (pedaco) yield pedaco;
        }
    } catch (erro) {
        throw traduzirErroDoSdk(erro, "openai", Openai);
    }
}
