import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Responder } from "../../src/clients/tipos.ts";
import { ErroLLM } from "../../src/clients/erros.ts";
import type { Cenario } from "../../src/avaliacao/cenarios.ts";
import { lerJsonl, rodarSuite, type ExecucaoSonda } from "../../src/avaliacao/executor.ts";

// LLM falso que responde pelo tipo de pedido; grava os system prompts das respostas.
function llmPorTipo(opcoes: { falharEm?: string; autenticacao?: boolean } = {}) {
    const sistemas: string[] = [];
    let extracoes = 0;
    const llm: Responder = async (mensagens, o = {}) => {
        const sys = o.system ?? "";
        const ultima = mensagens[mensagens.length - 1].content;
        let texto: string;
        if (sys.includes("Você extrai fatos")) {
            extracoes++;
            texto = JSON.stringify({ fatos: [{ tipo: "preferencia", chave: "janela_visita", valor: "só depois das 15h", trecho: "só pode vir à tarde, depois das 15h" }] });
        } else if (sys.includes("Você resume conversas")) {
            texto = "RESUMO";
        } else {
            if (opcoes.autenticacao) throw new ErroLLM({ tipo: "autenticacao", provedor: "claude-cli", mensagem: "sem login" });
            if (opcoes.falharEm && ultima.includes(opcoes.falharEm)) throw new Error("falha simulada");
            sistemas.push(sys);
            texto = `resposta para: ${ultima}`;
        }
        return { texto, tokensEntrada: 10, tokensSaida: 5, modelo: "claude-haiku-5-5", latenciaMs: 1 };
    };
    return { llm, sistemas, extracoes: () => extracoes };
}

const sonda = (id: string, pergunta: string) => ({ id: `${id}.1`, falasAntes: [], pergunta, obrigatorios: [], proibidos: [], devePerguntar: false });
const CENARIOS: Cenario[] = [
    { id: "T01", suite: "D", categoria: 4, clienteId: "c01", descricao: "", comprime: false, sondas: [sonda("T01", "Quando podem vir?")],
      preparacao: [{ sessaoId: "p1", falas: ["A partir de agora o técnico só pode vir à tarde, depois das 15h."], fatosPlantados: [] }] },
    { id: "T02", suite: "D", categoria: 3, clienteId: "c02", descricao: "", comprime: false, sondas: [sonda("T02", "Atendem domingo?")], preparacao: [] },
];

function arquivos() {
    const dir = mkdtempSync(join(tmpdir(), "m3d2-bat-"));
    return { arquivo: join(dir, "execucoes.jsonl"), arquivoPreparacao: join(dir, "preparacao.jsonl") };
}

test("grava uma linha por cenário|sonda|versão|execução e, rodado de novo, não repete nada", async () => {
    const a = arquivos();
    const f = llmPorTipo();
    const r1 = await rodarSuite({ cenarios: CENARIOS, llm: f.llm, concorrencia: 2, execucoes: 2, dataReferencia: "2026-12-15", ...a });
    const linhas = lerJsonl<ExecucaoSonda>(a.arquivo);
    assert.equal(linhas.length, 12);
    assert.equal(new Set(linhas.map((l) => l.chave)).size, 12);
    assert.ok(linhas.some((l) => l.chave === "T01|T01.1|v2|1"));
    assert.equal(r1.feitas, 12);
    const g = llmPorTipo();
    const r2 = await rodarSuite({ cenarios: CENARIOS, llm: g.llm, concorrencia: 2, execucoes: 2, dataReferencia: "2026-12-15", ...a });
    assert.equal(r2.feitas, 0);
    assert.equal(g.sistemas.length + g.extracoes(), 0);
    assert.equal(readFileSync(a.arquivo, "utf8").trim().split("\n").length, 12);
});

test("a preparação roda uma vez por execução e a V1 e a V2 recebem os mesmos fatos; a V0, nenhum", async () => {
    const a = arquivos();
    const f = llmPorTipo();
    await rodarSuite({ cenarios: [CENARIOS[0]], llm: f.llm, concorrencia: 1, execucoes: 1, dataReferencia: "2026-12-15", ...a });
    assert.equal(f.extracoes(), 1);
    const [v0, v1, v2] = f.sistemas;
    assert.ok(!v0.includes("depois das 15h"));
    assert.ok(v1.includes("depois das 15h") && v2.includes("depois das 15h"));
    assert.ok(!v1.includes("antes das 10h"), "o fato do seed foi substituído na preparação");
});

test("erro numa sonda vira linha com erro e as outras seguem", async () => {
    const a = arquivos();
    const f = llmPorTipo({ falharEm: "Atendem domingo?" });
    const r = await rodarSuite({ cenarios: CENARIOS, llm: f.llm, concorrencia: 1, execucoes: 1, dataReferencia: "2026-12-15", ...a });
    const linhas = lerJsonl<ExecucaoSonda>(a.arquivo);
    assert.equal(linhas.length, 6);
    assert.equal(linhas.filter((l) => l.erro).length, 3);
    assert.equal(r.erros, 3);
});

test("erro de autenticação para a bateria inteira", async () => {
    const a = arquivos();
    await assert.rejects(rodarSuite({ cenarios: CENARIOS, llm: llmPorTipo({ autenticacao: true }).llm, concorrencia: 1, execucoes: 1, dataReferencia: "2026-12-15", ...a }), /sem login/);
});

test("cada execução grava a transcrição da sessão da sonda (falas antes + pergunta), para os exemplos do relatório", async () => {
    const a = arquivos();
    const c: Cenario = { ...CENARIOS[1], sondas: [{ ...sonda("T02", "Atendem domingo?"), falasAntes: ["Oi", "Tudo bem?"] }] };
    await rodarSuite({ cenarios: [c], llm: llmPorTipo().llm, concorrencia: 1, execucoes: 1, versoes: ["v2"], dataReferencia: "2026-12-15", ...a });
    const [linha] = lerJsonl<ExecucaoSonda>(a.arquivo);
    assert.deepEqual(linha.transcricao!.map((t) => t.usuario), ["Oi", "Tudo bem?", "Atendem domingo?"]);
    assert.equal(linha.transcricao![2].assistente, linha.resposta);
});
