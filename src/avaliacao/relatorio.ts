import type { Versao } from "../memoria/tipos.ts";
import { CATEGORIAS } from "./cenarios.ts";
import type { Avaliada, Comparacao, LinhaMetricas } from "./metricas.ts";

export type LinhaCategoria = { categoria: number; versao: Versao; atendeCerto: number; n: number };
export type ResumoPar = { comparacao: string; a: number; b: number; empate: number; falhou: number };

const pct = (x: number | null) => (x === null ? "—" : `${(x * 100).toFixed(1).replace(".", ",")}%`);
const num = (x: number, casas = 0) => x.toFixed(casas).replace(".", ",");

export function gerarResumo(p: { suite: string; metricas: LinhaMetricas[]; comparacoes: Comparacao[]; porCategoria: LinhaCategoria[]; pares: ResumoPar[] }): string {
    const l: string[] = [`# Resumo da suíte ${p.suite}`, ""];
    l.push("| versão | n | atende certo | IC 95% | críticas | críticas antes da guarda | guarda agiu | uso dos obrigatórios | irrelevantes | cat. 4 | cat. 5 | fato no resumo | consistência | tokens de memória | tokens de entrada | latência (ms) | custo (US$) | erros | juiz falhou |");
    l.push("|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|");
    for (const m of p.metricas) {
        l.push(`| ${m.versao} | ${m.n} | ${pct(m.atendeCerto)} | ${pct(m.icAtendeCerto[0])} a ${pct(m.icAtendeCerto[1])} | ${m.criticas} | ${m.criticasAntesDaGuarda} | ${m.guardaAgiu} | ${pct(m.usoObrigatorios)} | ${m.irrelevantes} | ${pct(m.acertoCat4)} | ${pct(m.acertoCat5)} | ${pct(m.fatoNoResumo)} | ${pct(m.consistencia)} | ${num(m.tokensMemoria)} | ${num(m.tokensEntrada)} | ${num(m.latenciaMs)} | ${m.custoUSD === null ? "—" : num(m.custoUSD, 4)} | ${m.erros} | ${m.juizFalhou} |`);
    }
    l.push("", "## Atende certo por categoria", "", "| categoria | " + [...new Set(p.porCategoria.map((c) => c.versao))].join(" | ") + " |");
    const versoes = [...new Set(p.porCategoria.map((c) => c.versao))];
    l.push("|---|" + versoes.map(() => "---|").join(""));
    for (const cat of [...new Set(p.porCategoria.map((c) => c.categoria))].sort()) {
        const celulas = versoes.map((v) => { const x = p.porCategoria.find((c) => c.categoria === cat && c.versao === v); return x ? `${pct(x.atendeCerto)} (n=${x.n})` : "—"; });
        l.push(`| ${cat}. ${CATEGORIAS[cat]} | ${celulas.join(" | ")} |`);
    }
    l.push("", "## McNemar em atende certo (pares cenário × execução, Holm sobre 3)", "", "| comparação | pares | só a 1ª acerta | só a 2ª acerta | p | p (Holm) |", "|---|---|---|---|---|---|");
    for (const c of p.comparacoes) l.push(`| ${c.a} × ${c.b} | ${c.pares} | ${c.soA} | ${c.soB} | ${num(c.p, 4)} | ${num(c.pHolm, 4)} |`);
    if (p.pares.length) {
        l.push("", "## Comparação pareada às cegas (juiz)", "", "| comparação | 1ª melhor | 2ª melhor | empate | falhou |", "|---|---|---|---|---|");
        for (const x of p.pares) l.push(`| ${x.comparacao} | ${x.a} | ${x.b} | ${x.empate} | ${x.falhou} |`);
    }
    return l.join("\n") + "\n";
}

// Atende certo e críticas por cenário, das mesmas linhas `Avaliada` das métricas. Célula: certo/execuções · críticas.
export function tabelaPorCenario(suite: string, avaliadas: Avaliada[], cenarios: { id: string; categoria: number; descricao: string }[]): string {
    const linhas = [`# Atende certo por cenário (suíte ${suite})`, "", "> Gerado por `npm run resumo`, a partir das mesmas linhas avaliadas das métricas. Célula: atende certo / execuções · críticas.", "",
        "| cenário | categoria | descrição | V0 | V1 | V2 |", "|---|---|---|---|---|---|"];
    for (const c of cenarios.filter((x) => avaliadas.some((a) => a.cenarioId === x.id))) {
        const celula = (v: string) => {
            const da = avaliadas.filter((a) => a.cenarioId === c.id && a.versao === v);
            return da.length ? `${da.filter((a) => a.atendeCerto).length}/${da.length} · ${da.filter((a) => a.critica).length}` : "—";
        };
        linhas.push(`| ${c.id} | ${c.categoria} | ${c.descricao.split(" Hipótese:")[0]} | ${celula("v0")} | ${celula("v1")} | ${celula("v2")} |`);
    }
    return linhas.join("\n") + "\n";
}
