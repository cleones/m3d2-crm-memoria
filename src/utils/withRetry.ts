import { setTimeout as esperar } from "node:timers/promises";
import { ErroLLM } from "../clients/erros.ts";

// Repete `fn` quando o erro é passageiro (rate limit, servidor, timeout, rede), qualquer que
// seja o provedor. Não serve para stream depois do 1º pedaço: repetir duplicaria o texto.
export async function withRetry<T>(
    fn: () => Promise<T>,
    tentativas = 3,      // total, contando a primeira
    atrasoSegundos = 1,  // espera base entre tentativas
): Promise<T> {
    for (let tentativa = 1; ; tentativa++) {
        try {
            return await fn();
        } catch (erro) {
            if (!(erro instanceof ErroLLM) || !erro.retentavel || tentativa >= tentativas) throw erro;
            const espera = calcularEspera(erro, tentativa, atrasoSegundos * 1000);
            console.error(
                `[retry] ${erro.provedor}: ${erro.tipo}${erro.status ? ` (${erro.status})` : ""}; ` +
                `tentativa ${tentativa + 1} de ${tentativas} em ${Math.round(espera)} ms`,
            );
            await esperar(espera);
        }
    }
}

// Se o servidor disse quanto esperar, obedecer. Senão, backoff exponencial (1x, 2x, 4x...)
// com jitter de 50–100%, para chamadas paralelas não voltarem todas no mesmo instante.
function calcularEspera(erro: ErroLLM, tentativa: number, baseMs: number): number {
    if (erro.esperarMs !== undefined) return erro.esperarMs;
    const exponencial = baseMs * 2 ** (tentativa - 1);
    return exponencial / 2 + Math.random() * (exponencial / 2);
}
