import { test } from "node:test";
import assert from "node:assert/strict";
import { lerUsoCli } from "../../src/clients/claudeCli.ts";

test("tokens de entrada somam o cache: o claude -p põe quase tudo em cache_creation", () => {
    // Forma real da saída de `claude -p --output-format json` (smoke de 2026-12-03).
    const uso = lerUsoCli({ usage: { input_tokens: 2, cache_creation_input_tokens: 572, cache_read_input_tokens: 30, output_tokens: 4 } });
    assert.deepEqual(uso, { tokensEntrada: 604, tokensSaida: 4 });
});

test("sem usage os tokens ficam 0", () => {
    assert.deepEqual(lerUsoCli({}), { tokensEntrada: 0, tokensSaida: 0 });
});
