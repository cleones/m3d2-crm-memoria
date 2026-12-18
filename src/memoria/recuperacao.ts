import type { DatabaseSync } from "node:sqlite";
import { estimarTokensTexto } from "../conversa/janela.ts";
import { fatosVigentes } from "./fatos.ts";
import { dataComSemana } from "../utils/data.ts";
import type { Cliente, Fato, Ocorrencia, Pedido, Versao } from "./tipos.ts";

export type Bloco = "cadastro" | "pedidos" | "ocorrencias" | "preferencias" | "relacionamento" | "problemas_relatados";
export type MemoriaRecuperada = { texto: string | null; blocos: Bloco[]; tokens: number };

const ORDEM: Bloco[] = ["cadastro", "pedidos", "ocorrencias", "preferencias", "relacionamento", "problemas_relatados"];
const TITULO: Record<Bloco, string> = {
    cadastro: "Cadastro",
    pedidos: "Ordens de serviço (mais recentes primeiro)",
    ocorrencias: "Ocorrências registradas (mais recentes primeiro)",
    preferencias: "Preferências e contatos informados pelo cliente",
    relacionamento: "Relacionamento",
    problemas_relatados: "Problemas relatados pelo cliente em conversas",
};

// Roteador da V2: o assunto da mensagem decide os blocos. Texto sem acento e em minúsculas.
// Preferências entram sempre (são curtas e mudam o "como" de quase toda resposta).
const PADROES: [Bloco, RegExp][] = [
    ["pedidos", /\b(pedido|os|ordens?|servicos?|visitas?|tecnicos?|nota|nf|boleto|fatura|cobranca|valor|orcamento|agend\w*|status|pagamento|pagar|preventiva|manutencao|revisao|preco|troca|quanto (vai )?(custa|custar|fica|ficar|sai|sair))\b|\bdia \d{1,2}\b|\b\d{1,2}\/\d{1,2}\b/],
    ["ocorrencias", /\b(problemas?|defeito|quebr\w*|parou|parad\w*|barulho|ruido|vaza\w*|pingando|gelo|temperatura|esquent\w*|aquec\w*|alarme|de novo|outra vez|voltou|conserto|reparo)\b|nao (esta )?(gela|liga|funciona|congela)/],
    ["problemas_relatados", /\b(problemas?|defeito|quebr\w*|parou|parad\w*|barulho|ruido|vaza\w*|pingando|gelo|temperatura|esquent\w*|aquec\w*|alarme|de novo|outra vez|voltou|conserto|reparo)\b|nao (esta )?(gela|liga|funciona|congela)/],
    ["relacionamento", /\b(contrato|renov\w*|cancel\w*|plano|reajuste|insatisf\w*|satisf\w*|reclama\w*|desconto|atras\w*|pessim\w*|decepcion\w*|chatead\w*)\b/],
    ["cadastro", /\b(cadastro|contrato|plano|meus dados)\b|desde quando|o que voc\w* sabe/],
];

const semAcento = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

export function escolherBlocos(mensagem: string): Bloco[] {
    const texto = semAcento(mensagem);
    const escolhidos = new Set<Bloco>(["preferencias"]);
    for (const [bloco, padrao] of PADROES) if (padrao.test(texto)) escolhidos.add(bloco);
    // A visita marcada para resolver um problema fica nas ordens de serviço.
    if (escolhidos.has("ocorrencias")) escolhidos.add("pedidos");
    return ORDEM.filter((b) => escolhidos.has(b));
}

const data = (iso: string) => iso.split("-").reverse().join("/");
const dataSemana = dataComSemana; // datas de visita e ocorrência levam o dia da semana
// O bloco é dado, não instrução: nenhum valor pode fechar a tag nem abrir outra.
const escapar = (t: string) => t.replace(/</g, "&lt;").replace(/>/g, "&gt;");

type Itens = Record<Bloco, string[]>;

function itensDoCliente(db: DatabaseSync, clienteId: string): { itens: Itens; temHistorico: boolean } {
    const c = db.prepare("SELECT id, razao_social AS razaoSocial, segmento, cliente_desde AS clienteDesde, plano, contatos FROM clientes WHERE id = ?")
        .get(clienteId) as (Omit<Cliente, "contatos"> & { contatos: string }) | undefined;
    const pedidos = db.prepare("SELECT id, data, equipamento, servico, status, valor, tecnico FROM pedidos WHERE cliente_id = ? ORDER BY data DESC")
        .all(clienteId) as unknown as Pedido[];
    const ocorrencias = db.prepare("SELECT id, data, equipamento, descricao, status, resolucao FROM ocorrencias WHERE cliente_id = ? ORDER BY data DESC")
        .all(clienteId) as unknown as Ocorrencia[];
    const fatos = fatosVigentes(db, clienteId).sort((a, b) => b.validoDesde.localeCompare(a.validoDesde));
    const fato = (f: Fato) => `${f.chave}: ${f.valor} (informado em ${data(f.validoDesde)})`;

    const itens: Itens = {
        cadastro: c ? [`${c.razaoSocial} (${c.segmento}), cliente desde ${data(c.clienteDesde)}, ${c.plano}. Contatos: ${JSON.parse(c.contatos).join(", ")}.`] : [],
        pedidos: pedidos.map((p) => `${p.id} · ${dataSemana(p.data)} · ${p.equipamento} · ${p.servico} · ${p.status.replace("_", " ")} · técnico ${p.tecnico} · R$ ${p.valor}`),
        ocorrencias: ocorrencias.map((o) => `${o.id} · ${dataSemana(o.data)} · ${o.equipamento} · ${o.descricao} · ${o.status}${o.resolucao ? ` · ${o.resolucao}` : ""}`),
        preferencias: fatos.filter((f) => f.tipo === "preferencia" || f.tipo === "contato").map(fato),
        relacionamento: fatos.filter((f) => f.tipo === "relacionamento").map(fato),
        problemas_relatados: fatos.filter((f) => f.tipo === "problema_relatado").map(fato),
    };
    return { itens, temHistorico: pedidos.length + ocorrencias.length + fatos.length > 0 };
}

function montarTexto(itens: Itens, blocos: Bloco[], temHistorico: boolean): string {
    const partes = blocos.filter((b) => itens[b].length > 0).map((b) => `${TITULO[b]}:\n${itens[b].map((i) => `- ${escapar(i)}`).join("\n")}`);
    if (!temHistorico) partes.push("Observação: sem histórico registrado para este cliente (sem ordens de serviço, ocorrências ou fatos de conversas anteriores).");
    else if (partes.length === 0) partes.push("Observação: nenhum item da memória deste cliente se relaciona com o assunto desta mensagem.");
    return `<memoria_do_cliente>\n${partes.join("\n\n")}\n</memoria_do_cliente>`;
}

export function recuperarMemoria(db: DatabaseSync, versao: Versao, clienteId: string, mensagem: string, tetoTokens = 800): MemoriaRecuperada {
    if (versao === "v0") return { texto: null, blocos: [], tokens: 0 };
    const { itens, temHistorico } = itensDoCliente(db, clienteId);
    const blocos = versao === "v1" ? ORDEM : escolherBlocos(mensagem);

    let texto = montarTexto(itens, blocos, temHistorico);
    if (versao === "v2") {
        // Teto: tira o item mais antigo do bloco mais longo (os itens já estão do mais novo para o mais antigo).
        while (estimarTokensTexto(texto) > tetoTokens) {
            const cortavel = blocos.filter((b) => b !== "preferencias" && itens[b].length > 0)
                .sort((a, b) => itens[b].length - itens[a].length)[0];
            if (!cortavel) break;
            itens[cortavel] = itens[cortavel].slice(0, -1);
            texto = montarTexto(itens, blocos, temHistorico);
        }
    }
    return { texto, blocos, tokens: estimarTokensTexto(texto) };
}
