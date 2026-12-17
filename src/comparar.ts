// npm run comparar -- --suite V [--rodada r2]: comparação às cegas V2 × V0 e V2 × V1, por sonda e execução.
import { appendFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { llmDoJuiz } from "./avaliacao/juizLLM.ts";
import { lerCenarios } from "./avaliacao/cenarios.ts";
import { aleatorioDaChave, arquivosDaSuite, memoriaVerdade, seedDaSuite, valorDoArgv } from "./avaliacao/carga.ts";
import { lerJsonl, type ExecucaoSonda, type PreparacaoGravada } from "./avaliacao/executor.ts";
import { compararPar } from "./avaliacao/juiz.ts";
import { lerEmpresa } from "./memoria/seed.ts";
import type { Responder } from "./clients/tipos.ts";
import { concorrenciaDoArgv, criarLimitador } from "./utils/limitador.ts";
import { withRetry } from "./utils/withRetry.ts";

const suite = valorDoArgv("--suite");
if (!suite) { console.error("uso: npm run comparar -- --suite V"); process.exit(1); }
const a = arquivosDaSuite(suite, valorDoArgv("--rodada"));
const seed = seedDaSuite(suite);
const { dataReferencia } = lerEmpresa();
const cenarios = new Map(lerCenarios().map((c) => [c.id, c]));
const preps = new Map(lerJsonl<PreparacaoGravada>(a.preparacao).map((p) => [p.chave, p]));
const feitas = new Set(lerJsonl<{ chave: string }>(a.pares).map((x) => x.chave));
const execs = new Map(lerJsonl<ExecucaoSonda>(a.execucoes).filter((e) => !e.erro).map((e) => [e.chave, e]));
const juiz: Responder = (m, o) => withRetry(() => llmDoJuiz(m, o));
const limitar = criarLimitador(concorrenciaDoArgv());
mkdirSync(dirname(a.pares), { recursive: true });
const tarefas: Promise<void>[] = [];
for (const e of execs.values()) {
    if (e.versao !== "v2") continue;
    for (const outra of ["v0", "v1"] as const) {
        const b = execs.get(`${e.cenarioId}|${e.sondaId}|${outra}|${e.execucao}`);
        const chave = `${e.sondaId}|${e.execucao}|v2x${outra}`;
        if (!b || feitas.has(chave)) continue;
        tarefas.push(limitar(async () => {
            const c = cenarios.get(e.cenarioId)!;
            const s = c.sondas.find((x) => x.id === e.sondaId)!;
            const resultado = await compararPar(juiz, { cenario: c, sonda: s, memoriaVerdade: memoriaVerdade(c, preps.get(`${c.id}|${e.execucao}`) ?? null, seed), dataReferencia }, e.resposta, b.resposta, aleatorioDaChave(chave));
            appendFileSync(a.pares, JSON.stringify({ chave, comparacao: `v2 × ${outra}`, cenarioId: c.id, categoria: c.categoria, resultado }) + "\n");
        }));
    }
}
await Promise.all(tarefas);
console.log(`suíte ${suite}: ${tarefas.length} comparações feitas agora`);
