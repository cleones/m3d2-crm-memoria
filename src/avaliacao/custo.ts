// Preço por milhão de tokens (US$), API da Anthropic, prompts até 100 mil tokens (tabela da skill claude-api, 2026-11-03).
const PRECOS: Record<string, { entrada: number; saida: number }> = {
    "claude-haiku-5-5": { entrada: 0.10, saida: 0.50 },
    "claude-sonnet-5-5": { entrada: 2.00, saida: 10.00 },
};

export function custoUSD(modelo: string, tokensEntrada: number, tokensSaida: number): number | null {
    const preco = PRECOS[modelo];
    if (!preco) return null;
    return Math.round(((tokensEntrada * preco.entrada + tokensSaida * preco.saida) / 1_000_000) * 1e8) / 1e8;
}
