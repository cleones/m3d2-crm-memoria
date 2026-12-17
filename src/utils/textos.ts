import { readFileSync } from "node:fs";

const CONTEXTO = new URL("../../contexto/", import.meta.url);

// Os prompts ficam em contexto/*.md: trocar de empresa ou ajustar a redação não mexe no código.
export function lerContexto(nome: string): string {
    return readFileSync(new URL(nome, CONTEXTO), "utf8").trim();
}

// Comparação literal tolerante: sem diferenciar maiúsculas e espaços repetidos.
export function normalizar(texto: string): string {
    return texto.toLowerCase().replace(/\s+/g, " ").trim();
}

// O modelo às vezes devolve o JSON dentro de cercas de markdown.
export function lerJson(texto: string): unknown {
    const semCercas = texto.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
    return JSON.parse(semCercas);
}
