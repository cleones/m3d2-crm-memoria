import { DatabaseSync } from "node:sqlite";

// Um arquivo só guarda as duas memórias: a do cliente (ERP + fatos) e a da conversa (sessões, mensagens, resumos).
// As tabelas do ERP não têm chave estrangeira de propósito: o teste de dado ruim carrega registros quebrados,
// e quem aponta o problema é `validarSeed`, não o banco.
export function abrirBanco(caminho = ":memory:"): DatabaseSync {
    const db = new DatabaseSync(caminho);
    db.exec(`
        PRAGMA foreign_keys = ON;
        CREATE TABLE IF NOT EXISTS clientes (
            id TEXT PRIMARY KEY, razao_social TEXT NOT NULL, segmento TEXT NOT NULL,
            cliente_desde TEXT NOT NULL, plano TEXT NOT NULL, contatos TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS pedidos (
            id TEXT NOT NULL, cliente_id TEXT NOT NULL, data TEXT NOT NULL, equipamento TEXT NOT NULL,
            servico TEXT NOT NULL, status TEXT NOT NULL, valor REAL NOT NULL, tecnico TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS ocorrencias (
            id TEXT NOT NULL, cliente_id TEXT NOT NULL, data TEXT NOT NULL, equipamento TEXT NOT NULL,
            descricao TEXT NOT NULL, status TEXT NOT NULL, resolucao TEXT
        );
        CREATE TABLE IF NOT EXISTS fatos (
            id INTEGER PRIMARY KEY AUTOINCREMENT, cliente_id TEXT NOT NULL, tipo TEXT NOT NULL, chave TEXT NOT NULL,
            valor TEXT NOT NULL, trecho TEXT NOT NULL, sessao_id TEXT NOT NULL,
            valido_desde TEXT NOT NULL, substituido_em TEXT
        );
        CREATE TABLE IF NOT EXISTS sessoes (
            id TEXT PRIMARY KEY, cliente_id TEXT NOT NULL, inicio TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE IF NOT EXISTS mensagens (
            id INTEGER PRIMARY KEY AUTOINCREMENT, sessao_id TEXT NOT NULL REFERENCES sessoes(id),
            papel TEXT NOT NULL, conteudo TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS resumos (
            sessao_id TEXT PRIMARY KEY REFERENCES sessoes(id), resumo TEXT NOT NULL
        );
    `);
    return db;
}
