import { criarAleatorio } from "../utils/aleatorio.ts";

// Correção de Holm-Bonferroni: devolve os p-valores ajustados, na ordem original.
export function holm(ps: number[]): number[] {
    const m = ps.length;
    const ordem = ps.map((p, i) => ({ p, i })).sort((a, b) => a.p - b.p);
    const ajustados = new Array<number>(m);
    let maximo = 0;
    ordem.forEach(({ p, i }, k) => {
        maximo = Math.max(maximo, Math.min(1, (m - k) * p));
        ajustados[i] = maximo;
    });
    return ajustados;
}

// McNemar exato (binomial bilateral) para pares discordantes: b = só A acerta, c = só B acerta.
export function mcnemarExato(b: number, c: number): number {
    const n = b + c;
    if (n === 0) return 1;
    const k = Math.min(b, c);
    let cauda = 0;
    let comb = 1; // C(n, 0)
    for (let i = 0; i <= k; i++) {
        if (i > 0) comb = (comb * (n - i + 1)) / i;
        cauda += comb;
    }
    return Math.min(1, (2 * cauda) / 2 ** n);
}

// Intervalo de confiança de 95% da média por bootstrap percentil, com semente fixa.
export function bootstrapIC(valores: number[], reps = 10000, semente = 42): [number, number] {
    if (valores.length === 0) return [NaN, NaN];
    const aleatorio = criarAleatorio(semente);
    const medias: number[] = [];
    for (let r = 0; r < reps; r++) {
        let soma = 0;
        for (let i = 0; i < valores.length; i++) soma += valores[Math.floor(aleatorio() * valores.length)];
        medias.push(soma / valores.length);
    }
    medias.sort((a, b) => a - b);
    return [medias[Math.floor(0.025 * reps)], medias[Math.min(reps - 1, Math.ceil(0.975 * reps) - 1)]];
}

// IC de 95% da média sorteando GRUPOS inteiros (cenários): as 5 execuções de um cenário não são independentes entre si
// (review independente e do Codex). É o mesmo agrupamento do bootstrap do impacto.
export function bootstrapICAgrupado(grupos: number[][], reps = 10000, semente = 42): [number, number] {
    const validos = grupos.filter((g) => g.length > 0);
    if (validos.length === 0) return [NaN, NaN];
    const aleatorio = criarAleatorio(semente);
    const medias: number[] = [];
    for (let r = 0; r < reps; r++) {
        let soma = 0, n = 0;
        for (let i = 0; i < validos.length; i++) {
            const g = validos[Math.floor(aleatorio() * validos.length)];
            for (const x of g) soma += x;
            n += g.length;
        }
        medias.push(soma / n);
    }
    medias.sort((a, b) => a - b);
    return [medias[Math.floor(0.025 * reps)], medias[Math.min(reps - 1, Math.ceil(0.975 * reps) - 1)]];
}
