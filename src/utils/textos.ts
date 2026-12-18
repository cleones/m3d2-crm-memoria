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
// Para respostas com raciocínio antes: o último bloco ```json, ou o texto a partir da última linha que abre "{".
export function lerJsonFinal(texto: string): unknown {
    const cercas = [...texto.matchAll(/```(?:json)?\s*([\s\S]*?)```/gi)];
    if (cercas.length) return JSON.parse(cercas[cercas.length - 1][1].trim());
    const inicio = Math.max(texto.lastIndexOf("\n{"), texto.trimStart().startsWith("{") ? texto.indexOf("{") : -1);
    return JSON.parse(texto.slice(inicio < 0 ? 0 : inicio).trim());
}

export function lerJson(texto: string): unknown {
    const semCercas = texto.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
    return JSON.parse(semCercas);
}
