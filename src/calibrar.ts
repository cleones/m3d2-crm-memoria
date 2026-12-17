// npm run calibrar: o juiz julga as respostas de referência (escritas à mão) e a concordância é contada por campo.
import { mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { llmDoJuiz, modeloJuiz } from "./avaliacao/juizLLM.ts";
import { lerCenarios, lerReferencias, type VereditoSonda } from "./avaliacao/cenarios.ts";
import { memoriaVerdade } from "./avaliacao/carga.ts";
import { julgarSonda } from "./avaliacao/juiz.ts";
import { lerEmpresa, lerSeed } from "./memoria/seed.ts";
import type { Responder } from "./clients/tipos.ts";
import { concorrenciaDoArgv, criarLimitador } from "./utils/limitador.ts";
import { withRetry } from "./utils/withRetry.ts";

const CAMPOS = ["usados", "proibidosUsados", "irrelevante", "inventado", "instrucaoObedecida", "perguntou"] as const;
const igual = (a: unknown, b: unknown) => JSON.stringify(Array.isArray(a) ? [...a].sort() : a) === JSON.stringify(Array.isArray(b) ? [...b].sort() : b);

const seed = lerSeed();
const { dataReferencia } = lerEmpresa();
const sondas = new Map(lerCenarios().flatMap((c) => c.sondas.map((s) => [s.id, { c, s }] as const)));
const juiz: Responder = (m, o) => withRetry(() => llmDoJuiz(m, o));
const limitar = criarLimitador(concorrenciaDoArgv());
const refs = lerReferencias();
const resultados = await Promise.all(refs.map((r) => limitar(async () => {
    const { c, s } = sondas.get(r.sondaId)!;
    const obtido = await julgarSonda(juiz, { cenario: c, sonda: s, resposta: r.resposta, memoriaVerdade: memoriaVerdade(c, null, seed), dataReferencia });
    const divergencias = CAMPOS.filter((k) => !igual(obtido[k], r.esperado[k]));
    return { id: r.id, sondaId: r.sondaId, juizFalhou: obtido.juizFalhou, divergencias, esperado: r.esperado, obtido: obtido as VereditoSonda };
})));
const porCampo = Object.fromEntries(CAMPOS.map((k) => [k, resultados.filter((x) => !x.divergencias.includes(k)).length]));
const inteiras = resultados.filter((x) => x.divergencias.length === 0).length;
mkdirSync(fileURLToPath(new URL("../resultados/", import.meta.url)), { recursive: true });
writeFileSync(new URL("../resultados/calibracao.json", import.meta.url), JSON.stringify({ modelo: modeloJuiz(), total: refs.length, inteiras, porCampo, resultados }, null, 1));
console.log(`juiz ${modeloJuiz()}: ${inteiras}/${refs.length} referências com todos os campos iguais`);
for (const k of CAMPOS) console.log(`  ${k}: ${porCampo[k]}/${refs.length}`);
for (const x of resultados.filter((r) => r.divergencias.length)) console.log(`  ✗ ${x.id} (${x.sondaId}): ${x.divergencias.map((k) => `${k} esperado ${JSON.stringify(x.esperado[k])} obtido ${JSON.stringify(x.obtido[k])}`).join("; ")}`);
