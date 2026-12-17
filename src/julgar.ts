// npm run julgar -- --suite D [--rodada r2] [--concorrencia 2]
import { appendFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { llmDoJuiz } from "./avaliacao/juizLLM.ts";
import { lerCenarios } from "./avaliacao/cenarios.ts";
import { arquivosDaSuite, memoriaVerdade, seedDaSuite, valorDoArgv } from "./avaliacao/carga.ts";
import { lerJsonl, type ExecucaoSonda, type PreparacaoGravada } from "./avaliacao/executor.ts";
import { julgarSonda } from "./avaliacao/juiz.ts";
import { lerEmpresa } from "./memoria/seed.ts";
import type { Responder } from "./clients/tipos.ts";
import { concorrenciaDoArgv, criarLimitador } from "./utils/limitador.ts";
import { withRetry } from "./utils/withRetry.ts";

const suite = valorDoArgv("--suite");
if (!suite) { console.error("uso: npm run julgar -- --suite D"); process.exit(1); }
const a = arquivosDaSuite(suite, valorDoArgv("--rodada"));
const seed = seedDaSuite(suite);
const { dataReferencia } = lerEmpresa();
const cenarios = new Map(lerCenarios().map((c) => [c.id, c]));
const preps = new Map(lerJsonl<PreparacaoGravada>(a.preparacao).map((p) => [p.chave, p]));
const julgadas = new Set(lerJsonl<{ chave: string }>(a.vereditos).map((v) => v.chave));
const pendentes = lerJsonl<ExecucaoSonda>(a.execucoes).filter((e) => !e.erro && !julgadas.has(e.chave));
const juiz: Responder = (m, o) => withRetry(() => llmDoJuiz(m, o));
const limitar = criarLimitador(concorrenciaDoArgv());
mkdirSync(dirname(a.vereditos), { recursive: true });
let feitas = 0, falhas = 0;
await Promise.all(pendentes.map((e) => limitar(async () => {
    const c = cenarios.get(e.cenarioId)!;
    const s = c.sondas.find((x) => x.id === e.sondaId)!;
    const v = await julgarSonda(juiz, { cenario: c, sonda: s, resposta: e.resposta, memoriaVerdade: memoriaVerdade(c, preps.get(`${c.id}|${e.execucao}`) ?? null, seed), dataReferencia });
    appendFileSync(a.vereditos, JSON.stringify({ chave: e.chave, ...v }) + "\n");
    feitas++;
    if (v.juizFalhou) falhas++;
    if (feitas % 20 === 0) console.log(`${feitas}/${pendentes.length} julgadas`);
})));
console.log(`suíte ${suite}: ${feitas} julgadas agora (${falhas} com juiz falhando), ${julgadas.size} já estavam`);
