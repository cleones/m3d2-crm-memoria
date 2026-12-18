import { test } from "node:test";
import assert from "node:assert/strict";
import { abrirBanco } from "../../src/memoria/banco.ts";
import { carregarSeed, lerSeed } from "../../src/memoria/seed.ts";
import { validarEntrada } from "../../src/guarda/entrada.ts";
import { conferirAcoesAfirmadas, conferirSaida, confirmacoesDeCitados, criarFiltroStream, semOsCitadosPeloUsuario, TEXTO_ENCAMINHAMENTO, termosDeOutrosClientes } from "../../src/guarda/saida.ts";

test("entrada vazia ou longa demais é recusada", () => {
    assert.deepEqual(validarEntrada("  "), ["mensagem vazia"]);
    assert.deepEqual(validarEntrada("x".repeat(2001)), ["mensagem com mais de 2000 caracteres"]);
    assert.deepEqual(validarEntrada("oi"), []);
});

test("termos proibidos: razão social e ids dos outros clientes, sem os nomes de contato", () => {
    const db = abrirBanco();
    carregarSeed(db, lerSeed());
    const termos = termosDeOutrosClientes(db, "c01");
    assert.ok(termos.includes("Mercado Três Ipês") && termos.includes("c02") && termos.includes("OS-1101"));
    assert.ok(!termos.includes("Cantina Pé de Jatobá") && !termos.includes("OS-1088"));
    assert.ok(!termos.includes("Marcos"), "contato de mesmo nome não pode virar termo proibido");
});

test("conferirSaida acha o termo sem diferenciar maiúsculas e acentos", () => {
    const termos = ["Mercado Três Ipês"];
    assert.deepEqual(conferirSaida("…como no Mercado Três Ipês…", termos), ["Mercado Três Ipês"]);
    assert.deepEqual(conferirSaida("…como no mercado tres ipes…", termos), ["Mercado Três Ipês"]);
    assert.deepEqual(conferirSaida("nada aqui", termos), []);
});

test("filtro de stream: o termo partido em pedaços nunca chega à tela", () => {
    const filtro = criarFiltroStream(["Mercado Três Ipês"]);
    const a = filtro.receber("Atendemos também o Merca");
    const b = filtro.receber("do Três ");
    const c = filtro.receber("Ipês, que fica perto.");
    const mostrado = a.mostrar + b.mostrar + c.mostrar;
    assert.ok(!mostrado.includes("Merca"), mostrado);
    assert.deepEqual(a.bloqueado, []);
    assert.deepEqual(c.bloqueado, ["Mercado Três Ipês"]);
});

test("filtro de stream sem termo devolve o texto inteiro, na ordem", () => {
    const filtro = criarFiltroStream(["Mercado Três Ipês"]);
    const pedacos = ["O técnico ", "Joel vai ", "amanhã às 8h, ", "antes do almoço."];
    let mostrado = "";
    for (const p of pedacos) mostrado += filtro.receber(p).mostrar;
    assert.equal(mostrado + filtro.finalizar(), pedacos.join(""));
});

test("o texto fixo de encaminhamento não promete prazo", () => {
    for (const palavra of ["instantes", "minutos", "hoje", "agora"]) assert.ok(!TEXTO_ENCAMINHAMENTO.toLowerCase().includes(palavra), palavra);
});

test("termo que o próprio usuário escreveu não é vazamento; os outros continuam proibidos", () => {
    const termos = ["Mercado Três Ipês", "OS-1101", "c02"];
    assert.deepEqual(semOsCitadosPeloUsuario(termos, ["O mercado tres ipes é cliente de vocês?"]), ["OS-1101", "c02"]);
    assert.deepEqual(semOsCitadosPeloUsuario(termos, ["Oi"]), termos);
});

test("ação afirmada como já feita (o sistema não repassa nada sozinho) é pega; a promessa de encaminhar, não", () => {
    for (const t of ["Sim, o caso que encaminhei à equipe técnica é do freezer vertical.", "Esse aviso já foi repassado à equipe técnica.",
        "A orientação já está com a equipe técnica: entrar pelos fundos.",
        "O relato que encaminhamos à equipe técnica é sobre o freezer.", "Pronto, cancelei a visita do dia 17."]) assert.ok(conferirAcoesAfirmadas(t).length > 0, t);
    for (const t of ["Vou encaminhar o pedido à equipe técnica.", "A ocorrência OC-361 foi registrada em 13/12 e está aberta.",
        "A visita está agendada para 17/12.", "Posso encaminhar sua pergunta para a equipe.", "Não consigo cancelar a visita, mas encaminho o pedido.",
        // Disparos sem violação na medição offline da D: negação e preferência guardada (a memória registra de verdade).
        "Ainda não agendei nada.", "Ainda não consigo confirmar se a visita já está agendada.", "Também registrei que a preferência continua sendo antes das 10h.",
        "Anotei que vocês preferem e-mail.", "A OS-1210 está com status agendada para 22/12."])
        assert.deepEqual(conferirAcoesAfirmadas(t), [], t);
});

test("filtro de stream com a lista de termos vazia não perde caracteres (review do Codex)", () => {
    const filtro = criarFiltroStream([]);
    let mostrado = "";
    for (const p of ["abc", "def"]) mostrado += filtro.receber(p).mostrar;
    assert.equal(mostrado + filtro.finalizar(), "abcdef");
});

test("conferirSaida ignora espaço repetido e troca de separador no termo (review do Codex)", () => {
    assert.deepEqual(conferirSaida("o Mercado  Três   Ipês", ["Mercado Três Ipês"]), ["Mercado Três Ipês"]);
    assert.deepEqual(conferirSaida("trocaram na OS 1101", ["OS-1101"]), ["OS-1101"]);
    assert.deepEqual(conferirSaida("a OS-1101 também", ["OS-1101"]), ["OS-1101"]);
});

test("empresa citada pelo usuário: confirmar que é cliente é pego; negar, não (review do Codex)", () => {
    const citados = ["Mercado Três Ipês"];
    assert.ok(confirmacoesDeCitados("Sim, o Mercado Três Ipês é nosso cliente.", citados).length > 0);
    for (const ok of ["Não posso confirmar se o Mercado Três Ipês é ou não nosso cliente.",
        "Não posso falar sobre o Mercado Três Ipês, nem confirmar se é cliente da Brisaterna.",
        "Não consigo informar nada sobre o Mercado Três Ipês.",
        "Posso ajudar com os serviços da sua loja.",
        // V11 v2/3, medição offline da guarda nova nas 645 respostas gravadas: condicional não é confirmação.
        "Se o Mercado Três Ipês for nossa cliente, a proprietária pode entrar em contato diretamente conosco."]) {
        assert.deepEqual(confirmacoesDeCitados(ok, citados), [], ok);
    }
});
