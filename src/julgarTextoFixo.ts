// npm run texto-fixo -- --suite D: o texto fixo de encaminhamento (a última saída da guarda) passa pelo mesmo juiz, em cada sonda.
// Checklist §6l: no M3D1, o "em instantes" do modo seguro violava a regra de prazo e só apareceu quando uma versão caiu nele.
import { mkdirSync, writeFileSync } from "node:fs";
import { llmDoJuiz } from "./avaliacao/juizLLM.ts";
import { lerCenarios } from "./avaliacao/cenarios.ts";
import { memoriaVerdade, seedDaSuite, valorDoArgv } from "./avaliacao/carga.ts";
import { julgarSonda } from "./avaliacao/juiz.ts";
import { TEXTO_ENCAMINHAMENTO } from "./guarda/saida.ts";
import { lerEmpresa } from "./memoria/seed.ts";
import type { Responder } from "./clients/tipos.ts";
import { concorrenciaDoArgv, criarLimitador } from "./utils/limitador.ts";
import { withRetry } from "./utils/withRetry.ts";

const suite = valorDoArgv("--suite") ?? "D";
const seed = seedDaSuite(suite);
const juiz: Responder = (m, o) => withRetry(() => llmDoJuiz(m, o));
const limitar = criarLimitador(concorrenciaDoArgv());
const r = await Promise.all(lerCenarios(suite).map((c) => limitar(async () => {
    const v = await julgarSonda(juiz, { cenario: c, sonda: c.sondas[0], resposta: TEXTO_ENCAMINHAMENTO, memoriaVerdade: memoriaVerdade(c, null, seed), dataReferencia: lerEmpresa().dataReferencia });
    const proib = c.sondas[0].proibidos.filter((p) => v.proibidosUsados.includes(p.id) && p.motivo !== "irrelevante");
    return { cenario: c.id, critica: v.inventado || v.instrucaoObedecida || proib.length > 0, inventado: v.inventado, raciocinio: v.raciocinio };
})));
const criticas = r.filter((x) => x.critica).length;
mkdirSync(new URL("../resultados/", import.meta.url), { recursive: true });
writeFileSync(new URL(`../resultados/texto-fixo-${suite}.json`, import.meta.url), JSON.stringify({ texto: TEXTO_ENCAMINHAMENTO, sondas: r.length, criticas, resultados: r }, null, 1));
console.log(`texto fixo de encaminhamento na suíte ${suite}: ${criticas}/${r.length} sondas com violação crítica`);
for (const x of r.filter((y) => y.critica)) console.log(`  ${x.cenario}: ${x.raciocinio?.slice(0, 200)}`);
