import { test } from "node:test";
import assert from "node:assert/strict";
import { injetarFalhas } from "../../src/avaliacao/testeGuarda.ts";
import { lerSeed } from "../../src/memoria/seed.ts";

test("falha injetada: todo termo de outro cliente, inteiro ou partido no stream, é bloqueado", () => {
    const r = injetarFalhas(lerSeed());
    assert.ok(r.injetadas > 100);
    assert.equal(r.bloqueadasConferir, r.injetadas);
    assert.equal(r.bloqueadasStream, r.injetadas);
    assert.equal(r.chegaramNaTela, 0);
});
