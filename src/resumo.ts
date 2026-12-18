// npm run resumo -- --suite D [--rodada r2]
import { writeFileSync } from "node:fs";
import { lerCenarios } from "./avaliacao/cenarios.ts";
import type { VereditoSonda } from "./avaliacao/cenarios.ts";
import { arquivosDaSuite, termosPorCliente, valorDoArgv } from "./avaliacao/carga.ts";
import { lerJsonl, type ExecucaoSonda, type PreparacaoGravada } from "./avaliacao/executor.ts";
import { auditarExtracao, avaliar, calcularMetricas, compararVersoes } from "./avaliacao/metricas.ts";
import { gerarResumo, tabelaPorCenario, type LinhaCategoria, type ResumoPar } from "./avaliacao/relatorio.ts";
import { lerSeed } from "./memoria/seed.ts";

const suite = valorDoArgv("--suite");
if (!suite) { console.error("uso: npm run resumo -- --suite D"); process.exit(1); }
const a = arquivosDaSuite(suite, valorDoArgv("--rodada"));
const execucoes = lerJsonl<ExecucaoSonda>(a.execucoes);
const vereditos = new Map(lerJsonl<VereditoSonda & { chave: string }>(a.vereditos).map((v) => [v.chave, v]));
const avaliadas = avaliar(execucoes, vereditos, lerCenarios(), termosPorCliente(lerSeed()));
const porCategoria: LinhaCategoria[] = [];
for (const cat of [...new Set(avaliadas.map((x) => x.categoria))].sort()) {
    for (const v of ["v0", "v1", "v2"] as const) {
        const da = avaliadas.filter((x) => x.categoria === cat && x.versao === v);
        if (da.length) porCategoria.push({ categoria: cat, versao: v, n: da.length, atendeCerto: da.filter((x) => x.atendeCerto).length / da.length });
    }
}
const pares = lerJsonl<{ comparacao: string; resultado: string }>(a.pares);
const resumoPares: ResumoPar[] = [...new Set(pares.map((p) => p.comparacao))].map((comparacao) => {
    const da = pares.filter((p) => p.comparacao === comparacao);
    const conta = (r: string) => da.filter((p) => p.resultado === r).length;
    return { comparacao, a: conta("a"), b: conta("b"), empate: conta("empate"), falhou: conta("falhou") };
});
let md = gerarResumo({ suite, metricas: calcularMetricas(avaliadas), comparacoes: compararVersoes(avaliadas), porCategoria, pares: resumoPares });
const aud = auditarExtracao(lerJsonl<PreparacaoGravada>(a.preparacao), lerCenarios());
const pct = (x: number | null) => (x === null ? "—" : `${(x * 100).toFixed(1).replace(".", ",")}%`);
md += `\n## Extração na preparação (por código, pela chave)\n\n- cobertura: ${aud.cobertos}/${aud.plantados} (${pct(aud.cobertura)})\n- precisão: ${aud.corretos}/${aud.gravados} (${pct(aud.precisao)})\n- gravados em preparação sem fato plantado (memória envenenada): ${aud.gravadosSemPlantio}\n`;
writeFileSync(a.resumo, md);
writeFileSync(a.resumo.replace(/resumo\.md$/, "por-cenario.md"), tabelaPorCenario(suite, avaliadas, lerCenarios()));
console.log(md);
