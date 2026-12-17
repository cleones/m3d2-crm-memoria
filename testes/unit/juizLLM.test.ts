import { test } from "node:test";
import assert from "node:assert/strict";
import { provedorJuiz } from "../../src/avaliacao/juizLLM.ts";

function comEnv<T>(valor: string | undefined, fn: () => T): T {
    const antes = process.env.JUIZ_PROVEDOR;
    if (valor === undefined) delete process.env.JUIZ_PROVEDOR; else process.env.JUIZ_PROVEDOR = valor;
    try { return fn(); } finally {
        if (antes === undefined) delete process.env.JUIZ_PROVEDOR; else process.env.JUIZ_PROVEDOR = antes;
    }
}

test("juiz usa a API por padrão", () => {
    assert.equal(comEnv(undefined, provedorJuiz), "claude");
    assert.equal(comEnv("", provedorJuiz), "claude");
});

test("juiz aceita claude-cli", () => {
    assert.equal(comEnv("claude-cli", provedorJuiz), "claude-cli");
});

test("juiz recusa provedor fora da família Claude (o modelo do juiz é Sonnet)", () => {
    assert.throws(() => comEnv("openai", provedorJuiz), /JUIZ_PROVEDOR/);
});
