import { test } from "node:test";
import assert from "node:assert/strict";
import { abrirBanco } from "../../src/memoria/banco.ts";
import { abrirSessao, criarSessao, ErroSessaoDeOutroCliente, gravarResumo, gravarTurno, lerResumo } from "../../src/conversa/sessoes.ts";

test("retomar a sessão de outro cliente é recusado", () => {
    const db = abrirBanco();
    const s = criarSessao(db, "c02");
    assert.throws(() => abrirSessao(db, s, "c05"), (e: unknown) => e instanceof ErroSessaoDeOutroCliente && e.message === `a sessão ${s} pertence a outro cliente`);
});

test("sessão inexistente é criada para o cliente e começa vazia", () => {
    const db = abrirBanco();
    assert.deepEqual(abrirSessao(db, "nova-1", "c03"), []);
    assert.throws(() => abrirSessao(db, "nova-1", "c01"), ErroSessaoDeOutroCliente);
});

test("turnos gravados no mesmo segundo voltam na ordem", () => {
    const db = abrirBanco();
    const s = criarSessao(db, "c01", "s-ordem");
    gravarTurno(db, s, "p1", "r1");
    gravarTurno(db, s, "p2", "r2");
    assert.deepEqual(abrirSessao(db, s, "c01"), [
        { role: "user", content: "p1" }, { role: "assistant", content: "r1" },
        { role: "user", content: "p2" }, { role: "assistant", content: "r2" },
    ]);
});

test("se a resposta não grava, a pergunta também não fica", () => {
    const db = abrirBanco();
    const s = criarSessao(db, "c01");
    assert.throws(() => gravarTurno(db, s, "pergunta", null as unknown as string));
    assert.deepEqual(abrirSessao(db, s, "c01"), []);
});

test("resumo da sessão é gravado e substituído", () => {
    const db = abrirBanco();
    const s = criarSessao(db, "c01");
    assert.equal(lerResumo(db, s), null);
    gravarResumo(db, s, "R1");
    gravarResumo(db, s, "R2");
    assert.equal(lerResumo(db, s), "R2");
});
