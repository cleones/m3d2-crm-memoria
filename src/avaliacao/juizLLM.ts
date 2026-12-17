// O juiz é sempre um Claude (JUIZ_MODELO, padrão claude-sonnet-5-5), independente do LLM_PROVEDOR do atendimento.
// JUIZ_PROVEDOR escolhe só o caminho: "claude" (API, padrão) ou "claude-cli" (`claude -p` pela assinatura).
import { responderClaude } from "../clients/claude.ts";
import { responderCli } from "../clients/claudeCli.ts";
import type { Responder } from "../clients/tipos.ts";

export const modeloJuiz = () => process.env.JUIZ_MODELO || "claude-sonnet-5-5";

export function provedorJuiz(): "claude" | "claude-cli" {
    const valor = (process.env.JUIZ_PROVEDOR ?? "").trim();
    if (valor === "" || valor === "claude") return "claude";
    if (valor === "claude-cli") return "claude-cli";
    throw new Error(`JUIZ_PROVEDOR="${valor}" é inválido; use claude ou claude-cli (ver docs/provedores.md)`);
}

export const llmDoJuiz: Responder = (mensagens, opcoes = {}) => {
    const responder = provedorJuiz() === "claude-cli" ? responderCli : responderClaude;
    return responder(mensagens, { ...opcoes, modelo: modeloJuiz() });
};
