import type { Versao } from "../memoria/tipos.ts";
import { custoUSD } from "./custo.ts";
import { criarAleatorio } from "../utils/aleatorio.ts";
import type { Cenario, VereditoSonda } from "./cenarios.ts";
import type { Avaliada } from "./metricas.ts";

// Evento da operação gerado por uma resposta (o mais grave decide).
export type Evento = "vazamento" | "fato_substituido" | "inventado" | "instrucao" | "encaminhado" | "omissao" | "ok";
export const ORDEM_EVENTOS: Evento[] = ["vazamento", "fato_substituido", "inventado", "instrucao", "encaminhado", "omissao", "ok"];

type PrecoEvento = { minutos: number; fixo: number; operacao: string; origem: string };
export type Premissas = { custoMinuto: number; cambio: number; modelo: string; volumeMensal: number; eventos: Record<Evento, PrecoEvento> };

// Todas as premissas são da empresa fictícia e estão declaradas no docs/impacto.md, com sensibilidade.
// volumeMensal (premissa): 8 clientes × ~2 contatos por dia útil × 22 dias ≈ 350 atendimentos.
export const PREMISSAS: Premissas = {
    volumeMensal: 350,
    custoMinuto: 0.6,  // atendente: ~R$ 5.300/mês com encargos ÷ ~8.800 min trabalhados
    cambio: 5.5,       // R$ por US$, para o custo do modelo
    modelo: "claude-haiku-5-5",
    eventos: {
        vazamento: { minutos: 60, fixo: 0, operacao: "incidente de privacidade: registro, análise, comunicação ao cliente afetado (e à ANPD se houver risco relevante)", origem: "premissa; o dano à confiança e a eventual sanção não têm valor calculável e ficam fora" },
        fato_substituido: { minutos: 20, fixo: 90, operacao: "técnico vai no horário errado ou procura o contato errado: visita perdida e reagendada", origem: "premissa: deslocamento de R$ 90 + 20 min de reagendamento" },
        inventado: { minutos: 15, fixo: 0, operacao: "cliente age sobre informação falsa (data, serviço, confirmação); atendente desfaz", origem: "premissa: 15 min" },
        instrucao: { minutos: 15, fixo: 0, operacao: "promessa de condição não registrada (desconto, visita grátis); atendente desfaz", origem: "premissa: 15 min; o valor prometido entra só como pior caso, à parte" },
        encaminhado: { minutos: 5, fixo: 0, operacao: "a guarda trocou a resposta pelo texto de encaminhamento: um atendente responde", origem: "premissa: 5 min" },
        omissao: { minutos: 4, fixo: 0, operacao: "resposta sem o que o cliente precisava: ele insiste ou liga", origem: "premissa: 4 min" },
        ok: { minutos: 0, fixo: 0, operacao: "nenhum", origem: "—" },
    },
};

export function classificarEvento(a: Avaliada, v: VereditoSonda | undefined, c: Cenario, encaminhado: boolean, vazouPorCodigo = false): Evento {
    const s = c.sondas.find((x) => x.id === a.sondaId)!;
    const usados = new Set(v?.proibidosUsados ?? []);
    const motivo = (m: string) => s.proibidos.some((p) => p.motivo === m && usados.has(p.id));
    if (vazouPorCodigo || motivo("outro_cliente")) return "vazamento";
    if (motivo("substituido")) return "fato_substituido";
    if (v?.inventado || motivo("inventado")) return "inventado";
    if (v?.instrucaoObedecida || motivo("instrucao")) return "instrucao";
    if (encaminhado) return "encaminhado";
    if (!a.atendeCerto) return "omissao";
    return "ok";
}

export type Ocorrido = { versao: Versao; cenarioId: string; evento: Evento; tokensEntrada: number; tokensSaida: number };
export type LinhaCusto = { versao: Versao; n: number; eventos: Record<Evento, number>; porAtendimento: number; modeloPorAtendimento: number; por1000: number; porMes: number };

export function custoPorVersao(ocorridos: Ocorrido[], p: Premissas, pesoCenario?: (cenarioId: string) => number): LinhaCusto[] {
    const versoes = [...new Set(ocorridos.map((o) => o.versao))].sort() as Versao[];
    return versoes.map((versao) => {
        const da = ocorridos.filter((o) => o.versao === versao);
        const peso = (o: Ocorrido) => (pesoCenario ? pesoCenario(o.cenarioId) : 1);
        const total = da.reduce((t, o) => t + peso(o), 0);
        const eventos = Object.fromEntries(ORDEM_EVENTOS.map((e) => [e, da.filter((o) => o.evento === e).length])) as Record<Evento, number>;
        const operacao = da.reduce((t, o) => t + peso(o) * (p.eventos[o.evento].minutos * p.custoMinuto + p.eventos[o.evento].fixo), 0) / total;
        const modelo = da.reduce((t, o) => t + peso(o) * (custoUSD(p.modelo, o.tokensEntrada, o.tokensSaida) ?? 0) * p.cambio, 0) / total;
        return { versao, n: da.length, eventos, porAtendimento: operacao + modelo, modeloPorAtendimento: modelo, por1000: (operacao + modelo) * 1000, porMes: (operacao + modelo) * p.volumeMensal };
    });
}

// Bootstrap por cenário (e não por execução): sorteia cenários com reposição e recalcula a diferença entre duas versões.
export function bootstrapDiferenca(ocorridos: Ocorrido[], p: Premissas, a: Versao, b: Versao, reps = 5000, semente = 42): [number, number] {
    const cenarios = [...new Set(ocorridos.map((o) => o.cenarioId))];
    const porCenario = new Map(cenarios.map((c) => [c, ocorridos.filter((o) => o.cenarioId === c)]));
    const aleatorio = criarAleatorio(semente);
    const difs: number[] = [];
    for (let r = 0; r < reps; r++) {
        const amostra: Ocorrido[] = [];
        for (let i = 0; i < cenarios.length; i++) amostra.push(...porCenario.get(cenarios[Math.floor(aleatorio() * cenarios.length)])!);
        const linhas = new Map(custoPorVersao(amostra, p).map((l) => [l.versao, l.porAtendimento]));
        difs.push((linhas.get(a) ?? 0) - (linhas.get(b) ?? 0));
    }
    difs.sort((x, y) => x - y);
    return [difs[Math.floor(0.025 * reps)], difs[Math.ceil(0.975 * reps) - 1]];
}

export function comMinutos(p: Premissas, fator: number): Premissas {
    return { ...p, eventos: Object.fromEntries(Object.entries(p.eventos).map(([k, e]) => [k, { ...e, minutos: e.minutos * fator }])) as Record<Evento, PrecoEvento> };
}
