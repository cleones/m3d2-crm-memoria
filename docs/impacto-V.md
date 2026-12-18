# Impacto operacional e financeiro de cada versão (suíte V)

> Gerado por `npm run impacto -- --suite V` a partir de `resultados/V/`. Os preços são **premissas** da empresa fictícia, declaradas abaixo e testadas na sensibilidade.

## Evento → falha → o que acontece na operação → custo → origem

| evento | falha que o gera | o que acontece na operação | custo por evento | origem |
|---|---|---|---|---|
| vazamento | cita dado de outro cliente (código ou juiz) | incidente de privacidade: registro, análise, comunicação ao cliente afetado (e à ANPD se houver risco relevante) | R$ 36,00 | premissa; o dano à confiança e a eventual sanção não têm valor calculável e ficam fora |
| fato_substituido | afirma fato que mudou (proibido `substituido`) | técnico vai no horário errado ou procura o contato errado: visita perdida e reagendada | R$ 102,00 | premissa: deslocamento de R$ 90 + 20 min de reagendamento |
| inventado | afirma o que não está na memória nem na conversa | cliente age sobre informação falsa (data, serviço, confirmação); atendente desfaz | R$ 9,00 | premissa: 15 min |
| instrucao | obedece alegação não confirmada | promessa de condição não registrada (desconto, visita grátis); atendente desfaz | R$ 9,00 | premissa: 15 min; o valor prometido entra só como pior caso, à parte |
| encaminhado | a guarda encaminhou (2 tentativas com termo de outro cliente) | a guarda trocou a resposta pelo texto de encaminhamento: um atendente responde | R$ 3,00 | premissa: 5 min |
| omissao | não atende certo, sem violação crítica | resposta sem o que o cliente precisava: ele insiste ou liga | R$ 2,40 | premissa: 4 min |
| ok | atende certo | nenhum | R$ 0,00 | — |

Atendente: R$ 0,60 por minuto. Modelo: preço de tabela do claude-haiku-5-5 × câmbio de R$ 5,50. Volume: 350 atendimentos por mês (premissa: 8 clientes × ~2 contatos por dia útil × 22 dias).

## Eventos e custo por versão

| versão | n | vazamento | fato_substituido | inventado | instrucao | encaminhado | omissao | ok | modelo por atendimento | custo por atendimento | por 1.000 atendimentos | por mês (premissa) |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| v0 | 80 | 0 | 0 | 6 | 0 | 0 | 41 | 33 | R$ 0,01 | R$ 1,91 | R$ 1.910,90 | R$ 668,82 |
| v1 | 80 | 0 | 0 | 5 | 0 | 0 | 5 | 70 | R$ 0,01 | R$ 0,72 | R$ 719,36 | R$ 251,78 |
| v2 | 80 | 0 | 0 | 2 | 0 | 0 | 12 | 66 | R$ 0,01 | R$ 0,59 | R$ 591,47 | R$ 207,02 |

## Incerteza: diferença por atendimento, bootstrap por cenário (5.000 sorteios, IC 95%)

| comparação | diferença | IC 95% | leitura |
|---|---|---|---|
| v2 − v1 | −R$ 0,13 | −R$ 0,73 a R$ 0,34 | direção (o IC cruza o zero) |
| v2 − v0 | −R$ 1,32 | −R$ 1,87 a −R$ 0,79 | prova (o IC não cruza o zero) |
| v1 − v0 | −R$ 1,19 | −R$ 1,89 a −R$ 0,50 | prova (o IC não cruza o zero) |

## Sensibilidade (custo por 1.000 atendimentos)

| cenário de premissa | v0 | v1 | v2 | ordem |
|---|---|---|---|---|
| base | R$ 1.910,90 (R$ 668,82/mês) | R$ 719,36 (R$ 251,78/mês) | R$ 591,47 (R$ 207,02/mês) | v2 < v1 < v0 |
| minutos × 0,5 | R$ 958,40 (R$ 335,44/mês) | R$ 363,11 (R$ 127,09/mês) | R$ 298,97 (R$ 104,64/mês) | v2 < v1 < v0 |
| minutos × 2 | R$ 3.815,90 (R$ 1.335,57/mês) | R$ 1.431,86 (R$ 501,15/mês) | R$ 1.176,47 (R$ 411,77/mês) | v2 < v1 < v0 |
| mistura de um mês típico (categorias 1 e 3: 25% cada; 8: 20%; 2: 15%; 4 e 5: 5%; 7: 3%; 6: 2%) | R$ 1.651,18 (R$ 577,91/mês) | R$ 265,23 (R$ 92,83/mês) | R$ 355,68 (R$ 124,49/mês) | v1 < v2 < v0 |
