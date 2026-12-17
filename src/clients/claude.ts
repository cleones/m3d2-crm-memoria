import Anthropic from "@anthropic-ai/sdk";
import { ErroLLM, traduzirErroDoSdk } from "./erros.ts";
import { MAX_TOKENS_PADRAO, type Mensagem, type Opcoes, type RespostaLLM } from "./tipos.ts";

let cliente: Anthropic | undefined;

// Criado na 1ª chamada: sem chave, o erro vira ErroLLM de autenticação em vez de quebrar o import.
function obterCliente(): Anthropic {
    if (!process.env.ANTHROPIC_API_KEY) {
        throw new ErroLLM({ tipo: "autenticacao", provedor: "claude", mensagem: "ANTHROPIC_API_KEY ausente" });
    }
    // O SDK repete sozinho 2x por padrão; quem repete aqui é o withRetry (senão 3 × 3 = 9 chamadas).
    cliente ??= new Anthropic({ maxRetries: 0 });
    return cliente;
}

function parametros(mensagens: Mensagem[], opcoes: Opcoes) {
    // Sem temperature: o Haiku 5.5 recusa valor fora do padrão, e o experimento usa o padrão.
    return {
        model: opcoes.modelo ?? (process.env.ANTHROPIC_MODEL || "claude-haiku-5-5"),
        max_tokens: opcoes.maxTokens ?? MAX_TOKENS_PADRAO,
        ...(opcoes.system ? { system: opcoes.system } : {}),
        messages: mensagens,
    };
}

export async function responderClaude(mensagens: Mensagem[], opcoes: Opcoes = {}): Promise<RespostaLLM> {
    const inicio = Date.now();
    try {
        const resposta = await obterCliente().messages.create(parametros(mensagens, opcoes));
        if (resposta.stop_reason === "refusal") {
            throw new ErroLLM({ tipo: "recusa", provedor: "claude", mensagem: "o modelo recusou responder" });
        }
        // O conteúdo pode trazer blocos de thinking (vazios por padrão): só o texto interessa.
        const texto = resposta.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
        return {
            texto,
            tokensEntrada: resposta.usage.input_tokens,
            tokensSaida: resposta.usage.output_tokens,
            modelo: resposta.model,
            latenciaMs: Date.now() - inicio,
        };
    } catch (erro) {
        throw traduzirErroDoSdk(erro, "claude", Anthropic);
    }
}

export async function* responderClaudeStream(mensagens: Mensagem[], opcoes: Opcoes = {}): AsyncGenerator<string> {
    try {
        const stream = obterCliente().messages.stream(parametros(mensagens, opcoes));
        for await (const evento of stream) {
            if (evento.type === "content_block_delta" && evento.delta.type === "text_delta") yield evento.delta.text;
        }
    } catch (erro) {
        throw traduzirErroDoSdk(erro, "claude", Anthropic);
    }
}
