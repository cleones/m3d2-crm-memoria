// npm run bateria -- --suite D [--execucoes 5] [--concorrencia 2] [--versoes v0,v1,v2] [--rodada r2] [--cenarios D01,D02]
import { responder } from "./clients/llm.ts";
import type { Responder } from "./clients/tipos.ts";
import { lerCenarios } from "./avaliacao/cenarios.ts";
import { arquivosDaSuite, seedDaSuite, valorDoArgv } from "./avaliacao/carga.ts";
import { rodarSuite } from "./avaliacao/executor.ts";
import { lerEmpresa } from "./memoria/seed.ts";
import type { Versao } from "./memoria/tipos.ts";
import { concorrenciaDoArgv } from "./utils/limitador.ts";
import { withRetry } from "./utils/withRetry.ts";

const suite = valorDoArgv("--suite");
if (!suite) { console.error("uso: npm run bateria -- --suite D [--execucoes 5]"); process.exit(1); }
const filtro = valorDoArgv("--cenarios")?.split(",");
const cenarios = lerCenarios(suite).filter((c) => !filtro || filtro.includes(c.id));
const arquivos = arquivosDaSuite(suite, valorDoArgv("--rodada"));
const llm: Responder = (m, o) => withRetry(() => responder(m, o));
const inicio = Date.now();
const r = await rodarSuite({
    cenarios, llm, concorrencia: concorrenciaDoArgv(), execucoes: Number(valorDoArgv("--execucoes") ?? 5),
    seed: seedDaSuite(suite), versoes: valorDoArgv("--versoes")?.split(",") as Versao[] | undefined, dataReferencia: lerEmpresa().dataReferencia,
    arquivo: arquivos.execucoes, arquivoPreparacao: arquivos.preparacao,
    aoProgresso: (msg) => console.log(`[${Math.round((Date.now() - inicio) / 1000)} s] ${msg}`),
});
console.log(`suíte ${suite}: ${r.feitas} feitas, ${r.puladas} já estavam gravadas, ${r.erros} com erro · ${Math.round((Date.now() - inicio) / 1000)} s`);
