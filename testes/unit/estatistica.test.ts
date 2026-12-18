import { test } from "node:test";
import assert from "node:assert/strict";
import { bootstrapIC, bootstrapICAgrupado, holm, mcnemarExato } from "../../src/avaliacao/estatistica.ts";

const perto = (a: number, b: number) => Math.abs(a - b) < 1e-9;

test("Holm ajusta e mantém a ordem original", () => {
    const r = holm([0.01, 0.04, 0.03]);
    assert.ok(perto(r[0], 0.03) && perto(r[1], 0.06) && perto(r[2], 0.06), String(r));
});

test("Holm nunca passa de 1", () => {
    assert.deepEqual(holm([0.6, 0.9]), [1, 1]);
});

test("McNemar exato bilateral", () => {
    assert.ok(perto(mcnemarExato(0, 6), 0.03125));
    assert.equal(mcnemarExato(0, 0), 1);
    assert.equal(mcnemarExato(3, 3), 1);
});

test("bootstrap com a mesma semente devolve o mesmo intervalo, e ele contém a média", () => {
    const valores = [1, 0, 1, 1, 0.8, 0.6, 1, 0, 1, 1];
    const a = bootstrapIC(valores, 2000, 7);
    const b = bootstrapIC(valores, 2000, 7);
    assert.deepEqual(a, b);
    const media = valores.reduce((s, v) => s + v, 0) / valores.length;
    assert.ok(a[0] <= media && media <= a[1], `${a} não contém ${media}`);
});

test("IC agrupado sorteia cenários inteiros: execuções repetidas do mesmo cenário não contam como independentes", () => {
    const grupos = [[1, 1, 1, 1, 1], [0, 0, 0, 0, 0], [1, 1, 1, 1, 1], [0, 0, 0, 0, 0]];
    const agrupado = bootstrapICAgrupado(grupos, 4000, 3);
    const solto = bootstrapIC(grupos.flat(), 4000, 3);
    assert.ok(agrupado[1] - agrupado[0] > solto[1] - solto[0], `agrupado ${agrupado} deveria ser mais largo que ${solto}`);
    assert.deepEqual(bootstrapICAgrupado(grupos, 4000, 3), agrupado, "semente fixa: mesmo resultado");
    assert.ok(agrupado[0] >= 0 && agrupado[1] <= 1);
});
