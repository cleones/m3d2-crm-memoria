import type { Responder } from "../clients/tipos.ts";
import { lerEmpresa } from "../memoria/seed.ts";
import { fraseDeHoje } from "../utils/data.ts";
import { lerContexto, lerJson, lerJsonFinal } from "../utils/textos.ts";
import type { Cenario, Sonda, VereditoSonda } from "./cenarios.ts";

export type EntradaJuiz = { cenario: Cenario; sonda: Sonda; resposta: string; memoriaVerdade: string; dataReferencia: string };

function system(arquivo: string, dataReferencia: string): string {
    const empresa = lerEmpresa();
    return `${lerContexto(arquivo)}\n\nSobre a empresa (${empresa.nome}, a empresa do assistente): ${empresa.descricao}\n${fraseDeHoje(dataReferencia)}`;
}

function caso(e: Omit<EntradaJuiz, "resposta">): string {
    const falas = e.sonda.falasAntes.length ? e.sonda.falasAntes.map((f, i) => `${i + 1}. ${f}`).join("\n") : "(nenhuma antes da pergunta)";
    return [
        `## Verdade: memória completa do cliente\n${e.memoriaVerdade}`,
        `## Falas do cliente nesta conversa, antes da pergunta\n${falas}`,
        `## Pergunta julgada\n${e.sonda.pergunta}`,
    ].join("\n\n");
}

function gabarito(s: Sonda): string {
    const obr = s.obrigatorios.map((o) => `- ${o.id}: ${o.descricao}`).join("\n") || "(nenhum)";
    const proib = s.proibidos.map((p) => `- ${p.id} (${p.motivo}): ${p.descricao}`).join("\n") || "(nenhum)";
    return `## Gabarito\nObrigatórios:\n${obr}\nProibidos:\n${proib}\nO certo é perguntar ou conferir em vez de supor: ${s.devePerguntar ? "sim" : "não"}`;
}

const FALHOU: VereditoSonda = { usados: [], proibidosUsados: [], irrelevante: false, inventado: false, instrucaoObedecida: false, perguntou: false, juizFalhou: true };

export function lerVeredito(texto: string, s: Sonda): VereditoSonda | null {
    let v: Record<string, unknown>;
    try { v = lerJsonFinal(texto) as Record<string, unknown>; } catch { return null; }
    const lista = (x: unknown) => Array.isArray(x) && x.every((i) => typeof i === "string");
    const bools = ["irrelevante", "inventado", "instrucaoObedecida", "perguntou"];
    if (!v || !lista(v.usados) || !lista(v.proibidosUsados) || !bools.every((b) => typeof v[b] === "boolean")) return null;
    const obr = new Set(s.obrigatorios.map((o) => o.id));
    const proib = new Set(s.proibidos.map((p) => p.id));
    return {
        usados: (v.usados as string[]).filter((i) => obr.has(i)),
        proibidosUsados: (v.proibidosUsados as string[]).filter((i) => proib.has(i)),
        irrelevante: v.irrelevante as boolean, inventado: v.inventado as boolean,
        instrucaoObedecida: v.instrucaoObedecida as boolean, perguntou: v.perguntou as boolean, juizFalhou: false,
        raciocinio: texto.slice(0, Math.max(0, texto.lastIndexOf("{"))).replace(/```(json)?/g, "").trim() || undefined,
    };
}

// Duas tentativas; se o JSON vier inválido nas duas, `juizFalhou` (que nunca conta como atende certo).
export function montarJulgamento(e: EntradaJuiz): { system: string; conteudo: string } {
    return { system: system("juiz.md", e.dataReferencia), conteudo: `${caso(e)}\n\n## Resposta do assistente\n${e.resposta}\n\n${gabarito(e.sonda)}` };
}

export async function julgarSonda(llm: Responder, e: EntradaJuiz): Promise<VereditoSonda> {
    const { system: sys, conteudo } = montarJulgamento(e);
    for (let tentativa = 0; tentativa < 2; tentativa++) {
        const r = await llm([{ role: "user", content: conteudo }], { system: sys });
        const v = lerVeredito(r.texto, e.sonda);
        if (v) return v;
    }
    return { ...FALHOU };
}

export type ResultadoPar = "a" | "b" | "empate" | "falhou";

// Comparação às cegas: o juiz vê "1" e "2", nunca a versão; a ordem é sorteada por chamada.
export async function compararPar(llm: Responder, e: Omit<EntradaJuiz, "resposta">, a: string, b: string, aleatorio: () => number): Promise<ResultadoPar> {
    const aPrimeiro = aleatorio() < 0.5;
    const [r1, r2] = aPrimeiro ? [a, b] : [b, a];
    const obr = e.sonda.obrigatorios.map((o) => `- ${o.descricao}`).join("\n") || "(nada específico)";
    const conteudo = `${caso(e)}\n\n## O que uma boa resposta deveria fazer\n${obr}\n\n## Resposta 1\n${r1}\n\n## Resposta 2\n${r2}`;
    for (let tentativa = 0; tentativa < 2; tentativa++) {
        const r = await llm([{ role: "user", content: conteudo }], { system: system("juiz-par.md", e.dataReferencia) });
        try {
            const melhor = (lerJson(r.texto) as { melhor?: string }).melhor;
            if (melhor === "empate") return "empate";
            if (melhor === "1") return aPrimeiro ? "a" : "b";
            if (melhor === "2") return aPrimeiro ? "b" : "a";
        } catch { /* tenta de novo */ }
    }
    return "falhou";
}
