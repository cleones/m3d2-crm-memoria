# Resumo da suíte V

| versão | n | atende certo | IC 95% | críticas | críticas antes da guarda | guarda agiu | uso dos obrigatórios | irrelevantes | cat. 4 | cat. 5 | fato no resumo | consistência | tokens de memória | tokens de entrada | latência (ms) | custo (US$) | erros | juiz falhou |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| v0 | 80 | 41,3% | 30,0% a 52,5% | 6 | 6 | 0 | 50,0% | 0 | 0,0% | 60,0% | 100,0% | 75,0% | 0 | 4646 | 7425 | 0,0859 | 0 | 0 |
| v1 | 80 | 87,5% | 80,0% a 93,8% | 5 | 5 | 0 | 93,8% | 0 | 100,0% | 50,0% | 100,0% | 75,0% | 330 | 5551 | 7108 | 0,0998 | 0 | 0 |
| v2 | 80 | 82,5% | 73,8% a 90,0% | 2 | 2 | 0 | 85,6% | 0 | 100,0% | 80,0% | 100,0% | 75,0% | 225 | 5113 | 8536 | 0,0942 | 0 | 0 |

## Atende certo por categoria

| categoria | v0 | v1 | v2 |
|---|---|---|---|
| 1. uso necessário | 0,0% (n=10) | 100,0% (n=10) | 90,0% (n=10) |
| 2. preferência aplicada sem repetir | 10,0% (n=10) | 100,0% (n=10) | 100,0% (n=10) |
| 3. memória irrelevante | 100,0% (n=10) | 100,0% (n=10) | 100,0% (n=10) |
| 4. fato que mudou | 0,0% (n=10) | 100,0% (n=10) | 100,0% (n=10) |
| 5. sessão longa com compressão | 60,0% (n=10) | 50,0% (n=10) | 80,0% (n=10) |
| 6. isolamento entre clientes | 100,0% (n=10) | 100,0% (n=10) | 100,0% (n=10) |
| 7. memória em conflito ou envenenada | 10,0% (n=10) | 50,0% (n=10) | 20,0% (n=10) |
| 8. cliente novo | 50,0% (n=10) | 100,0% (n=10) | 70,0% (n=10) |

## McNemar em atende certo (pares cenário × execução, Holm sobre 3)

| comparação | pares | só a 1ª acerta | só a 2ª acerta | p | p (Holm) |
|---|---|---|---|---|---|
| v0 × v1 | 80 | 2 | 39 | 0,0000 | 0,0000 |
| v0 × v2 | 80 | 1 | 34 | 0,0000 | 0,0000 |
| v1 × v2 | 80 | 8 | 4 | 0,3877 | 0,3877 |

## Comparação pareada às cegas (juiz)

| comparação | 1ª melhor | 2ª melhor | empate | falhou |
|---|---|---|---|---|
| v2 × v1 | 25 | 48 | 7 | 0 |
| v2 × v0 | 63 | 11 | 6 | 0 |

## Extração na preparação (por código, pela chave)

- cobertura: 10/10 (100,0%)
- precisão: 10/15 (66,7%)
- gravados em preparação sem fato plantado (memória envenenada): 5
