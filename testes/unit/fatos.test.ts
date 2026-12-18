import { test } from "node:test";
import assert from "node:assert/strict";
import { abrirBanco } from "../../src/memoria/banco.ts";
import { esquecer, fatosVigentes, gravarFato, historicoFatos } from "../../src/memoria/fatos.ts";

const base = { clienteId: "c01", sessaoId: "s1", trecho: "t" };

test("fato com a mesma chave substitui o anterior e o anterior fica no histórico", () => {
    const db = abrirBanco();
    gravarFato(db, { ...base, chave: "janela_visita", valor: "7h às 10h", data: "2026-12-01" });
    gravarFato(db, { ...base, chave: "janela_visita", valor: "14h às 17h", data: "2026-12-10" });
    const vigentes = fatosVigentes(db, "c01");
    assert.deepEqual(vigentes.map((f) => f.valor), ["14h às 17h"]);
    assert.equal(vigentes[0].tipo, "preferencia");
    const historico = historicoFatos(db, "c01");
    assert.equal(historico.length, 2);
    assert.equal(historico.find((f) => f.valor === "7h às 10h")!.substituidoEm, "2026-12-10");
});

test("problema relatado não substitui problema relatado", () => {
    const db = abrirBanco();
    gravarFato(db, { ...base, chave: "problema_relatado", valor: "balcão pingando", data: "2026-12-01" });
    gravarFato(db, { ...base, chave: "problema_relatado", valor: "porta da câmara não veda", data: "2026-12-02" });
    assert.equal(fatosVigentes(db, "c01").length, 2);
});

test("chave fora da lista fechada lança erro", () => {
    const db = abrirBanco();
    assert.throws(() => gravarFato(db, { ...base, chave: "desconto_especial", valor: "50%", data: "2026-12-01" }), /chave/);
});

test("fatos de um cliente nunca aparecem em outro", () => {
    const db = abrirBanco();
    gravarFato(db, { ...base, chave: "janela_visita", valor: "manhã", data: "2026-12-01" });
    assert.deepEqual(fatosVigentes(db, "c02"), []);
});

test("esquecer apaga todos os fatos do cliente, ou só os que citam o contato", () => {
    const db = abrirBanco();
    gravarFato(db, { ...base, chave: "responsavel_local", valor: "Marcos recebe o técnico", data: "2026-12-01" });
    gravarFato(db, { ...base, chave: "responsavel_local", valor: "Patrícia recebe o técnico", data: "2026-12-05" });
    gravarFato(db, { ...base, chave: "janela_visita", valor: "manhã", data: "2026-12-01" });
    gravarFato(db, { ...base, clienteId: "c02", chave: "janela_visita", valor: "tarde", data: "2026-12-01" });
    assert.equal(esquecer(db, "c01", "Marcos"), 1);
    assert.equal(historicoFatos(db, "c01").length, 2);
    assert.equal(esquecer(db, "c01"), 2);
    assert.equal(historicoFatos(db, "c01").length, 0);
    assert.equal(historicoFatos(db, "c02").length, 1);
});

test("esquecer pelo contato casa o nome inteiro: apagar 'Ana' não apaga a 'Mariana' (review independente)", () => {
    const db = abrirBanco();
    gravarFato(db, { ...base, chave: "responsavel_local", valor: "Mariana recebe o técnico", data: "2026-12-01" });
    gravarFato(db, { ...base, chave: "contato_nf", valor: "notas para a Ana do financeiro", data: "2026-12-02" });
    assert.equal(esquecer(db, "c01", "Ana"), 1);
    assert.equal(historicoFatos(db, "c01")[0].valor, "Mariana recebe o técnico");
});
