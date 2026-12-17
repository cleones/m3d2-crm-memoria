import { test } from "node:test";
import assert from "node:assert/strict";
import { provedorAtual, mensagemDeConfiguracao } from "../../src/clients/llm.ts";
import { ErroLLM } from "../../src/clients/erros.ts";

function comProvedor<T>(valor: string | undefined, fn: () => T): T {
    const antes = process.env.LLM_PROVEDOR;
    if (valor === undefined) delete process.env.LLM_PROVEDOR;
    else process.env.LLM_PROVEDOR = valor;
    try { return fn(); } finally {
        if (antes === undefined) delete process.env.LLM_PROVEDOR;
        else process.env.LLM_PROVEDOR = antes;
    }
}

test("provedor inválido lança ErroLLM de requisição", () => {
    comProvedor("xyz", () => {
        assert.throws(() => provedorAtual(), (e: unknown) => e instanceof ErroLLM && e.tipo === "requisicao");
    });
});

test("sem LLM_PROVEDOR o padrão é claude", () => {
    assert.equal(comProvedor(undefined, provedorAtual), "claude");
    assert.equal(comProvedor("", provedorAtual), "claude");
});

test("mensagem de configuração aponta a variável e o guia", () => {
    const erro = new ErroLLM({ tipo: "autenticacao", provedor: "openai", mensagem: "401", status: 401 });
    const texto = mensagemDeConfiguracao(erro);
    assert.match(texto, /OPENAI_API_KEY/);
    assert.match(texto, /\.env\.local/);
    assert.match(texto, /docs\/provedores\.md/);
});

test("mensagem de configuração do claude aponta ANTHROPIC_API_KEY", () => {
    const erro = new ErroLLM({ tipo: "autenticacao", provedor: "claude", mensagem: "401", status: 401 });
    assert.match(mensagemDeConfiguracao(erro), /ANTHROPIC_API_KEY/);
});
