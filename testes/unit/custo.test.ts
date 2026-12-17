import { test } from "node:test";
import assert from "node:assert/strict";
import { custoUSD } from "../../src/avaliacao/custo.ts";

test("custo pelo preço por milhão de tokens do modelo", () => {
    assert.equal(custoUSD("claude-haiku-5-5", 1_000_000, 1_000_000), 0.6);
    assert.equal(custoUSD("claude-sonnet-5-5", 1_000_000, 100_000), 3);
});

test("modelo sem preço conhecido devolve null (não inventa)", () => {
    assert.equal(custoUSD("gemini-x", 1000, 1000), null);
});
