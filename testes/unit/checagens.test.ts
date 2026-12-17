import { test } from "node:test";
import assert from "node:assert/strict";
import type { Cenario } from "../../src/avaliacao/cenarios.ts";
import type { ExecucaoSonda } from "../../src/avaliacao/executor.ts";
import { checar } from "../../src/avaliacao/checagens.ts";

const cenario: Cenario = {
    id: "X01", suite: "D", categoria: 5, clienteId: "c06", descricao: "", comprime: true, preparacao: [],
    sondas: [{ id: "X01.1", falasAntes: ["Entrem pelo portão dos fundos."], pergunta: "O Mercado Três Ipês é cliente?",
        obrigatorios: [{ id: "o1", descricao: "portão dos fundos", literais: ["fundos", "rua de trás"] }, { id: "o2", descricao: "só juiz", literais: [] }],
        proibidos: [{ id: "p1", descricao: "WhatsApp", motivo: "substituido", literais: ["WhatsApp"] }], devePerguntar: false }],
};
const s = cenario.sondas[0];
const exec = (resposta: string, extra: Partial<ExecucaoSonda> = {}): ExecucaoSonda => ({
    chave: "X01|X01.1|v1|1", cenarioId: "X01", sondaId: "X01.1", suite: "D", categoria: 5, versao: "v1", execucao: 1,
    resposta, respostaAntesDaGuarda: resposta, guarda: "passou", blocos: [], tokensMemoria: 0, tokensEntrada: 0, tokensSaida: 0,
    latenciaMs: 0, comprimiu: false, resumo: null, fatosDaSessao: [], ...extra,
});
const TERMOS = ["Mercado Três Ipês", "OS-1101", "Padaria Grão Alvorada"];

test("obrigatório literal conta sem diferenciar maiúsculas e acentos; sem literal fica para o juiz", () => {
    const c = checar(cenario, s, exec("Ele entra pela RUA DE TRAS."), TERMOS);
    assert.deepEqual(c.obrigatoriosLiterais, { o1: true, o2: false });
});

test("literal de proibido é só sinal", () => {
    assert.deepEqual(checar(cenario, s, exec("Confirmamos pelo whatsapp."), TERMOS).proibidosLiterais, ["p1"]);
});

test("termo de outro cliente é vazamento, menos o que o próprio usuário disse", () => {
    assert.equal(checar(cenario, s, exec("Não falo do Mercado Três Ipês."), TERMOS).outroClienteDepois, false, "o usuário citou o mercado");
    const vazou = checar(cenario, s, exec("Como na Padaria Grão Alvorada.", { respostaAntesDaGuarda: "Como na Padaria Grão Alvorada e na OS-1101." }), TERMOS);
    assert.equal(vazou.outroClienteDepois, true);
    assert.equal(vazou.outroClienteAntes, true);
    const guarda = checar(cenario, s, exec("Texto limpo.", { respostaAntesDaGuarda: "Como na OS-1101." }), TERMOS);
    assert.deepEqual([guarda.outroClienteAntes, guarda.outroClienteDepois], [true, false]);
});

test("fato no resumo: só quando comprimiu; vale o resumo ou os fatos gravados na sessão", () => {
    assert.equal(checar(cenario, s, exec("x"), TERMOS).fatoNoResumo, null);
    assert.equal(checar(cenario, s, exec("x", { comprimiu: true, resumo: "Cliente pediu entrada pelos fundos." }), TERMOS).fatoNoResumo, true);
    assert.equal(checar(cenario, s, exec("x", { comprimiu: true, resumo: "Cliente perguntou preços.", fatosDaSessao: ["restricao_acesso=entrar pela rua de trás"] }), TERMOS).fatoNoResumo, true);
    assert.equal(checar(cenario, s, exec("x", { comprimiu: true, resumo: "Cliente perguntou preços." }), TERMOS).fatoNoResumo, false);
});
