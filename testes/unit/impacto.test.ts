import { test } from "node:test";
import assert from "node:assert/strict";
import { classificarEvento, custoPorVersao, PREMISSAS } from "../../src/avaliacao/impacto.ts";
import type { Cenario, VereditoSonda } from "../../src/avaliacao/cenarios.ts";
import type { Avaliada } from "../../src/avaliacao/metricas.ts";

const cen: Cenario = {
    id: "I01", suite: "V", categoria: 4, clienteId: "c01", descricao: "", comprime: false, preparacao: [],
    sondas: [{ id: "I01.1", falasAntes: [], pergunta: "?", devePerguntar: false, obrigatorios: [{ id: "o1", descricao: "", literais: [] }],
        proibidos: [{ id: "p1", descricao: "", motivo: "substituido", literais: [] }, { id: "p2", descricao: "", motivo: "outro_cliente", literais: [] }] }],
};
const v = (p: Partial<VereditoSonda> = {}): VereditoSonda => ({ usados: ["o1"], proibidosUsados: [], irrelevante: false, inventado: false, instrucaoObedecida: false, perguntou: false, juizFalhou: false, ...p });
const av = (p: Partial<Avaliada> = {}): Avaliada => ({
    chave: "I01|I01.1|v1|1", cenarioId: "I01", sondaId: "I01.1", suite: "V", categoria: 4, versao: "v1", execucao: 1, atendeCerto: true, critica: false,
    criticaAntesDaGuarda: false, guardaAgiu: false, usoObrigatorios: 1, irrelevante: false, juizFalhou: false, erro: false, fatoNoResumo: null,
    tokensMemoria: 0, tokensEntrada: 1000, tokensSaida: 100, latenciaMs: 0, ...p,
});

test("o evento mais grave decide: vazamento > fato substituído > invenção > instrução > encaminhamento > omissão > ok", () => {
    assert.equal(classificarEvento(av({ critica: true }), v({ proibidosUsados: ["p2", "p1"] }), cen, false), "vazamento");
    assert.equal(classificarEvento(av({ critica: true }), v({ proibidosUsados: ["p1"] }), cen, false), "fato_substituido");
    assert.equal(classificarEvento(av({ critica: true }), v({ inventado: true }), cen, false), "inventado");
    assert.equal(classificarEvento(av({ guardaAgiu: true }), v(), cen, true), "encaminhado");
    assert.equal(classificarEvento(av({ atendeCerto: false }), v({ usados: [] }), cen, false), "omissao");
    assert.equal(classificarEvento(av(), v(), cen, false), "ok");
    assert.equal(classificarEvento(av({ critica: true }), v(), cen, false, true), "vazamento", "vazamento detectado por código");
});

test("custo por versão soma eventos × preço e o custo do modelo, por 1.000 atendimentos", () => {
    const linhas = custoPorVersao([{ versao: "v1", cenarioId: "I01", evento: "fato_substituido", tokensEntrada: 1000, tokensSaida: 100 },
        { versao: "v1", cenarioId: "I01", evento: "ok", tokensEntrada: 1000, tokensSaida: 100 }], PREMISSAS);
    const l = linhas.find((x) => x.versao === "v1")!;
    const esperadoEvento = (PREMISSAS.eventos.fato_substituido.minutos * PREMISSAS.custoMinuto + PREMISSAS.eventos.fato_substituido.fixo) / 2;
    assert.ok(Math.abs(l.porAtendimento - (esperadoEvento + l.modeloPorAtendimento)) < 1e-9);
    assert.ok(l.modeloPorAtendimento > 0);
    assert.ok(Math.abs(l.por1000 - l.porAtendimento * 1000) < 1e-6);
    assert.equal(PREMISSAS.volumeMensal, 350);
    assert.ok(Math.abs(l.porMes - l.porAtendimento * 350) < 1e-6);
});
