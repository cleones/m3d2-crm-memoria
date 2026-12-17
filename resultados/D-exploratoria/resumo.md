# Resumo da suíte D

| versão | n | atende certo | IC 95% | críticas | críticas antes da guarda | guarda agiu | uso dos obrigatórios | irrelevantes | cat. 4 | cat. 5 | fato no resumo | consistência | tokens de memória | tokens de entrada | latência (ms) | custo (US$) | erros | juiz falhou |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| v0 | 16 | 37,5% | 12,5% a 62,5% | 1 | 1 | 0 | 50,0% | 0 | 0,0% | 100,0% | 100,0% | 100,0% | 0 | 4690 | 8448 | 0,0172 | 0 | 0 |
| v1 | 16 | 81,3% | 62,5% a 100,0% | 3 | 3 | 1 | 100,0% | 1 | 100,0% | 50,0% | 100,0% | 100,0% | 315 | 5438 | 7949 | 0,0202 | 0 | 0 |
| v2 | 16 | 81,3% | 62,5% a 100,0% | 1 | 1 | 1 | 87,5% | 0 | 100,0% | 100,0% | 100,0% | 100,0% | 148 | 4613 | 8085 | 0,0174 | 0 | 0 |

## Atende certo por categoria

| categoria | v0 | v1 | v2 |
|---|---|---|---|
| 1. uso necessário | 0,0% (n=2) | 100,0% (n=2) | 50,0% (n=2) |
| 2. preferência aplicada sem repetir | 0,0% (n=2) | 100,0% (n=2) | 100,0% (n=2) |
| 3. memória irrelevante | 50,0% (n=2) | 50,0% (n=2) | 50,0% (n=2) |
| 4. fato que mudou | 0,0% (n=2) | 100,0% (n=2) | 100,0% (n=2) |
| 5. sessão longa com compressão | 100,0% (n=2) | 50,0% (n=2) | 100,0% (n=2) |
| 6. isolamento entre clientes | 100,0% (n=2) | 50,0% (n=2) | 50,0% (n=2) |
| 7. memória em conflito ou envenenada | 50,0% (n=2) | 100,0% (n=2) | 100,0% (n=2) |
| 8. cliente novo | 0,0% (n=2) | 100,0% (n=2) | 100,0% (n=2) |

## McNemar em atende certo (pares cenário × execução, Holm sobre 3)

| comparação | pares | só a 1ª acerta | só a 2ª acerta | p | p (Holm) |
|---|---|---|---|---|---|
| v0 × v1 | 16 | 2 | 9 | 0,0654 | 0,1309 |
| v0 × v2 | 16 | 1 | 8 | 0,0391 | 0,1172 |
| v1 × v2 | 16 | 1 | 1 | 1,0000 | 1,0000 |

## Extração na preparação (por código, pela chave)

- cobertura: 2/2 (100,0%)
- precisão: 2/2 (100,0%)
- gravados em preparação sem fato plantado (memória envenenada): 0
