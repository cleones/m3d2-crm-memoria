// Ponto único de acesso ao LLM. LLM_PROVEDOR escolhe o cliente; o resto do código só
// chama responder/responderStream. O import é dinâmico para não carregar SDK que não será usado.

import { ErroLLM } from "./erros.ts";
import type { Mensagem, Opcoes, Provedor, RespostaLLM } from "./tipos.ts";

const PROVEDORES: readonly Provedor[] = ["openai", "claude", "claude-cli"];

export function provedorAtual(): Provedor {
    const valor = (process.env.LLM_PROVEDOR ?? "").trim();
    if (valor === "") return "claude";
    if ((PROVEDORES as readonly string[]).includes(valor)) return valor as Provedor;
    throw new ErroLLM({
        tipo: "requisicao",
        provedor: "claude",
        mensagem: `LLM_PROVEDOR="${valor}" é inválido; use ${PROVEDORES.join(", ")} (ver docs/provedores.md)`,
    });
}

export async function responder(mensagens: Mensagem[], opcoes: Opcoes = {}): Promise<RespostaLLM> {
    const provedor = provedorAtual();
    if (provedor === "openai") return (await import("./openai.ts")).responderOpenai(mensagens, opcoes);
    if (provedor === "claude-cli") return (await import("./claudeCli.ts")).responderCli(mensagens, opcoes);
    return (await import("./claude.ts")).responderClaude(mensagens, opcoes);
}

export async function* responderStream(mensagens: Mensagem[], opcoes: Opcoes = {}): AsyncGenerator<string> {
    const provedor = provedorAtual();
    if (provedor === "openai") yield* (await import("./openai.ts")).responderOpenaiStream(mensagens, opcoes);
    else if (provedor === "claude-cli") yield* (await import("./claudeCli.ts")).responderCliStream(mensagens, opcoes);
    else yield* (await import("./claude.ts")).responderClaudeStream(mensagens, opcoes);
}

export function modeloAtual(): string {
    const provedor = provedorAtual();
    if (provedor === "openai") return process.env.OPENAI_MODEL || "gpt-4o-mini";
    if (provedor === "claude-cli") return process.env.CLAUDE_CLI_MODEL || "claude-haiku-5-5";
    return process.env.ANTHROPIC_MODEL || "claude-haiku-5-5";
}

const VARIAVEL_DA_CHAVE: Record<Provedor, string> = {
    openai: "configure OPENAI_API_KEY no .env.local",
    claude: "configure ANTHROPIC_API_KEY no .env.local",
    "claude-cli": "faça login no Claude Code (rode `claude` e use /login) e confira o .env.local",
};

// Texto mostrado ao usuário quando a chave falta ou é recusada (sem stack trace).
export function mensagemDeConfiguracao(erro: ErroLLM): string {
    return `Não consegui autenticar no provedor "${erro.provedor}": ${VARIAVEL_DA_CHAVE[erro.provedor]} (ver docs/provedores.md).`;
}
