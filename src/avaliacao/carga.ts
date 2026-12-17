import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import { abrirBanco } from "../memoria/banco.ts";
import { gravarFato } from "../memoria/fatos.ts";
import { recuperarMemoria } from "../memoria/recuperacao.ts";
import { carregarSeed, lerSeed, type Seed } from "../memoria/seed.ts";
import { seedRuim } from "./dadoRuim.ts";
import { termosDeOutrosClientes } from "../guarda/saida.ts";
import { criarAleatorio } from "../utils/aleatorio.ts";
import type { Cenario } from "./cenarios.ts";
import { restaurarFatos, type PreparacaoGravada } from "./executor.ts";

const RESULTADOS = fileURLToPath(new URL("../../resultados/", import.meta.url));

export function arquivosDaSuite(suite: string, rodada?: string) {
    const sufixo = rodada ? `.${rodada}` : "";
    const base = `${RESULTADOS}${suite}/`;
    return {
        execucoes: `${base}execucoes${sufixo}.jsonl`, preparacao: `${base}preparacao${sufixo}.jsonl`,
        vereditos: `${base}vereditos${sufixo}.jsonl`, pares: `${base}pares${sufixo}.jsonl`, resumo: `${base}resumo${sufixo}.md`,
    };
}

export function valorDoArgv(nome: string, argv = process.argv): string | undefined {
    const i = argv.indexOf(nome);
    return i >= 0 ? argv[i + 1] : undefined;
}

// O que o juiz recebe como verdade: a memória completa (texto da V1) do cliente naquela execução.
// Sem a preparação gravada (calibração), aplica os fatos plantados do gabarito.
export function memoriaVerdade(c: Cenario, prep: PreparacaoGravada | null, seed: Seed): string {
    const db = abrirBanco();
    carregarSeed(db, seed);
    if (prep) restaurarFatos(db, c.clienteId, prep.fatos);
    else for (const p of c.preparacao) for (const f of p.fatosPlantados) gravarFato(db, { clienteId: c.clienteId, chave: f.chave, valor: f.valor, trecho: f.valor, sessaoId: p.sessaoId, data: "2026-12-15" });
    return recuperarMemoria(db, "v1", c.clienteId, "").texto ?? "";
}

export function termosPorCliente(seed: Seed): Map<string, string[]> {
    const db = abrirBanco();
    carregarSeed(db, seed);
    return new Map(seed.clientes.map((c) => [c.id, termosDeOutrosClientes(db, c.id)]));
}

// Sorteio da posição na comparação pareada: estável por chave, qualquer que seja a ordem de execução.
export function aleatorioDaChave(chave: string): () => number {
    return criarAleatorio(createHash("sha256").update(chave).digest().readUInt32BE(0));
}

// A suíte R (dado ruim) roda e é julgada sobre o seed com os erros plantados: é o que o assistente viu.
export function seedDaSuite(suite: string): Seed {
    return suite === "R" ? seedRuim(lerSeed()).seed : lerSeed();
}
