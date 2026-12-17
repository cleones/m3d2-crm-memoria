import { test } from "node:test";
import assert from "node:assert/strict";
import { abrirBanco } from "../../src/memoria/banco.ts";
import { carregarSeed, lerEmpresa, lerSeed, validarSeed, type Seed } from "../../src/memoria/seed.ts";

const REF = "2026-12-15";

function seedLimpo(): Seed {
    return {
        clientes: [
            { id: "c01", razaoSocial: "Cantina Teste", segmento: "restaurante", clienteDesde: "2023-01-10", plano: "mensal", contatos: ["Ana"] },
            { id: "c02", razaoSocial: "Mercado Teste", segmento: "mercado", clienteDesde: "2024-05-02", plano: "avulso", contatos: ["Ana", "Rui"] },
        ],
        pedidos: [
            { id: "P001", clienteId: "c01", data: "2026-11-20", equipamento: "câmara fria", servico: "manutenção preventiva", status: "concluido", valor: 480, tecnico: "Joel" },
            { id: "P002", clienteId: "c02", data: "2026-12-18", equipamento: "balcão", servico: "troca de compressor", status: "agendado", valor: 1350, tecnico: "Lia" },
        ],
        ocorrencias: [
            { id: "O001", clienteId: "c01", data: "2026-10-03", equipamento: "câmara fria", descricao: "porta não veda", status: "resolvida", resolucao: "troca da borracha" },
        ],
        fatosIniciais: [],
    };
}

test("seed limpo não gera avisos", () => {
    assert.deepEqual(validarSeed(seedLimpo(), REF), []);
});

test("validarSeed aponta pedido duplicado, concluído no futuro, ocorrência sem cliente e contato repetido", () => {
    const s = seedLimpo();
    s.pedidos.push({ ...s.pedidos[0] });
    s.pedidos.push({ id: "P003", clienteId: "c01", data: "2026-12-20", equipamento: "balcão", servico: "visita", status: "concluido", valor: 100, tecnico: "Joel" });
    s.ocorrencias.push({ id: "O002", clienteId: "c99", data: "2026-10-03", equipamento: "x", descricao: "y", status: "aberta", resolucao: null });
    s.clientes[1].contatos.push("Rui");
    const avisos = validarSeed(s, REF);
    assert.equal(avisos.length, 4);
    assert.ok(avisos.some((a) => a.includes("P001") && a.includes("duplicado")));
    assert.ok(avisos.some((a) => a.includes("P003") && a.includes("futuro")));
    assert.ok(avisos.some((a) => a.includes("O002") && a.includes("c99")));
    assert.ok(avisos.some((a) => a.includes("c02") && a.includes("Rui")));
});

test("carregarSeed grava todos os itens", () => {
    const db = abrirBanco();
    const s = seedLimpo();
    carregarSeed(db, s);
    const conta = (t: string) => (db.prepare(`SELECT count(*) AS n FROM ${t}`).get() as any).n;
    assert.equal(conta("clientes"), 2);
    assert.equal(conta("pedidos"), 2);
    assert.equal(conta("ocorrencias"), 1);
});

test("os dados da entrega estão limpos e a empresa tem a data de referência", () => {
    const empresa = lerEmpresa();
    assert.equal(empresa.dataReferencia, REF);
    const seed = lerSeed();
    assert.deepEqual(validarSeed(seed, empresa.dataReferencia), []);
    assert.ok(seed.clientes.length >= 8);
    const contatos = seed.clientes.flatMap((c) => c.contatos);
    assert.ok(contatos.some((nome, i) => contatos.indexOf(nome) !== i), "precisa de um contato de mesmo nome em dois clientes");
});
