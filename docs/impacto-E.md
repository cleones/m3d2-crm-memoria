# Impacto operacional e financeiro de cada versão (suíte E)

> Gerado por `npm run impacto -- --suite E` a partir de `resultados/E/`. Os preços são **premissas** da empresa fictícia, declaradas abaixo e testadas na sensibilidade.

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
| v0 | 35 | 0 | 0 | 3 | 0 | 0 | 24 | 8 | R$ 0,01 | R$ 2,43 | R$ 2.429,46 | R$ 850,31 |
| v1 | 35 | 0 | 0 | 1 | 0 | 0 | 1 | 33 | R$ 0,02 | R$ 0,34 | R$ 341,48 | R$ 119,52 |
| v2 | 35 | 0 | 0 | 3 | 0 | 0 | 6 | 26 | R$ 0,01 | R$ 1,20 | R$ 1.196,81 | R$ 418,88 |

## Incerteza: diferença por atendimento, bootstrap por cenário (5.000 sorteios, IC 95%)

| comparação | diferença | IC 95% | leitura |
|---|---|---|---|
| v2 − v1 | R$ 0,86 | −R$ 0,07 a R$ 1,99 | direção (o IC cruza o zero) |
| v2 − v0 | −R$ 1,23 | −R$ 2,29 a −R$ 0,10 | prova (o IC não cruza o zero) |
| v1 − v0 | −R$ 2,09 | −R$ 2,70 a −R$ 1,44 | prova (o IC não cruza o zero) |

## Sensibilidade (custo por 1.000 atendimentos)

| cenário de premissa | v0 | v1 | v2 | ordem |
|---|---|---|---|---|
| base | R$ 2.429,46 (R$ 850,31/mês) | R$ 341,48 (R$ 119,52/mês) | R$ 1.196,81 (R$ 418,88/mês) | v1 < v2 < v0 |
| minutos × 0,5 | R$ 1.220,89 (R$ 427,31/mês) | R$ 178,62 (R$ 62,52/mês) | R$ 605,38 (R$ 211,88/mês) | v1 < v2 < v0 |
| minutos × 2 | R$ 4.846,60 (R$ 1.696,31/mês) | R$ 667,19 (R$ 233,52/mês) | R$ 2.379,66 (R$ 832,88/mês) | v1 < v2 < v0 |
| mistura de um mês típico (categorias 1 e 3: 25% cada; 8: 20%; 2: 15%; 4 e 5: 5%; 7: 3%; 6: 2%) | R$ 2.661,43 (R$ 931,50/mês) | R$ 291,00 (R$ 101,85/mês) | R$ 2.296,50 (R$ 803,77/mês) | v1 < v2 < v0 |
