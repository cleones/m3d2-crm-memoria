import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { abrirBanco } from "../../src/memoria/banco.ts";

test("abrir o mesmo arquivo duas vezes não falha nem duplica tabelas", () => {
    const arquivo = join(mkdtempSync(join(tmpdir(), "m3d2-")), "crm.db");
    abrirBanco(arquivo).close();
    const db = abrirBanco(arquivo);
    const tabelas = db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all().map((r: any) => r.name);
    assert.deepEqual(tabelas, ["clientes", "fatos", "mensagens", "ocorrencias", "pedidos", "resumos", "sessoes"]);
});
