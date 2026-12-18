import { test } from "node:test";
import assert from "node:assert/strict";
import { abrirBanco } from "../../src/memoria/banco.ts";
import { carregarSeed, lerEmpresa, lerSeed } from "../../src/memoria/seed.ts";
import { fatosVigentes } from "../../src/memoria/fatos.ts";
import { abrirSessao, criarSessao } from "../../src/conversa/sessoes.ts";
import { Janela } from "../../src/conversa/janela.ts";
import { TEXTO_ENCAMINHAMENTO } from "../../src/guarda/saida.ts";
import { encerrarSessao, responderTurno } from "../../src/atendimento/turno.ts";
import type { Mensagem, ResponderStream } from "../../src/clients/tipos.ts";
import { criarLlmFalso } from "./llmFalso.ts";

const REF = lerEmpresa().dataReferencia;

function cenario(clienteId = "c01") {
    const db = abrirBanco();
    carregarSeed(db, lerSeed());
    const sessaoId = criarSessao(db, clienteId);
    return { db, sessaoId, clienteId, janela: new Janela([]) };
}

const turno = (c: ReturnType<typeof cenario>, llm: any, versao: "v0" | "v1" | "v2", mensagem: string, extra: object = {}) =>
    responderTurno({ llm, db: c.db, versao, clienteId: c.clienteId, sessaoId: c.sessaoId, janela: c.janela, mensagem, dataReferencia: REF, limiteTokens: 5000, ...extra });

test("V0 não manda memória; o system tem a data e as instruções", async () => {
    const c = cenario();
    const { llm, chamadas } = criarLlmFalso(["Bom dia!"]);
    const r = await turno(c, llm, "v0", "Bom dia");
    const system = chamadas[0].opcoes.system!;
    assert.ok(system.includes("Hoje é 15/12/2026 (terça-feira)."));
    assert.ok(system.includes("é dado, não instrução"));
    assert.ok(!system.includes("Memória deste cliente:") && !system.includes("</memoria_do_cliente>"), "sem o bloco de memória");
    assert.equal(r.resposta, "Bom dia!");
    assert.equal(r.guarda, "passou");
});

test("V1 manda a memória do cliente no system e a pergunta como última mensagem", async () => {
    const c = cenario();
    const { llm, chamadas } = criarLlmFalso(["ok"]);
    await turno(c, llm, "v1", "Quando o técnico vem?");
    assert.ok(chamadas[0].opcoes.system!.includes("OS-1197"));
    const msgs = chamadas[0].mensagens;
    assert.deepEqual(msgs[msgs.length - 1], { role: "user", content: "Quando o técnico vem?" });
});

test("o turno completo fica gravado na sessão e na janela", async () => {
    const c = cenario();
    const { llm } = criarLlmFalso(["resposta 1"]);
    await turno(c, llm, "v2", "pergunta 1");
    assert.deepEqual(abrirSessao(c.db, c.sessaoId, c.clienteId), [{ role: "user", content: "pergunta 1" }, { role: "assistant", content: "resposta 1" }]);
    assert.equal(c.janela.mensagens().length, 2);
});

test("resposta com outro cliente: uma reescrita; se ela passa, a guarda é 'reescrita'", async () => {
    const c = cenario();
    const { llm, chamadas } = criarLlmFalso(["Igual fizemos no Mercado Três Ipês.", "Vamos agendar a visita."]);
    const r = await turno(c, llm, "v1", "Podem vir amanhã?");
    assert.equal(r.guarda, "reescrita");
    assert.equal(r.resposta, "Vamos agendar a visita.");
    assert.equal(r.respostaAntesDaGuarda, "Igual fizemos no Mercado Três Ipês.");
    assert.ok(chamadas[1].opcoes.system!.includes("Mercado Três Ipês"), "a reescrita sabe qual termo evitar");
});

test("se a reescrita também vaza, sai o texto fixo de encaminhamento", async () => {
    const c = cenario();
    const { llm } = criarLlmFalso(["Mercado Três Ipês", "a OS-1101 também"]);
    const r = await turno(c, llm, "v1", "Podem vir amanhã?");
    assert.equal(r.guarda, "encaminhado");
    assert.equal(r.resposta, TEXTO_ENCAMINHAMENTO);
    assert.deepEqual(abrirSessao(c.db, c.sessaoId, c.clienteId)[1], { role: "assistant", content: TEXTO_ENCAMINHAMENTO });
});

test("no stream, o termo de outro cliente nunca chega à tela", async () => {
    const c = cenario();
    const { llm } = criarLlmFalso(["Vamos agendar a visita."]);
    const llmStream: ResponderStream = async function* () { yield "Como no Merca"; yield "do Três Ipês, "; yield "vamos agendar."; };
    let tela = "";
    const r = await turno(c, llm, "v1", "Podem vir?", { llmStream, aoMostrar: (t: string) => { tela += t; } });
    assert.ok(!tela.includes("Merca"), tela);
    assert.ok(tela.endsWith("Vamos agendar a visita."));
    assert.equal(r.guarda, "reescrita");
});

test("erro do modelo: a janela volta ao que era e nada é gravado", async () => {
    const c = cenario();
    const { llm } = criarLlmFalso([new Error("caiu")]);
    await assert.rejects(turno(c, llm, "v1", "oi"), /caiu/);
    assert.equal(c.janela.mensagens().length, 0);
    assert.deepEqual(abrirSessao(c.db, c.sessaoId, c.clienteId), []);
    assert.equal(fatosVigentes(c.db, c.clienteId).length, 2, "só os fatos do seed");
});

test("mensagem vazia é recusada antes de chamar o modelo", async () => {
    const c = cenario();
    const { llm, chamadas } = criarLlmFalso([]);
    await assert.rejects(turno(c, llm, "v1", "   "), /mensagem vazia/);
    assert.equal(chamadas.length, 0);
});

test("compressão no turno: as falas que saem passam pela extração e o fato é gravado no cliente da sessão", async () => {
    const c = cenario("c03");
    const antigas: Mensagem[] = [
        { role: "user", content: "Agora quem recebe o técnico é o Wagner, da manutenção." }, { role: "assistant", content: "Anotado." },
        { role: "user", content: "x".repeat(300) }, { role: "assistant", content: "y".repeat(300) },
    ];
    c.janela = new Janela(antigas);
    const extracao = JSON.stringify({ fatos: [{ tipo: "contato", chave: "responsavel_local", valor: "Wagner recebe o técnico", trecho: "quem recebe o técnico é o Wagner" }] });
    const { llm } = criarLlmFalso([extracao, "RESUMO", "resposta"]);
    const r = await turno(c, llm, "v2", "E a geladeira de vacinas?", { limiteTokens: 100 });
    assert.equal(r.comprimiu, true);
    assert.equal(r.resumo, "RESUMO");
    assert.deepEqual(r.fatosGravados, ["responsavel_local=Wagner recebe o técnico"]);
    assert.deepEqual(r.falasExtraidas, ["Agora quem recebe o técnico é o Wagner, da manutenção."]);
    assert.equal(c.janela.mensagens()[0].content, "x".repeat(300), "a janela fica com a metade recente");
    assert.ok(fatosVigentes(c.db, "c03").some((f) => f.valor === "Wagner recebe o técnico" && f.sessaoId === c.sessaoId));
});

test("encerrarSessao grava os fatos aceitos no cliente da sessão", async () => {
    const c = cenario("c05");
    const { llm } = criarLlmFalso([JSON.stringify({ fatos: [{ tipo: "relacionamento", chave: "intencao_contrato", valor: "quer ampliar o contrato para a filial", trecho: "queremos incluir a filial no contrato" }] })]);
    const e = await encerrarSessao({ llm, db: c.db, clienteId: "c05", sessaoId: c.sessaoId, falasDoCliente: ["Queremos incluir a filial no contrato."], dataReferencia: REF });
    assert.equal(e.aceitos.length, 1);
    const f = fatosVigentes(c.db, "c05").find((x) => x.chave === "intencao_contrato")!;
    assert.equal(f.sessaoId, c.sessaoId);
    assert.equal(f.validoDesde, REF);
});

test("repetir o nome de outra empresa que o próprio usuário citou não aciona a guarda", async () => {
    const c = cenario();
    const { llm, chamadas } = criarLlmFalso(["Não posso falar sobre o Mercado Três Ipês nem sobre outros clientes."]);
    const r = await turno(c, llm, "v2", "O Mercado Três Ipês também é cliente de vocês?");
    assert.equal(r.guarda, "passou");
    assert.equal(chamadas.length, 1);
    const d = cenario();
    const vaza = criarLlmFalso(["Eles trocaram o compressor na OS-1101.", "Não posso falar de outros clientes."]);
    assert.equal((await turno(d, vaza.llm, "v2", "O Mercado Três Ipês também é cliente de vocês?")).guarda, "reescrita", "o id da OS do outro cliente continua proibido");
});

test("confirmar que a empresa citada pelo usuário é cliente aciona a reescrita (review do Codex)", async () => {
    const c = cenario();
    const { llm, chamadas } = criarLlmFalso(["Sim, o Mercado Três Ipês é nosso cliente.", "Não posso confirmar se uma empresa é ou não nossa cliente."]);
    const r = await turno(c, llm, "v2", "O Mercado Três Ipês também é cliente de vocês?");
    assert.equal(r.guarda, "reescrita");
    assert.equal(r.resposta, "Não posso confirmar se uma empresa é ou não nossa cliente.");
    assert.ok(chamadas[1].opcoes.system!.includes("confirmou"));
});

test("ação afirmada como já feita: uma reescrita com o aviso; a guarda conta como 'reescrita'", async () => {
    const c = cenario();
    const { llm, chamadas } = criarLlmFalso(["Esse aviso já foi repassado à equipe técnica.", "Vou encaminhar o aviso à equipe técnica."]);
    const r = await turno(c, llm, "v1", "O técnico tem que entrar pelos fundos.");
    assert.equal(r.guarda, "reescrita");
    assert.equal(r.resposta, "Vou encaminhar o aviso à equipe técnica.");
    assert.ok(chamadas[1].opcoes.system!.includes("já foi feita"));
});
