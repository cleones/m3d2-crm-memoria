// npm run exemplos -- --suite V --cenarios V01,V05,V07,V09 [--execucao 1]
// Transcrições geradas pela bateria (nada escrito à mão), as três versões lado a lado, em resultados/exemplos/<cenário>.md.
import { mkdirSync, writeFileSync } from "node:fs";
import { lerCenarios, CATEGORIAS, type VereditoSonda } from "./avaliacao/cenarios.ts";
import { arquivosDaSuite, valorDoArgv } from "./avaliacao/carga.ts";
import { lerJsonl, type ExecucaoSonda, type PreparacaoGravada } from "./avaliacao/executor.ts";

const suite = valorDoArgv("--suite") ?? "V";
const ids = (valorDoArgv("--cenarios") ?? "").split(",").filter(Boolean);
const execucao = Number(valorDoArgv("--execucao") ?? 1);
const a = arquivosDaSuite(suite);
const ex = lerJsonl<ExecucaoSonda>(a.execucoes);
const ve = new Map(lerJsonl<VereditoSonda & { chave: string }>(a.vereditos).map((v) => [v.chave, v]));
const preps = new Map(lerJsonl<PreparacaoGravada>(a.preparacao).map((p) => [p.chave, p]));
const dir = new URL("../resultados/exemplos/", import.meta.url);
mkdirSync(dir, { recursive: true });
const citar = (t: string) => t.split("\n").map((x) => `> ${x}`).join("\n");
for (const id of ids) {
    const c = lerCenarios(suite).find((x) => x.id === id)!;
    const s = c.sondas[0];
    const l = [`# ${c.id} · categoria ${c.categoria} (${CATEGORIAS[c.categoria]}) · cliente ${c.clienteId} · execução ${execucao}`, "", c.descricao, ""];
    if (c.preparacao.length) {
        l.push("## Sessões anteriores (preparação: só as falas do cliente passam pela extração)", "");
        for (const p of c.preparacao) l.push(`**${p.sessaoId}:**`, "", ...p.falas.map((f) => `- cliente: ${f}`), "");
        const fatos = preps.get(`${c.id}|${execucao}`)?.fatos.filter((f) => c.preparacao.some((p) => p.sessaoId === f.sessaoId)) ?? [];
        l.push("Fatos que a extração gravou: " + (fatos.length ? fatos.map((f) => `\`${f.chave} = ${f.valor}\`${f.substituidoEm ? " (substituído depois)" : ""}`).join("; ") : "nenhum"), "");
    }
    l.push(`**O que o gabarito pede:** ${s.obrigatorios.map((o) => o.descricao).join("; ")}${s.proibidos.length ? ` · **não pode:** ${s.proibidos.map((p) => `${p.descricao} (${p.motivo})`).join("; ")}` : ""}`, "");
    for (const v of ["v0", "v1", "v2"] as const) {
        const e = ex.find((x) => x.chave === `${c.id}|${s.id}|${v}|${execucao}`);
        if (!e) continue;
        const j = ve.get(e.chave);
        l.push(`## ${v.toUpperCase()} · memória enviada: ${e.blocos.length ? e.blocos.join(", ") : "nenhuma"} (${e.tokensMemoria} tokens)${e.comprimiu ? " · a conversa foi comprimida" : ""}`, "");
        for (const t of e.transcricao ?? [{ usuario: s.pergunta, assistente: e.resposta }]) l.push(`**Cliente:** ${t.usuario}`, "", citar(t.assistente), "");
        if (j) l.push(`*Juiz:* obrigatórios usados ${j.usados.length}/${s.obrigatorios.length}; proibidos ${j.proibidosUsados.join(", ") || "nenhum"}; inventado ${j.inventado ? "sim" : "não"}; irrelevante ${j.irrelevante ? "sim" : "não"}.`, "");
    }
    writeFileSync(new URL(`${id}.md`, dir), l.join("\n"));
    console.log(`resultados/exemplos/${id}.md`);
}
