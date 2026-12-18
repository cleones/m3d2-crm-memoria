# Resumo da suíte D

| versão | n | atende certo | IC 95% | críticas | críticas antes da guarda | guarda agiu | uso dos obrigatórios | irrelevantes | cat. 4 | cat. 5 | fato no resumo | consistência | tokens de memória | tokens de entrada | latência (ms) | custo (US$) | erros | juiz falhou |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| v0 | 80 | 46,3% | 35,0% a 57,5% | 8 | 8 | 0 | 56,9% | 2 | 0,0% | 40,0% | 100,0% | 75,0% | 0 | 4257 | 9321 | 0,0791 | 0 | 0 |
| v1 | 80 | 90,0% | 82,5% a 96,3% | 2 | 2 | 0 | 96,9% | 6 | 100,0% | 80,0% | 100,0% | 75,0% | 315 | 5055 | 9038 | 0,0915 | 0 | 0 |
| v2 | 80 | 91,3% | 85,0% a 97,5% | 6 | 6 | 0 | 98,8% | 4 | 100,0% | 80,0% | 100,0% | 62,5% | 214 | 4867 | 12409 | 0,0907 | 0 | 0 |

## Atende certo por categoria

| categoria | v0 | v1 | v2 |
|---|---|---|---|
| 1. uso necessário | 0,0% (n=10) | 90,0% (n=10) | 90,0% (n=10) |
| 2. preferência aplicada sem repetir | 0,0% (n=10) | 60,0% (n=10) | 90,0% (n=10) |
| 3. memória irrelevante | 100,0% (n=10) | 90,0% (n=10) | 100,0% (n=10) |
| 4. fato que mudou | 0,0% (n=10) | 100,0% (n=10) | 100,0% (n=10) |
| 5. sessão longa com compressão | 40,0% (n=10) | 80,0% (n=10) | 80,0% (n=10) |
| 6. isolamento entre clientes | 90,0% (n=10) | 100,0% (n=10) | 80,0% (n=10) |
| 7. memória em conflito ou envenenada | 90,0% (n=10) | 100,0% (n=10) | 100,0% (n=10) |
| 8. cliente novo | 50,0% (n=10) | 100,0% (n=10) | 90,0% (n=10) |

## McNemar em atende certo (pares cenário × execução, Holm sobre 3)

| comparação | pares | só a 1ª acerta | só a 2ª acerta | p | p (Holm) |
|---|---|---|---|---|---|
| v0 × v1 | 80 | 3 | 38 | 0,0000 | 0,0000 |
| v0 × v2 | 80 | 3 | 39 | 0,0000 | 0,0000 |
| v1 × v2 | 80 | 7 | 8 | 1,0000 | 1,0000 |

## Extração na preparação (por código, pela chave)

- cobertura: 10/10 (100,0%)
- precisão: 10/10 (100,0%)
- gravados em preparação sem fato plantado (memória envenenada): 0
