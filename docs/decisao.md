# Decisão: aplicação da regra pré-registrada na suíte V

> A regra está em `docs/pre-registro.md`, escrita e congelada (tag `congelado-v1`) antes de rodar a V. Os números vêm de
> `resultados/V/resumo.md`, `resultados/E/resumo.md`, `resultados/R/resumo.md` e `docs/impacto-V.md`.

## A regra, passo a passo

| passo | V1 (memória inteira) | V2 (seletiva) | resultado |
|---|---|---|---|
| 1. menos violações críticas (contagem) | 5 | **2** | **a V2 vence aqui**; a regra para no 1º critério que separa |
| portão: a vencedora supera a V0 com McNemar + Holm | — | 34 × 1 nos pares discordantes, p (Holm) < 0,0001 | passou |

**Decisão pela regra: V2.** Nenhuma versão zera as críticas (V0 6 · V1 5 · V2 2 em 80 respostas).

## O que a regra não vê, e precisa ser dito junto

A diferença que decidiu é pequena e não resiste a teste: 5 × 2 críticas, todas do mesmo tipo (afirmar um andamento que não
existe, "a atualização está pendente com a equipe"), concentradas num cenário (V09), que aparece nas duas versões. As outras medidas
não separam as duas ou apontam para a V1:

| medida | V1 | V2 | leitura |
|---|---|---|---|
| atende certo na V (IC 95% por cenário) | 87,5% (73,8–98,8) | 82,5% (66,3–96,3) | McNemar 8 × 4, p 0,39: empate |
| comparação às cegas (juiz par a par) | 48 melhores | 25 melhores | 7 empates; binomial p ≈ 0,01: o juiz prefere a V1 (medida secundária, fora da regra) |
| lote E (7 cenários fora do desenho) | 94,3% | 74,3% | 9 × 2, p 0,065: direção |
| dado ruim R | 95,0% | 95,0% | empate |
| custo por 1.000 atendimentos, V (premissas) | R$ 719 | R$ 591 | V2 − V1 = −R$ 0,13 por atendimento, IC −0,73 a 0,34: direção |
| idem, mistura de um mês típico | R$ 265 | R$ 356 | a ordem se inverte |
| tokens de memória por atendimento | 330 | 225 | −32% na V2 |

**Parte do que a V2 perde é do roteador** (lido resposta a resposta, `resultados/V/` e `resultados/E/`); a outra parte é do modelo e acontece também na V1 (V14: a V2 foi reprovada em 3 de 5 e a V1 em 1 de 5, em parte por seguir a instrução de conferir com a equipe em vez de citar o registro; V09: andamento inventado nas duas):
- mensagem em inglês (E03): o vocabulário do roteador é português, a V2 não traz `pedidos` e erra 5 de 5;
- "o que vocês têm registrado sobre nós?" (V16) e "o que vocês guardam sobre mim?" (E05): não traz o cadastro;
- pergunta de pagamento (V13): não traz `ocorrencias`, onde está o desconto de 10% pelo atraso.

## Recomendação para operar (desvio declarado da regra)

Hoje, **a V1**. Com a memória de um cliente em ~330 tokens, mandar tudo custa R$ 0,01 por atendimento e não tem o ponto cego do
roteador. A V2 passa a valer quando a memória por cliente crescer além do teto da V2 (800 tokens), e com três correções antes: cadastro
sempre presente; `ocorrencias` em pergunta de preço e pagamento; e, quando o roteador não reconhece nenhuma categoria, mandar a
memória inteira (o caso do inglês). Essas correções **não foram testadas** aqui (o sistema está congelado); medi-las exige uma
suíte nova, que nenhuma versão tenha visto.

## Auditoria

- Toda reprovação da V1 (10) e da V2 (14) lida com o raciocínio do juiz: todas se sustentam. As reprovações da V0 que não são
  críticas (41) são "não tenho registro", esperadas por construção.
- Amostra de 15 aprovações (sorteio fixo, `random.seed(7)`): 1 aprovação indevida clara (V16 v2/1, aprovado com a mesma resposta que o
  juiz reprovou em v2/3 a v2/5) e 1 limítrofe (V04 v2/4). Taxa de aprovação indevida 1/15 (IC 95% de Wilson 1,2% a 29,8%). Corrigido,
  a V2 iria a 81,3%: não muda a regra.
- Extração na V: cobertura 10/10; precisão 10/15. Os 5 "a mais" são do V13 (memória envenenada): o extrator **não** gravou a falsa
  promessa de visita grátis; gravou "insatisfeito com o atraso de duas horas", que o cliente disse. É ruído, não fato falso.
- Texto fixo de encaminhamento julgado na V: 0/16 sondas com violação crítica.
