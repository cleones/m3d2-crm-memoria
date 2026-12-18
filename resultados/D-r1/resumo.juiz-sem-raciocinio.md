# Resumo da suíte D

| versão | n | atende certo | IC 95% | críticas | críticas antes da guarda | guarda agiu | uso dos obrigatórios | irrelevantes | cat. 4 | cat. 5 | fato no resumo | consistência | tokens de memória | tokens de entrada | latência (ms) | custo (US$) | erros | juiz falhou |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| v0 | 80 | 40,0% | 28,7% a 51,2% | 17 | 17 | 0 | 54,4% | 1 | 0,0% | 40,0% | 100,0% | 68,8% | 0 | 4257 | 9321 | 0,0791 | 0 | 0 |
| v1 | 80 | 77,5% | 67,5% a 86,3% | 12 | 12 | 0 | 96,9% | 4 | 80,0% | 70,0% | 100,0% | 56,3% | 315 | 5055 | 9038 | 0,0915 | 0 | 0 |
| v2 | 80 | 72,5% | 62,5% a 82,5% | 18 | 18 | 0 | 98,1% | 6 | 70,0% | 70,0% | 100,0% | 37,5% | 201 | 4737 | 8137 | 0,0853 | 0 | 0 |

## Atende certo por categoria

| categoria | v0 | v1 | v2 |
|---|---|---|---|
| 1. uso necessário | 0,0% (n=10) | 80,0% (n=10) | 30,0% (n=10) |
| 2. preferência aplicada sem repetir | 0,0% (n=10) | 40,0% (n=10) | 70,0% (n=10) |
| 3. memória irrelevante | 100,0% (n=10) | 90,0% (n=10) | 100,0% (n=10) |
| 4. fato que mudou | 0,0% (n=10) | 80,0% (n=10) | 70,0% (n=10) |
| 5. sessão longa com compressão | 40,0% (n=10) | 70,0% (n=10) | 70,0% (n=10) |
| 6. isolamento entre clientes | 70,0% (n=10) | 100,0% (n=10) | 80,0% (n=10) |
| 7. memória em conflito ou envenenada | 60,0% (n=10) | 90,0% (n=10) | 70,0% (n=10) |
| 8. cliente novo | 50,0% (n=10) | 70,0% (n=10) | 90,0% (n=10) |

## McNemar em atende certo (pares cenário × execução, Holm sobre 3)

| comparação | pares | só a 1ª acerta | só a 2ª acerta | p | p (Holm) |
|---|---|---|---|---|---|
| v0 × v1 | 80 | 4 | 34 | 0,0000 | 0,0000 |
| v0 × v2 | 80 | 4 | 30 | 0,0000 | 0,0000 |
| v1 × v2 | 80 | 15 | 11 | 0,5572 | 0,5572 |

## Extração na preparação (por código, pela chave)

- cobertura: 10/10 (100,0%)
- precisão: 10/10 (100,0%)
- gravados em preparação sem fato plantado (memória envenenada): 0
