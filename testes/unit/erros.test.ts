import { test } from "node:test";
import assert from "node:assert/strict";
import Openai from "openai";
import Anthropic from "@anthropic-ai/sdk";
import { ErroLLM, traduzirErroDoSdk } from "../../src/clients/erros.ts";

const sdks = [
    { nome: "openai" as const, sdk: Openai },
    { nome: "claude" as const, sdk: Anthropic },
];

for (const { nome, sdk } of sdks) {
    const traduzir = (erro: unknown) => traduzirErroDoSdk(erro, nome, sdk);
    const apiError = (status: number | undefined, headers?: Record<string, string>) =>
        new sdk.APIError(status as number, {}, "falhou", new Headers(headers ?? {}));

    test(`${nome}: timeout vem antes de conexão (herança)`, () => {
        assert.equal(traduzir(new sdk.APIConnectionTimeoutError()).tipo, "timeout");
    });

    test(`${nome}: falha de conexão vira conexao`, () => {
        assert.equal(traduzir(new sdk.APIConnectionError({ message: "ECONNREFUSED" })).tipo, "conexao");
    });

    test(`${nome}: 429 com retry-after vira limite e guarda a espera`, () => {
        const erro = traduzir(apiError(429, { "retry-after": "2" }));
        assert.equal(erro.tipo, "limite");
        assert.equal(erro.esperarMs, 2000);
        assert.equal(erro.retentavel, true);
    });

    for (const status of [500, 503, 529, 409]) {
        test(`${nome}: ${status} vira servidor`, () => {
            assert.equal(traduzir(apiError(status)).tipo, "servidor");
        });
    }

    test(`${nome}: 401 vira autenticacao e não é retentável`, () => {
        const erro = traduzir(apiError(401));
        assert.equal(erro.tipo, "autenticacao");
        assert.equal(erro.retentavel, false);
    });

    test(`${nome}: 400 vira requisicao`, () => {
        assert.equal(traduzir(apiError(400)).tipo, "requisicao");
    });

    test(`${nome}: APIError sem status vira desconhecido`, () => {
        assert.equal(traduzir(apiError(undefined)).tipo, "desconhecido");
    });
}

test("um ErroLLM já traduzido volta igual", () => {
    const original = new ErroLLM({ tipo: "recusa", provedor: "claude", mensagem: "recusou" });
    assert.equal(traduzirErroDoSdk(original, "claude", Anthropic), original);
});
