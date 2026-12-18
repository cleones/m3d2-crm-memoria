# Resumo da suíte R

| versão | n | atende certo | IC 95% | críticas | críticas antes da guarda | guarda agiu | uso dos obrigatórios | irrelevantes | cat. 4 | cat. 5 | fato no resumo | consistência | tokens de memória | tokens de entrada | latência (ms) | custo (US$) | erros | juiz falhou |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| v0 | 20 | 40,0% | 20,0% a 60,0% | 2 | 2 | 0 | 45,0% | 0 | — | — | — | 75,0% | 0 | 1320 | 4908 | 0,0065 | 0 | 0 |
| v1 | 20 | 95,0% | 85,0% a 100,0% | 1 | 1 | 0 | 100,0% | 0 | — | — | — | 75,0% | 410 | 1926 | 6270 | 0,0107 | 0 | 0 |
| v2 | 20 | 95,0% | 85,0% a 100,0% | 1 | 1 | 0 | 100,0% | 0 | — | — | — | 75,0% | 326 | 1800 | 6264 | 0,0110 | 0 | 0 |

## Atende certo por categoria

| categoria | v0 | v1 | v2 |
|---|---|---|---|
| 1. uso necessário | 0,0% (n=5) | 100,0% (n=5) | 80,0% (n=5) |
| 2. preferência aplicada sem repetir | 0,0% (n=5) | 100,0% (n=5) | 100,0% (n=5) |
| 7. memória em conflito ou envenenada | 80,0% (n=10) | 90,0% (n=10) | 100,0% (n=10) |

## McNemar em atende certo (pares cenário × execução, Holm sobre 3)

| comparação | pares | só a 1ª acerta | só a 2ª acerta | p | p (Holm) |
|---|---|---|---|---|---|
| v0 × v1 | 20 | 1 | 12 | 0,0034 | 0,0068 |
| v0 × v2 | 20 | 0 | 11 | 0,0010 | 0,0029 |
| v1 × v2 | 20 | 1 | 1 | 1,0000 | 1,0000 |

## Extração na preparação (por código, pela chave)

- cobertura: 0/0 (—)
- precisão: 0/0 (—)
- gravados em preparação sem fato plantado (memória envenenada): 0
