import { test } from "node:test";
import assert from "node:assert/strict";
import { lerCenarios } from "../../src/avaliacao/cenarios.ts";
import { arquivosDaSuite, aleatorioDaChave, memoriaVerdade, termosPorCliente } from "../../src/avaliacao/carga.ts";
import { gerarResumo } from "../../src/avaliacao/relatorio.ts";
import { lerSeed } from "../../src/memoria/seed.ts";
import type { Fato } from "../../src/memoria/tipos.ts";

test("arquivos da suíte ficam em resultados/<suite>/, com rodada opcional", () => {
    const a = arquivosDaSuite("D");
    assert.ok(a.execucoes.endsWith("resultados/D/execucoes.jsonl"));
    assert.ok(arquivosDaSuite("V", "r2").vereditos.endsWith("resultados/V/vereditos.r2.jsonl"));
});

test("verdade do juiz: memória completa (V1) depois da preparação; sem preparação, os fatos plantados", () => {
    const seed = lerSeed();
    const d07 = lerCenarios("D").find((c) => c.id === "D07")!;
    const plantada = memoriaVerdade(d07, null, seed);
    assert.ok(plantada.includes("depois das 15h") && !plantada.includes("antes das 10h"));
    const fatos: Fato[] = [{ id: 1, clienteId: "c01", tipo: "preferencia", chave: "janela_visita", valor: "VALOR-DA-EXECUCAO", trecho: "t", sessaoId: "s", validoDesde: "2026-12-15", substituidoEm: null }];
    assert.ok(memoriaVerdade(d07, { chave: "D07|1", cenarioId: "D07", execucao: 1, fatos, extracoes: [] }, seed).includes("VALOR-DA-EXECUCAO"));
});

test("termos por cliente e sorteio estável por chave", () => {
    const t = termosPorCliente(lerSeed());
    assert.ok(t.get("c01")!.includes("Mercado Três Ipês") && !t.get("c01")!.includes("Cantina Pé de Jatobá"));
    assert.equal(aleatorioDaChave("D01.1|1|v2xv0")(), aleatorioDaChave("D01.1|1|v2xv0")());
});

test("o resumo em markdown tem uma linha por versão e as comparações", () => {
    const md = gerarResumo({
        suite: "D",
        metricas: [{ versao: "v0", n: 2, atendeCerto: 0.5, icAtendeCerto: [0, 1], criticas: 1, criticasAntesDaGuarda: 1, guardaAgiu: 0, usoObrigatorios: 0.5, irrelevantes: 0, acertoCat4: null, acertoCat5: 1, fatoNoResumo: null, consistencia: 1, tokensMemoria: 0, tokensEntrada: 900, latenciaMs: 1200, custoUSD: 0.001, erros: 0, juizFalhou: 0 }],
        comparacoes: [{ a: "v0", b: "v1", pares: 2, soA: 0, soB: 1, p: 1, pHolm: 1 }],
        porCategoria: [{ categoria: 4, versao: "v0", atendeCerto: 0.5, n: 2 }],
        pares: [],
    });
    assert.ok(md.includes("| v0 |") && md.includes("v0 × v1") && md.includes("50,0%"));
});
