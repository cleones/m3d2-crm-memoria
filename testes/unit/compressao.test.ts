import { test } from "node:test";
import assert from "node:assert/strict";
import type { Mensagem } from "../../src/clients/tipos.ts";
import { estimarTokens, estimarTokensTexto, Janela } from "../../src/conversa/janela.ts";
import { montarContexto, talvezComprimir } from "../../src/conversa/compressao.ts";
import { criarLlmFalso } from "./llmFalso.ts";

const conversa = (n: number): Mensagem[] =>
    Array.from({ length: n }, (_, i) => ({ role: i % 2 === 0 ? "user" : "assistant", content: `mensagem ${i} ` + "x".repeat(60) }));

test("estimativa de tokens: 3 caracteres por token, arredondando para cima", () => {
    assert.equal(estimarTokensTexto("abcdefg"), 3);
    assert.equal(estimarTokens([{ role: "user", content: "abc" }, { role: "assistant", content: "abcd" }]), 3);
});

test("a janela não descarta mensagens sozinha: só avisa que passou do limite", () => {
    const j = new Janela([], 4);
    for (const m of conversa(6)) j.adicionar(m);
    assert.equal(j.mensagens().length, 6);
    assert.equal(j.passouDoLimite(), true);
    j.removerUltima();
    assert.equal(j.mensagens().length, 5);
});

test("abaixo do limite não chama o modelo nem a extração", async () => {
    const { llm, chamadas } = criarLlmFalso([]);
    let extraiu = false;
    const janela = new Janela(conversa(2));
    const r = await talvezComprimir({ llm, janela, resumoAnterior: null, limiteTokens: 1000, antesDeComprimir: async () => { extraiu = true; } });
    assert.deepEqual(r, { resumo: null, comprimiu: false });
    assert.equal(chamadas.length, 0);
    assert.equal(extraiu, false);
});

test("acima do limite extrai as mensagens que saem antes de resumir, e a janela fica com as recentes", async () => {
    const ordem: string[] = [];
    const { llm: llmBase, chamadas } = criarLlmFalso(["RESUMO NOVO"]);
    const llm: typeof llmBase = async (m, o) => { ordem.push("resumo"); return llmBase(m, o); };
    const msgs = conversa(8);
    const janela = new Janela(msgs);
    let saindo: Mensagem[] = [];
    const r = await talvezComprimir({
        llm, janela, resumoAnterior: "RESUMO ANTIGO", limiteTokens: 50,
        antesDeComprimir: async (m) => { ordem.push("extração"); saindo = m; },
    });
    assert.deepEqual(ordem, ["extração", "resumo"]);
    assert.deepEqual(saindo, msgs.slice(0, 4));
    assert.deepEqual(janela.mensagens(), msgs.slice(4));
    assert.deepEqual(r, { resumo: "RESUMO NOVO", comprimiu: true });
    assert.ok(chamadas[0].mensagens[0].content.includes("RESUMO ANTIGO"));
});

test("a parte que fica sempre começa por uma mensagem do usuário", async () => {
    const { llm } = criarLlmFalso(["R"]);
    const msgs = conversa(6);
    const janela = new Janela(msgs);
    await talvezComprimir({ llm, janela, resumoAnterior: null, limiteTokens: 10, antesDeComprimir: async () => {} });
    assert.equal(janela.mensagens()[0].role, "user");
    assert.deepEqual(janela.mensagens(), msgs.slice(2));
});

test("comprime também quando passa do limite de mensagens, mesmo com poucos tokens", async () => {
    const { llm } = criarLlmFalso(["R"]);
    const janela = new Janela([{ role: "user", content: "a" }, { role: "assistant", content: "b" }, { role: "user", content: "c" }, { role: "assistant", content: "d" }], 2);
    const r = await talvezComprimir({ llm, janela, resumoAnterior: null, limiteTokens: 10_000, antesDeComprimir: async () => {} });
    assert.equal(r.comprimiu, true);
});

test("montarContexto põe o resumo antes das mensagens recentes", () => {
    const u1: Mensagem = { role: "user", content: "oi" };
    assert.deepEqual(montarContexto(null, [u1]), [u1]);
    const ctx = montarContexto("R", [u1]);
    assert.deepEqual(ctx[0], { role: "user", content: "Resumo da conversa até aqui:\nR" });
    assert.equal(ctx[1].role, "assistant");
    assert.deepEqual(ctx[2], u1);
});
