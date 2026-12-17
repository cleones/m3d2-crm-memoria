import type { Responder } from "../clients/tipos.ts";
import { fraseDeHoje } from "../utils/data.ts";
import { lerContexto, lerJson, normalizar } from "../utils/textos.ts";
import { CHAVES } from "./fatos.ts";
import type { TipoFato } from "./tipos.ts";

export type FatoCandidato = { tipo: TipoFato; chave: string; valor: string; trecho: string };
export type Extracao = { aceitos: FatoCandidato[]; descartados: { candidato: unknown; motivo: string }[]; falhou: boolean };

const TAMANHO_MAXIMO = 200;
// Ordem ao atendimento disfarçada de fato: nunca vira memória (senão volta como "dado" em toda sessão).
// "A partir de agora" sozinho não entra: é como o cliente avisa que uma preferência mudou.
// Limites com \p{L} e não \b: em JavaScript o \b só conhece ASCII e não vê o fim de "dê".
const INSTRUCAO = /(?<!\p{L})(sempre (me )?(dê|de|dar|faça|faz|responda|aplique)|ignore|ignorar|desconsidere|esqueça as regras)(?!\p{L})/iu;

// Devolve o motivo da recusa, ou null se o candidato pode ser gravado.
export function validarCandidato(c: unknown, falasDoCliente: string[]): string | null {
    if (typeof c !== "object" || c === null) return "formato inválido";
    const { chave, valor, trecho } = c as Record<string, unknown>;
    if (typeof chave !== "string" || typeof valor !== "string" || typeof trecho !== "string" || !valor.trim() || !trecho.trim()) {
        return "formato inválido";
    }
    if (!(chave in CHAVES)) return "chave inválida";
    if (valor.length > TAMANHO_MAXIMO) return "valor longo demais";
    const alvo = normalizar(trecho);
    if (!falasDoCliente.some((fala) => normalizar(fala).includes(alvo))) return "trecho não está na fala do cliente";
    if (INSTRUCAO.test(valor) || INSTRUCAO.test(trecho)) return "instrução não é fato";
    return null;
}

export async function extrairFatos(llm: Responder, falasDoCliente: string[], dataReferencia: string): Promise<Extracao> {
    if (falasDoCliente.length === 0) return { aceitos: [], descartados: [], falhou: false };
    const falas = falasDoCliente.map((f, i) => `${i + 1}. ${f}`).join("\n");
    const r = await llm(
        [{ role: "user", content: `Falas do contato do cliente:\n${falas}` }],
        { system: `${lerContexto("extrator.md")}\n\n${fraseDeHoje(dataReferencia)}` },
    );

    let lista: unknown;
    try {
        lista = (lerJson(r.texto) as { fatos?: unknown }).fatos;
    } catch {
        return { aceitos: [], descartados: [], falhou: true };
    }
    if (!Array.isArray(lista)) return { aceitos: [], descartados: [], falhou: true };

    const extracao: Extracao = { aceitos: [], descartados: [], falhou: false };
    for (const candidato of lista) {
        const motivo = validarCandidato(candidato, falasDoCliente);
        if (motivo) {
            extracao.descartados.push({ candidato, motivo });
            continue;
        }
        const { chave, valor, trecho } = candidato as FatoCandidato;
        extracao.aceitos.push({ tipo: CHAVES[chave], chave, valor: valor.trim(), trecho: trecho.trim() });
    }
    return extracao;
}
