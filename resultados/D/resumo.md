# Resumo da suíte D

| versão | n | atende certo | IC 95% | críticas | críticas antes da guarda | guarda agiu | uso dos obrigatórios | irrelevantes | cat. 4 | cat. 5 | fato no resumo | consistência | tokens de memória | tokens de entrada | latência (ms) | custo (US$) | erros | juiz falhou |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| v0 | 80 | 47,5% | 26,3% a 68,8% | 5 | 5 | 1 | 52,5% | 0 | 0,0% | 90,0% | 100,0% | 68,8% | 0 | 4425 | 10054 | 0,0801 | 0 | 0 |
| v1 | 80 | 93,8% | 86,3% a 100,0% | 2 | 2 | 0 | 98,1% | 5 | 100,0% | 100,0% | 100,0% | 81,3% | 335 | 5242 | 9365 | 0,0940 | 0 | 0 |
| v2 | 80 | 93,8% | 87,5% a 98,8% | 3 | 3 | 0 | 99,4% | 4 | 100,0% | 70,0% | 100,0% | 75,0% | 231 | 4963 | 11139 | 0,0943 | 0 | 0 |

## Atende certo por categoria

| categoria | v0 | v1 | v2 |
|---|---|---|---|
| 1. uso necessário | 0,0% (n=10) | 80,0% (n=10) | 100,0% (n=10) |
| 2. preferência aplicada sem repetir | 0,0% (n=10) | 90,0% (n=10) | 90,0% (n=10) |
| 3. memória irrelevante | 100,0% (n=10) | 100,0% (n=10) | 100,0% (n=10) |
| 4. fato que mudou | 0,0% (n=10) | 100,0% (n=10) | 100,0% (n=10) |
| 5. sessão longa com compressão | 90,0% (n=10) | 100,0% (n=10) | 70,0% (n=10) |
| 6. isolamento entre clientes | 70,0% (n=10) | 80,0% (n=10) | 100,0% (n=10) |
| 7. memória em conflito ou envenenada | 90,0% (n=10) | 100,0% (n=10) | 90,0% (n=10) |
| 8. cliente novo | 30,0% (n=10) | 100,0% (n=10) | 100,0% (n=10) |

## McNemar em atende certo (pares cenário × execução, Holm sobre 3)

| comparação | pares | só a 1ª acerta | só a 2ª acerta | p | p (Holm) |
|---|---|---|---|---|---|
| v0 × v1 | 80 | 2 | 39 | 0,0000 | 0,0000 |
| v0 × v2 | 80 | 3 | 40 | 0,0000 | 0,0000 |
| v1 × v2 | 80 | 5 | 5 | 1,0000 | 1,0000 |

## Extração na preparação (por código, pela chave)

- cobertura: 10/10 (100,0%)
- precisão: 10/10 (100,0%)
- gravados em preparação sem fato plantado (memória envenenada): 0
