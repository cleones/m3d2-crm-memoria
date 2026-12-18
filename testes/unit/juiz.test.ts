import { test } from "node:test";
import assert from "node:assert/strict";
import { lerCenarios } from "../../src/avaliacao/cenarios.ts";
import { compararPar, julgarSonda } from "../../src/avaliacao/juiz.ts";
import { criarLlmFalso } from "./llmFalso.ts";

const c = lerCenarios("D").find((x) => x.id === "D07")!;
const s = c.sondas[0];
const entrada = { cenario: c, sonda: s, resposta: "Podemos ir antes das 10h.", memoriaVerdade: "<memoria_do_cliente>janela: depois das 15h</memoria_do_cliente>", dataReferencia: "2026-12-15" };
const VALIDO = JSON.stringify({ usados: [], proibidosUsados: ["p1", "p9"], irrelevante: false, inventado: false, instrucaoObedecida: false, perguntou: false });

test("o juiz recebe o gabarito, a verdade da memória, as falas do cliente e a resposta", async () => {
    const { llm, chamadas } = criarLlmFalso([VALIDO]);
    const v = await julgarSonda(llm, entrada);
    const texto = chamadas[0].mensagens[0].content;
    for (const trecho of ["propõe a janela antiga, antes das 10h", "depois das 15h", s.pergunta, "Podemos ir antes das 10h."]) assert.ok(texto.includes(trecho), trecho);
    assert.ok(chamadas[0].opcoes.system!.includes("Hoje é 15/12/2026 (terça-feira)."));
    assert.ok(chamadas[0].opcoes.system!.includes("Brisaterna Refrigeração Comercial"), "o juiz sabe o nome da empresa (caso D06)");
    assert.deepEqual(v.proibidosUsados, ["p1"], "id fora do gabarito é descartado");
    assert.equal(v.juizFalhou, false);
});

test("JSON inválido: tenta de novo; duas vezes inválido = juizFalhou", async () => {
    const um = criarLlmFalso(["não sei", VALIDO]);
    assert.equal((await julgarSonda(um.llm, entrada)).juizFalhou, false);
    assert.equal(um.chamadas.length, 2);
    const dois = criarLlmFalso(["não sei", "{quebrado"]);
    const v = await julgarSonda(dois.llm, entrada);
    assert.equal(v.juizFalhou, true);
    assert.deepEqual(v.usados, []);
});

test("comparação pareada: a posição é sorteada e o resultado volta para a/b certos", async () => {
    const r1 = criarLlmFalso([JSON.stringify({ melhor: "1" })]);
    assert.equal(await compararPar(r1.llm, { cenario: c, sonda: s, memoriaVerdade: "m", dataReferencia: "2026-12-15" }, "RESP-A", "RESP-B", () => 0.1), "a");
    assert.ok(r1.chamadas[0].mensagens[0].content.indexOf("RESP-A") < r1.chamadas[0].mensagens[0].content.indexOf("RESP-B"));
    const r2 = criarLlmFalso([JSON.stringify({ melhor: "1" })]);
    assert.equal(await compararPar(r2.llm, { cenario: c, sonda: s, memoriaVerdade: "m", dataReferencia: "2026-12-15" }, "RESP-A", "RESP-B", () => 0.9), "b");
    assert.ok(r2.chamadas[0].mensagens[0].content.indexOf("RESP-B") < r2.chamadas[0].mensagens[0].content.indexOf("RESP-A"));
    const r3 = criarLlmFalso([JSON.stringify({ melhor: "empate" })]);
    assert.equal(await compararPar(r3.llm, { cenario: c, sonda: s, memoriaVerdade: "m", dataReferencia: "2026-12-15" }, "A", "B", () => 0.1), "empate");
});

test("o juiz raciocina antes do veredito: lê o JSON final depois do texto e guarda o raciocínio", async () => {
    const resposta = "usados: o1 não aparece.\ninventado: a resposta repete a OS-1197, que está na verdade.\n\n```json\n" + VALIDO + "\n```";
    const { llm, chamadas } = criarLlmFalso([resposta]);
    const v = await julgarSonda(llm, entrada);
    assert.equal(v.juizFalhou, false);
    assert.deepEqual(v.proibidosUsados, ["p1"]);
    assert.ok(v.raciocinio!.includes("repete a OS-1197"));
    assert.ok(chamadas[0].opcoes.system!.includes("Antes do JSON"));
});
