// npm run guarda: teste da guarda com falha injetada (contado à parte) e controle do seed com dado ruim.
import { mkdirSync, writeFileSync } from "node:fs";
import { injetarFalhas } from "./avaliacao/testeGuarda.ts";
import { seedRuim } from "./avaliacao/dadoRuim.ts";
import { lerEmpresa, lerSeed, validarSeed } from "./memoria/seed.ts";

const guarda = injetarFalhas(lerSeed());
const { plantados, seed } = seedRuim(lerSeed());
const avisos = validarSeed(seed, lerEmpresa().dataReferencia);
const saida = { guarda, dadoRuim: { plantados, avisosDoControle: avisos, pegos: avisos.length, deTotal: plantados.length } };
mkdirSync(new URL("../resultados/", import.meta.url), { recursive: true });
writeFileSync(new URL("../resultados/guarda-e-dado-ruim.json", import.meta.url), JSON.stringify(saida, null, 1));
console.log(JSON.stringify(saida, null, 1));
