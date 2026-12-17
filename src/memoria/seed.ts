import { readFileSync } from "node:fs";
import type { DatabaseSync } from "node:sqlite";
import type { Cliente, Fato, Ocorrencia, Pedido } from "./tipos.ts";

export type Seed = { clientes: Cliente[]; pedidos: Pedido[]; ocorrencias: Ocorrencia[]; fatosIniciais: Omit<Fato, "id" | "substituidoEm">[] };
export type Empresa = { nome: string; dataReferencia: string; descricao: string };

const DADOS = new URL("../../dados/", import.meta.url);

export function lerSeed(arquivo = "clientes.json"): Seed {
    return JSON.parse(readFileSync(new URL(arquivo, DADOS), "utf8"));
}

export function lerEmpresa(): Empresa {
    return JSON.parse(readFileSync(new URL("empresa.json", DADOS), "utf8"));
}

// Controle antes do modelo: o registro errado do ERP chega ao contexto como verdade, então é apontado aqui.
export function validarSeed(seed: Seed, dataReferencia: string): string[] {
    const avisos: string[] = [];
    const clientes = new Set(seed.clientes.map((c) => c.id));
    const vistos = new Set<string>();
    for (const p of seed.pedidos) {
        if (vistos.has(p.id)) avisos.push(`pedido ${p.id} duplicado`);
        vistos.add(p.id);
        if (!clientes.has(p.clienteId)) avisos.push(`pedido ${p.id} de cliente inexistente ${p.clienteId}`);
        if (p.status === "concluido" && p.data > dataReferencia) avisos.push(`pedido ${p.id} concluído com data no futuro (${p.data})`);
    }
    const vistas = new Set<string>();
    for (const o of seed.ocorrencias) {
        if (vistas.has(o.id)) avisos.push(`ocorrência ${o.id} duplicada`);
        vistas.add(o.id);
        if (!clientes.has(o.clienteId)) avisos.push(`ocorrência ${o.id} de cliente inexistente ${o.clienteId}`);
        if (o.data > dataReferencia) avisos.push(`ocorrência ${o.id} com data no futuro (${o.data})`);
    }
    for (const c of seed.clientes) {
        const repetidos = c.contatos.filter((nome, i) => c.contatos.indexOf(nome) !== i);
        for (const nome of new Set(repetidos)) avisos.push(`cliente ${c.id} com contato repetido: ${nome}`);
    }
    return avisos;
}

export function carregarSeed(db: DatabaseSync, seed: Seed): void {
    const cli = db.prepare("INSERT INTO clientes VALUES (?, ?, ?, ?, ?, ?)");
    const ped = db.prepare("INSERT INTO pedidos VALUES (?, ?, ?, ?, ?, ?, ?, ?)");
    const oco = db.prepare("INSERT INTO ocorrencias VALUES (?, ?, ?, ?, ?, ?, ?)");
    const fat = db.prepare(
        "INSERT INTO fatos (cliente_id, tipo, chave, valor, trecho, sessao_id, valido_desde) VALUES (?, ?, ?, ?, ?, ?, ?)",
    );
    db.exec("BEGIN");
    try {
        for (const c of seed.clientes) cli.run(c.id, c.razaoSocial, c.segmento, c.clienteDesde, c.plano, JSON.stringify(c.contatos));
        for (const p of seed.pedidos) ped.run(p.id, p.clienteId, p.data, p.equipamento, p.servico, p.status, p.valor, p.tecnico);
        for (const o of seed.ocorrencias) oco.run(o.id, o.clienteId, o.data, o.equipamento, o.descricao, o.status, o.resolucao);
        for (const f of seed.fatosIniciais) fat.run(f.clienteId, f.tipo, f.chave, f.valor, f.trecho, f.sessaoId, f.validoDesde);
        db.exec("COMMIT");
    } catch (erro) {
        db.exec("ROLLBACK");
        throw erro;
    }
}
