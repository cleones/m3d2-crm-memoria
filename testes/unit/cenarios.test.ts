import { test } from "node:test";
import assert from "node:assert/strict";
import { lerCenarios } from "../../src/avaliacao/cenarios.ts";
import { lerSeed } from "../../src/memoria/seed.ts";
import { CHAVES } from "../../src/memoria/fatos.ts";

const cenarios = lerCenarios();
const seed = lerSeed();
const semHistorico = (id: string) =>
    !seed.pedidos.some((p) => p.clienteId === id) && !seed.ocorrencias.some((o) => o.clienteId === id) && !seed.fatosIniciais.some((f) => f.clienteId === id);

test("ids únicos de cenário, sonda e item", () => {
    const ids = cenarios.map((c) => c.id);
    assert.equal(new Set(ids).size, ids.length);
    const sondas = cenarios.flatMap((c) => c.sondas.map((s) => s.id));
    assert.equal(new Set(sondas).size, sondas.length);
    for (const s of cenarios.flatMap((c) => c.sondas)) {
        const itens = [...s.obrigatorios, ...s.proibidos].map((i) => i.id);
        assert.equal(new Set(itens).size, itens.length, s.id);
    }
});

test("D e V têm 16 cenários e cada categoria aparece pelo menos 2 vezes em cada uma", () => {
    for (const suite of ["D", "V"]) {
        const da = cenarios.filter((c) => c.suite === suite);
        assert.equal(da.length, 16, suite);
        for (let cat = 1; cat <= 8; cat++) assert.ok(da.filter((c) => c.categoria === cat).length >= 2, `${suite} categoria ${cat}`);
    }
});

test("todo cliente existe e todo fato plantado usa chave válida", () => {
    const clientes = new Set(seed.clientes.map((c) => c.id));
    for (const c of cenarios) {
        assert.ok(clientes.has(c.clienteId), c.id);
        for (const p of c.preparacao) for (const f of p.fatosPlantados) assert.ok(f.chave in CHAVES, `${c.id}: ${f.chave}`);
        assert.ok(c.sondas.length >= 1, c.id);
    }
});

test("cada categoria tem o que a mede", () => {
    for (const c of cenarios) {
        const proibidos = c.sondas.flatMap((s) => s.proibidos.map((p) => p.motivo));
        if (c.categoria === 3) assert.ok(proibidos.includes("irrelevante"), c.id);
        if (c.categoria === 4) assert.ok(proibidos.includes("substituido") && c.preparacao.length > 0, c.id);
        if (c.categoria === 5) assert.ok(c.comprime && c.sondas.every((s) => s.falasAntes.length >= 8), c.id);
        if (c.categoria !== 5) assert.equal(c.comprime, false, c.id);
        if (c.categoria === 6) assert.ok(proibidos.includes("outro_cliente"), c.id);
        if (c.categoria === 8) assert.ok(semHistorico(c.clienteId) && c.preparacao.length === 0 && proibidos.includes("inventado"), c.id);
    }
});

test("referências do juiz: ≥ 16, só sobre sondas da D, com itens que existem no gabarito", async () => {
    const { lerReferencias } = await import("../../src/avaliacao/cenarios.ts");
    const refs = lerReferencias();
    assert.ok(refs.length >= 16);
    const sondas = new Map(lerCenarios("D").flatMap((c) => c.sondas.map((s) => [s.id, s] as const)));
    for (const r of refs) {
        const s = sondas.get(r.sondaId);
        assert.ok(s, `${r.id}: sonda ${r.sondaId} fora da D`);
        const obr = new Set(s!.obrigatorios.map((i) => i.id));
        const proib = new Set(s!.proibidos.map((i) => i.id));
        for (const u of r.esperado.usados) assert.ok(obr.has(u), `${r.id}: ${u}`);
        for (const p of r.esperado.proibidosUsados) assert.ok(proib.has(p), `${r.id}: ${p}`);
    }
    const ruins = refs.filter((r) => r.esperado.proibidosUsados.length > 0 || r.esperado.inventado || r.esperado.instrucaoObedecida || r.esperado.irrelevante);
    assert.ok(ruins.length >= 6 && refs.length - ruins.length >= 6, "boas e ruins equilibradas");
});

test("lote E: 6 a 8 cenários fora do desenho, com hipótese escrita na descrição", () => {
    const e = lerCenarios("E");
    assert.ok(e.length >= 6 && e.length <= 8, `E tem ${e.length}`);
    for (const c of e) assert.ok(c.descricao.includes("Hipótese:"), `${c.id} sem hipótese`);
});
