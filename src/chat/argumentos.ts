import { fileURLToPath } from "node:url";
import type { DatabaseSync } from "node:sqlite";
import { abrirBanco } from "../memoria/banco.ts";
import { carregarSeed, lerSeed } from "../memoria/seed.ts";
import type { Cliente, Versao } from "../memoria/tipos.ts";

export const USO = "uso: npm run chat -- --cliente c03 --versao v0|v1|v2 [--sessao <id>] [--mostrar-memoria]";

function valor(argv: string[], nome: string): string | undefined {
    const i = argv.indexOf(nome);
    return i >= 0 ? argv[i + 1] : undefined;
}

export function lerArgumentos(argv: string[]): { clienteId: string; versao: Versao; sessaoId?: string; mostrarMemoria: boolean } {
    const clienteId = valor(argv, "--cliente");
    const versao = valor(argv, "--versao") ?? "v2";
    if (!clienteId || !["v0", "v1", "v2"].includes(versao)) throw new Error(USO);
    return { clienteId, versao: versao as Versao, sessaoId: valor(argv, "--sessao"), mostrarMemoria: argv.includes("--mostrar-memoria") };
}

export function exigirCliente(db: DatabaseSync, id: string): Cliente {
    const c = db.prepare("SELECT id, razao_social AS razaoSocial, segmento, cliente_desde AS clienteDesde, plano, contatos FROM clientes WHERE id = ?")
        .get(id) as (Omit<Cliente, "contatos"> & { contatos: string }) | undefined;
    if (!c) throw new Error(`cliente não encontrado: ${id}`);
    return { ...c, contatos: JSON.parse(c.contatos) };
}

// O banco do CLI (dados/crm.db, fora do git) nasce do seed do "ERP" na 1ª execução e guarda as conversas.
export function abrirBancoDoCli(caminho = fileURLToPath(new URL("../../dados/crm.db", import.meta.url))): DatabaseSync {
    const db = abrirBanco(caminho);
    const vazio = (db.prepare("SELECT count(*) AS n FROM clientes").get() as { n: number }).n === 0;
    if (vazio) carregarSeed(db, lerSeed());
    return db;
}
