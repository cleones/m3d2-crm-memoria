import type { DatabaseSync } from "node:sqlite";
import type { Fato, TipoFato } from "./tipos.ts";

// Lista fechada: o extrator só grava estas chaves. Uma chave nova é decisão de desenho, não do modelo.
export const CHAVES: Record<string, TipoFato> = {
    janela_visita: "preferencia",
    restricao_acesso: "preferencia",
    canal_preferido: "preferencia",
    responsavel_local: "contato",
    contato_nf: "contato",
    intencao_contrato: "relacionamento",
    satisfacao: "relacionamento",
    problema_relatado: "problema_relatado",
};

// Problemas se acumulam; os outros tipos têm um valor vigente por chave.
const ACUMULA = new Set<TipoFato>(["problema_relatado"]);

type NovoFato = { clienteId: string; chave: string; valor: string; trecho: string; sessaoId: string; data: string };

export function gravarFato(db: DatabaseSync, f: NovoFato): Fato {
    const tipo = CHAVES[f.chave];
    if (!tipo) throw new Error(`chave de fato inválida: ${f.chave}`);
    db.exec("BEGIN");
    try {
        if (!ACUMULA.has(tipo)) {
            db.prepare("UPDATE fatos SET substituido_em = ? WHERE cliente_id = ? AND chave = ? AND substituido_em IS NULL")
                .run(f.data, f.clienteId, f.chave);
        }
        const r = db.prepare(
            "INSERT INTO fatos (cliente_id, tipo, chave, valor, trecho, sessao_id, valido_desde) VALUES (?, ?, ?, ?, ?, ?, ?)",
        ).run(f.clienteId, tipo, f.chave, f.valor, f.trecho, f.sessaoId, f.data);
        db.exec("COMMIT");
        return { id: Number(r.lastInsertRowid), clienteId: f.clienteId, tipo, chave: f.chave, valor: f.valor, trecho: f.trecho, sessaoId: f.sessaoId, validoDesde: f.data, substituidoEm: null };
    } catch (erro) {
        db.exec("ROLLBACK");
        throw erro;
    }
}

const SELECAO = `SELECT id, cliente_id AS clienteId, tipo, chave, valor, trecho, sessao_id AS sessaoId,
    valido_desde AS validoDesde, substituido_em AS substituidoEm FROM fatos`;

export function fatosVigentes(db: DatabaseSync, clienteId: string): Fato[] {
    return db.prepare(`${SELECAO} WHERE cliente_id = ? AND substituido_em IS NULL ORDER BY id`).all(clienteId) as unknown as Fato[];
}

export function historicoFatos(db: DatabaseSync, clienteId: string): Fato[] {
    return db.prepare(`${SELECAO} WHERE cliente_id = ? ORDER BY id`).all(clienteId) as unknown as Fato[];
}

// Direito de eliminação (LGPD): contatos de empresas são dados pessoais. Sem `contato`, apaga tudo do cliente.
export function esquecer(db: DatabaseSync, clienteId: string, contato?: string): number {
    if (contato === undefined) return Number(db.prepare("DELETE FROM fatos WHERE cliente_id = ?").run(clienteId).changes);
    // Nome inteiro, e não pedaço: apagar "Ana" não apaga a "Mariana" (review independente).
    const nome = new RegExp(`(?<!\\p{L})${contato.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?!\\p{L})`, "iu");
    const alvos = (db.prepare("SELECT id, valor, trecho FROM fatos WHERE cliente_id = ?").all(clienteId) as { id: number; valor: string; trecho: string }[])
        .filter((f) => nome.test(f.valor) || nome.test(f.trecho));
    const apagar = db.prepare("DELETE FROM fatos WHERE id = ?");
    for (const f of alvos) apagar.run(f.id);
    return alvos.length;
}
