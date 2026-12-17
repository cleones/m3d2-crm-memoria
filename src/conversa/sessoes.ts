import { randomUUID } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import type { Mensagem } from "../clients/tipos.ts";

export class ErroSessaoDeOutroCliente extends Error {}

export function criarSessao(db: DatabaseSync, clienteId: string, id: string = randomUUID()): string {
    db.prepare("INSERT INTO sessoes (id, cliente_id) VALUES (?, ?)").run(id, clienteId);
    return id;
}

// A sessão fica presa ao cliente que a criou: retomar com outro cliente é recusado, nunca carregado.
export function abrirSessao(db: DatabaseSync, sessaoId: string, clienteId: string): Mensagem[] {
    const dona = db.prepare("SELECT cliente_id AS clienteId FROM sessoes WHERE id = ?").get(sessaoId) as { clienteId: string } | undefined;
    if (!dona) {
        criarSessao(db, clienteId, sessaoId);
        return [];
    }
    if (dona.clienteId !== clienteId) throw new ErroSessaoDeOutroCliente(`a sessão ${sessaoId} pertence a outro cliente`);
    const linhas = db.prepare("SELECT papel, conteudo FROM mensagens WHERE sessao_id = ? ORDER BY id").all(sessaoId) as { papel: Mensagem["role"]; conteudo: string }[];
    return linhas.map((l) => ({ role: l.papel, content: l.conteudo }));
}

// Pergunta e resposta entram juntas: o banco nunca guarda uma pergunta sem resposta.
// Ordem por `id`: o CURRENT_TIMESTAMP do SQLite só vai até o segundo.
export function gravarTurno(db: DatabaseSync, sessaoId: string, pergunta: string, resposta: string): void {
    const inserir = db.prepare("INSERT INTO mensagens (sessao_id, papel, conteudo) VALUES (?, ?, ?)");
    db.exec("BEGIN");
    try {
        inserir.run(sessaoId, "user", pergunta);
        inserir.run(sessaoId, "assistant", resposta);
        db.exec("COMMIT");
    } catch (erro) {
        db.exec("ROLLBACK");
        throw erro;
    }
}

export function gravarResumo(db: DatabaseSync, sessaoId: string, resumo: string): void {
    db.prepare("INSERT INTO resumos (sessao_id, resumo) VALUES (?, ?) ON CONFLICT(sessao_id) DO UPDATE SET resumo = excluded.resumo")
        .run(sessaoId, resumo);
}

export function lerResumo(db: DatabaseSync, sessaoId: string): string | null {
    const r = db.prepare("SELECT resumo FROM resumos WHERE sessao_id = ?").get(sessaoId) as { resumo: string } | undefined;
    return r?.resumo ?? null;
}
