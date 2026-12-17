import { test } from "node:test";
import assert from "node:assert/strict";
import { abrirBanco } from "../../src/memoria/banco.ts";
import { carregarSeed, lerSeed } from "../../src/memoria/seed.ts";
import { exigirCliente, lerArgumentos, USO } from "../../src/chat/argumentos.ts";

test("lê cliente, versão, sessão e a flag de memória", () => {
    assert.deepEqual(lerArgumentos(["--cliente", "c03", "--versao", "v2", "--sessao", "abc", "--mostrar-memoria"]),
        { clienteId: "c03", versao: "v2", sessaoId: "abc", mostrarMemoria: true });
    assert.deepEqual(lerArgumentos(["--cliente", "c01", "--versao", "v0"]), { clienteId: "c01", versao: "v0", sessaoId: undefined, mostrarMemoria: false });
});

test("sem cliente ou com versão inválida mostra o uso", () => {
    assert.throws(() => lerArgumentos(["--versao", "v1"]), (e: unknown) => (e as Error).message === USO);
    assert.throws(() => lerArgumentos(["--cliente", "c01", "--versao", "v3"]), (e: unknown) => (e as Error).message === USO);
});

test("cliente inexistente é recusado", () => {
    const db = abrirBanco();
    carregarSeed(db, lerSeed());
    assert.throws(() => exigirCliente(db, "c99"), /cliente não encontrado: c99/);
    assert.equal(exigirCliente(db, "c01").razaoSocial, "Cantina Pé de Jatobá");
});
