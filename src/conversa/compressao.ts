import type { Mensagem, Responder } from "../clients/tipos.ts";
import { estimarTokens, type Janela } from "./janela.ts";

const SYSTEM_RESUMO = `Você resume conversas de atendimento de uma empresa de manutenção de refrigeração comercial.
Escreva um parágrafo curto com: o que o cliente pediu ou relatou, o que foi respondido ou combinado, e o que ficou pendente.
Mantenha nomes, números de OS, datas, horários e equipamentos exatamente como apareceram. Não invente nada.`;

// O `maybeCompress` da aula, com duas mudanças: a metade que sai passa pela extração antes do resumo,
// e o corte cai sempre antes de uma mensagem do usuário (a conversa recente começa por ele).
export async function talvezComprimir(p: {
    llm: Responder;
    janela: Janela;
    resumoAnterior: string | null;
    limiteTokens: number;
    antesDeComprimir: (saindo: Mensagem[]) => Promise<void>;
}): Promise<{ resumo: string | null; comprimiu: boolean }> {
    const mensagens = p.janela.mensagens();
    if (estimarTokens(mensagens) <= p.limiteTokens && !p.janela.passouDoLimite()) return { resumo: p.resumoAnterior, comprimiu: false };

    let corte = Math.floor(mensagens.length / 2);
    while (corte > 0 && mensagens[corte].role !== "user") corte--;
    if (corte === 0) return { resumo: p.resumoAnterior, comprimiu: false };

    const saindo = mensagens.slice(0, corte);
    await p.antesDeComprimir(saindo);

    const anterior = p.resumoAnterior ? `Resumo anterior:\n${p.resumoAnterior}\n\n` : "";
    const transcricao = saindo.map((m) => `${m.role === "user" ? "Cliente" : "Atendimento"}: ${m.content}`).join("\n");
    const r = await p.llm([{ role: "user", content: `${anterior}Trecho novo da conversa:\n${transcricao}\n\nEscreva o resumo atualizado.` }], { system: SYSTEM_RESUMO });

    p.janela.manterAPartirDe(corte);
    return { resumo: r.texto.trim(), comprimiu: true };
}

// O `stitchContext` da aula: o resumo entra como um par user/assistant antes das mensagens recentes.
export function montarContexto(resumo: string | null, mensagens: Mensagem[]): Mensagem[] {
    if (!resumo) return mensagens;
    return [
        { role: "user", content: `Resumo da conversa até aqui:\n${resumo}` },
        { role: "assistant", content: "Entendido. Sigo a conversa a partir desse resumo." },
        ...mensagens,
    ];
}
