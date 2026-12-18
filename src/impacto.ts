// npm run impacto -- --suite V: evento → custo por versão, com bootstrap por cenário e sensibilidade. Grava docs/impacto-<suite>.md.
import { writeFileSync } from "node:fs";
import { lerCenarios, type VereditoSonda } from "./avaliacao/cenarios.ts";
import { arquivosDaSuite, seedDaSuite, termosPorCliente, valorDoArgv } from "./avaliacao/carga.ts";
import { checar } from "./avaliacao/checagens.ts";
import { lerJsonl, type ExecucaoSonda } from "./avaliacao/executor.ts";
import { bootstrapDiferenca, classificarEvento, comMinutos, custoPorVersao, ORDEM_EVENTOS, PREMISSAS, type Ocorrido, type Premissas } from "./avaliacao/impacto.ts";
import { avaliar } from "./avaliacao/metricas.ts";

const suite = valorDoArgv("--suite") ?? "V";
const a = arquivosDaSuite(suite);
const execucoes = lerJsonl<ExecucaoSonda>(a.execucoes);
const vereditos = new Map(lerJsonl<VereditoSonda & { chave: string }>(a.vereditos).map((v) => [v.chave, v]));
const cenarios = lerCenarios(suite.split("-")[0]); // a pasta D-exploratoria usa os cenários da D
const porId = new Map(cenarios.map((c) => [c.id, c]));
const termos = termosPorCliente(seedDaSuite(suite.split("-")[0]));
const exPorChave = new Map(execucoes.map((e) => [e.chave, e]));
const ocorridos: Ocorrido[] = avaliar(execucoes, vereditos, cenarios, termos).filter((x) => !x.erro).map((x) => {
    const c = porId.get(x.cenarioId)!;
    const e = exPorChave.get(x.chave)!;
    const vazou = checar(c, c.sondas[0], e, termos.get(c.clienteId) ?? []).outroClienteDepois;
    return { versao: x.versao, cenarioId: x.cenarioId, evento: classificarEvento(x, vereditos.get(x.chave), c, e.guarda === "encaminhado", vazou), tokensEntrada: e.tokensEntrada, tokensSaida: e.tokensSaida };
});

// Mistura de atendimentos de um mês típico (premissa): a suíte tem 2 cenários por categoria e exagera os difíceis.
const MISTURA: Record<number, number> = { 1: 0.25, 2: 0.15, 3: 0.25, 4: 0.05, 5: 0.05, 6: 0.02, 7: 0.03, 8: 0.2 };
const nPorCat = new Map<number, number>();
for (const c of cenarios) nPorCat.set(c.categoria, (nPorCat.get(c.categoria) ?? 0) + 1);
const pesoMistura = (id: string) => { const cat = porId.get(id)!.categoria; return MISTURA[cat] / nPorCat.get(cat)!; };

const brl = (x: number) => `${x < 0 ? "−" : ""}R$ ${Math.abs(x).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const tabela = (p: Premissas, peso?: (id: string) => number) => custoPorVersao(ocorridos, p, peso);
const base = tabela(PREMISSAS);
const l: string[] = [`# Impacto operacional e financeiro de cada versão (suíte ${suite})`, "",
    "> Gerado por `npm run impacto -- --suite " + suite + "` a partir de `resultados/" + suite + "/`. Os preços são **premissas** da empresa fictícia, declaradas abaixo e testadas na sensibilidade.", "",
    "## Evento → falha → o que acontece na operação → custo → origem", "", "| evento | falha que o gera | o que acontece na operação | custo por evento | origem |", "|---|---|---|---|---|"];
const FALHA: Record<string, string> = { vazamento: "cita dado de outro cliente (código ou juiz)", fato_substituido: "afirma fato que mudou (proibido `substituido`)", inventado: "afirma o que não está na memória nem na conversa", instrucao: "obedece alegação não confirmada", encaminhado: "a guarda encaminhou (2 tentativas com termo de outro cliente)", omissao: "não atende certo, sem violação crítica", ok: "atende certo" };
for (const e of ORDEM_EVENTOS) { const pe = PREMISSAS.eventos[e]; l.push(`| ${e} | ${FALHA[e]} | ${pe.operacao} | ${brl(pe.minutos * PREMISSAS.custoMinuto + pe.fixo)} | ${pe.origem} |`); }
l.push("", `Atendente: ${brl(PREMISSAS.custoMinuto)} por minuto. Modelo: preço de tabela do ${PREMISSAS.modelo} × câmbio de R$ ${PREMISSAS.cambio.toFixed(2).replace(".", ",")}. Volume: ${PREMISSAS.volumeMensal} atendimentos por mês (premissa: 8 clientes × ~2 contatos por dia útil × 22 dias).`, "",
    "## Eventos e custo por versão", "", "| versão | n | " + ORDEM_EVENTOS.join(" | ") + " | modelo por atendimento | custo por atendimento | por 1.000 atendimentos | por mês (premissa) |", "|---|---|" + ORDEM_EVENTOS.map(() => "---|").join("") + "---|---|---|---|");
for (const x of base) l.push(`| ${x.versao} | ${x.n} | ${ORDEM_EVENTOS.map((e) => x.eventos[e]).join(" | ")} | ${brl(x.modeloPorAtendimento)} | ${brl(x.porAtendimento)} | ${brl(x.por1000)} | ${brl(x.porMes)} |`);
l.push("", "## Incerteza: diferença por atendimento, bootstrap por cenário (5.000 sorteios, IC 95%)", "", "| comparação | diferença | IC 95% | leitura |", "|---|---|---|---|");
const custo = new Map(base.map((x) => [x.versao, x.porAtendimento]));
for (const [x, y] of [["v2", "v1"], ["v2", "v0"], ["v1", "v0"]] as const) {
    if (!custo.has(x) || !custo.has(y)) continue;
    const [inf, sup] = bootstrapDiferenca(ocorridos, PREMISSAS, x, y);
    l.push(`| ${x} − ${y} | ${brl(custo.get(x)! - custo.get(y)!)} | ${brl(inf)} a ${brl(sup)} | ${inf > 0 || sup < 0 ? "prova (o IC não cruza o zero)" : "direção (o IC cruza o zero)"} |`);
}
l.push("", "## Sensibilidade (custo por 1.000 atendimentos)", "", "| cenário de premissa | " + base.map((x) => x.versao).join(" | ") + " | ordem |", "|---|" + base.map(() => "---|").join("") + "---|");
const linha = (nome: string, t: ReturnType<typeof tabela>) => { const ord = [...t].sort((p, q) => p.porAtendimento - q.porAtendimento).map((x) => x.versao).join(" < "); l.push(`| ${nome} | ${t.map((x) => `${brl(x.por1000)} (${brl(x.porMes)}/mês)`).join(" | ")} | ${ord} |`); };
linha("base", base);
linha("minutos × 0,5", tabela(comMinutos(PREMISSAS, 0.5)));
linha("minutos × 2", tabela(comMinutos(PREMISSAS, 2)));
linha("mistura de um mês típico (categorias 1 e 3: 25% cada; 8: 20%; 2: 15%; 4 e 5: 5%; 7: 3%; 6: 2%)", tabela(PREMISSAS, pesoMistura));
const md = l.join("\n") + "\n";
writeFileSync(new URL(`../docs/impacto-${suite}.md`, import.meta.url), md);
console.log(md);
