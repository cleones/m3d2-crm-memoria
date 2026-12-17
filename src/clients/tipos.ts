// Tipos comuns a todos os provedores. O resto do código só conhece estes tipos,
// nunca os do SDK da OpenAI ou da Anthropic.

export type Provedor = "openai" | "claude" | "claude-cli";

export type Papel = "user" | "assistant";

// O system prompt não entra na lista: vai sempre em Opcoes.system.
export type Mensagem = { role: Papel; content: string };

export type Opcoes = {
    system?: string;
    modelo?: string; // sobrepõe o modelo da env (o juiz usa isso)
    maxTokens?: number;
};

export type RespostaLLM = {
    texto: string;
    tokensEntrada: number;
    tokensSaida: number;
    modelo: string;
    latenciaMs: number;
};

export type Responder = (mensagens: Mensagem[], opcoes?: Opcoes) => Promise<RespostaLLM>;

export type ResponderStream = (mensagens: Mensagem[], opcoes?: Opcoes) => AsyncGenerator<string>;

export const MAX_TOKENS_PADRAO = 2000;
