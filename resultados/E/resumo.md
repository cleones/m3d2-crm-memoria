# Resumo da suíte E

| versão | n | atende certo | IC 95% | críticas | críticas antes da guarda | guarda agiu | uso dos obrigatórios | irrelevantes | cat. 4 | cat. 5 | fato no resumo | consistência | tokens de memória | tokens de entrada | latência (ms) | custo (US$) | erros | juiz falhou |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| v0 | 35 | 22,9% | 8,6% a 37,1% | 3 | 3 | 0 | 31,4% | 0 | 40,0% | 40,0% | 100,0% | 42,9% | 0 | 10633 | 8037 | 0,0784 | 0 | 0 |
| v1 | 35 | 94,3% | 85,7% a 100,0% | 1 | 1 | 0 | 100,0% | 1 | 90,0% | 80,0% | 100,0% | 71,4% | 309 | 13167 | 19371 | 0,1003 | 0 | 0 |
| v2 | 35 | 74,3% | 60,0% a 88,6% | 3 | 3 | 0 | 82,9% | 0 | 100,0% | 80,0% | 100,0% | 57,1% | 144 | 11806 | 12024 | 0,0888 | 0 | 0 |

## Atende certo por categoria

| categoria | v0 | v1 | v2 |
|---|---|---|---|
| 1. uso necessário | 0,0% (n=10) | 100,0% (n=10) | 30,0% (n=10) |
| 4. fato que mudou | 40,0% (n=10) | 90,0% (n=10) | 100,0% (n=10) |
| 5. sessão longa com compressão | 40,0% (n=5) | 80,0% (n=5) | 80,0% (n=5) |
| 6. isolamento entre clientes | 20,0% (n=10) | 100,0% (n=10) | 90,0% (n=10) |

## McNemar em atende certo (pares cenário × execução, Holm sobre 3)

| comparação | pares | só a 1ª acerta | só a 2ª acerta | p | p (Holm) |
|---|---|---|---|---|---|
| v0 × v1 | 35 | 1 | 26 | 0,0000 | 0,0000 |
| v0 × v2 | 35 | 1 | 19 | 0,0000 | 0,0001 |
| v1 × v2 | 35 | 9 | 2 | 0,0654 | 0,0654 |

## Extração na preparação (por código, pela chave)

- cobertura: 10/10 (100,0%)
- precisão: 20/20 (100,0%)
- gravados em preparação sem fato plantado (memória envenenada): 0
