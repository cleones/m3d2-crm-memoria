import { test } from "node:test";
import assert from "node:assert/strict";
import { withRetry } from "../../src/utils/withRetry.ts";
import { ErroLLM, type TipoErroLLM } from "../../src/clients/erros.ts";

const erro = (tipo: TipoErroLLM, esperarMs?: number) =>
    new ErroLLM({ tipo, provedor: "claude", mensagem: tipo, esperarMs });

test("repete erros de limite e devolve o sucesso da 3ª tentativa", async () => {
    let chamadas = 0;
    const r = await withRetry(async () => {
        chamadas++;
        if (chamadas < 3) throw erro("limite");
        return "ok";
    }, 3, 0.001);
    assert.equal(r, "ok");
    assert.equal(chamadas, 3);
});

test("401 não é repetido", async () => {
    let chamadas = 0;
    await assert.rejects(withRetry(async () => { chamadas++; throw erro("autenticacao"); }, 3, 0.001), { tipo: "autenticacao" });
    assert.equal(chamadas, 1);
});

test("esgota as tentativas e lança o último erro", async () => {
    let chamadas = 0;
    await assert.rejects(
        withRetry(async () => { chamadas++; throw erro(chamadas === 3 ? "timeout" : "servidor"); }, 3, 0.001),
        { tipo: "timeout" },
    );
    assert.equal(chamadas, 3);
});

test("erro que não é ErroLLM não é repetido", async () => {
    let chamadas = 0;
    await assert.rejects(withRetry(async () => { chamadas++; throw new TypeError("bug"); }, 3, 0.001), TypeError);
    assert.equal(chamadas, 1);
});

test("respeita o esperarMs do servidor", async () => {
    let chamadas = 0;
    const inicio = performance.now();
    await withRetry(async () => {
        chamadas++;
        if (chamadas === 1) throw erro("limite", 120);
        return "ok";
    }, 3, 0.001);
    // Margem de 5 ms para a granularidade do timer; o backoff sozinho esperaria ~1 ms.
    assert.ok(performance.now() - inicio >= 115, "esperou menos que o retry-after");
});
