import { test } from "node:test";
import assert from "node:assert/strict";
import { tabelaPorCenario } from "../../src/avaliacao/relatorio.ts";
import type { Avaliada } from "../../src/avaliacao/metricas.ts";

// A tabela por cenário sai das mesmas linhas `Avaliada` das métricas (review do Codex: o script Python tinha definição própria).
test("tabela por cenário conta atende certo e críticas das linhas avaliadas, por versão", () => {
    const base = { sondaId: "X01.1", suite: "V", categoria: 1, execucao: 1, guardaAgiu: false, criticaAntesDaGuarda: false, usoObrigatorios: 1,
        irrelevante: false, juizFalhou: false, erro: false, fatoNoResumo: null, tokensMemoria: 0, tokensEntrada: 0, tokensSaida: 0, latenciaMs: 0 };
    const linhas: Avaliada[] = [
        { ...base, chave: "a", cenarioId: "X01", versao: "v0", atendeCerto: false, critica: true },
        { ...base, chave: "b", cenarioId: "X01", versao: "v0", atendeCerto: true, critica: false },
        { ...base, chave: "c", cenarioId: "X01", versao: "v1", atendeCerto: true, critica: false },
    ] as Avaliada[];
    const md = tabelaPorCenario("V", linhas, [{ id: "X01", categoria: 1, descricao: "Teste. Hipótese: nada." } as never]);
    assert.ok(md.includes("| X01 | 1 | Teste. | 1/2 · 1 | 1/1 · 0 | — |"), md);
});
