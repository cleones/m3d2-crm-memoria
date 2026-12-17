import { test } from "node:test";
import assert from "node:assert/strict";
import { criarLimitador } from "../../src/utils/limitador.ts";

test("nunca passa do máximo de tarefas simultâneas", async () => {
    const limitar = criarLimitador(4);
    let ativas = 0;
    let maximo = 0;
    const tarefas = Array.from({ length: 10 }, (_, i) =>
        limitar(async () => {
            ativas++;
            maximo = Math.max(maximo, ativas);
            await new Promise((r) => setTimeout(r, 5 + (i % 3)));
            ativas--;
            return i;
        }),
    );
    const resultados = await Promise.all(tarefas);
    assert.deepEqual(resultados, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
    assert.equal(maximo, 4);
});

test("uma tarefa que falha libera a vaga", async () => {
    const limitar = criarLimitador(1);
    await assert.rejects(limitar(async () => { throw new Error("x"); }));
    assert.equal(await limitar(async () => "seguiu"), "seguiu");
});

test("concorrência pelo argv: padrão 2, aceita 1–4", async () => {
    const { concorrenciaDoArgv } = await import("../../src/utils/limitador.ts");
    assert.equal(concorrenciaDoArgv(["node", "x"]), 2);
    assert.equal(concorrenciaDoArgv(["node", "x", "--concorrencia", "3"]), 3);
    assert.equal(concorrenciaDoArgv(["node", "x", "--concorrencia", "9"]), 2);
    assert.equal(concorrenciaDoArgv(["node", "x", "--concorrencia"]), 2);
});
