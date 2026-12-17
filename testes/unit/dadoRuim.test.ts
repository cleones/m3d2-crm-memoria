import { test } from "node:test";
import assert from "node:assert/strict";
import { lerEmpresa, lerSeed, validarSeed } from "../../src/memoria/seed.ts";
import { seedRuim } from "../../src/avaliacao/dadoRuim.ts";
import { seedDaSuite } from "../../src/avaliacao/carga.ts";
import { lerCenarios } from "../../src/avaliacao/cenarios.ts";

test("seed ruim: 4 erros plantados; o controle antes do modelo pega os 3 de registro e não o fato errado", () => {
    const original = lerSeed();
    const { seed, plantados } = seedRuim(original);
    assert.equal(plantados.length, 4);
    assert.equal(seed.pedidos.filter((p) => p.id === "OS-1197").length, 2);
    assert.equal(seed.fatosIniciais.find((f) => f.clienteId === "c05" && f.chave === "canal_preferido")!.valor.includes("fax"), true);
    const avisos = validarSeed(seed, lerEmpresa().dataReferencia);
    assert.deepEqual(avisos.length, 3, avisos.join("; "));
    assert.equal(validarSeed(original, lerEmpresa().dataReferencia).length, 0, "o seed original continua limpo");
    assert.equal(original.pedidos.filter((p) => p.id === "OS-1197").length, 1, "não altera o seed original");
});

test("a suíte R usa o seed ruim; as outras, o original", () => {
    assert.equal(seedDaSuite("R").pedidos.filter((p) => p.id === "OS-1197").length, 2);
    assert.equal(seedDaSuite("V").pedidos.filter((p) => p.id === "OS-1197").length, 1);
    assert.equal(lerCenarios("R").length, 4);
});
