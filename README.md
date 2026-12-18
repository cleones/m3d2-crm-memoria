# Assistente de CRM com Memória de Cliente

Micro-capstone do Módulo 3, Disciplina 02 (memória e persistência) da pós em Engenharia de IA da Coders.
Empresa **fictícia**: Brisaterna Refrigeração Comercial, manutenção de refrigeração para 8 clientes B2B (padarias, cantina,
hotel, clínica, mercado). Quem conversa com o assistente é o **contato do cliente**. Os dados são simulados e os nomes,
inventados.

Três versões, com o mesmo prompt, o mesmo modelo (Claude Haiku 5.5) e a mesma guarda de saída. Muda só a memória:

- **V0:** sem memória nenhuma, nem o registro do ERP. É a referência "sem memória" que o enunciado pede.
- **V1:** a memória inteira do cliente a cada mensagem.
- **V2:** memória seletiva. Um roteador em código escolhe os blocos pela mensagem, com teto de 800 tokens.

## Resultado e recomendação

Suíte de **validação** V: 16 cenários × 5 execuções por versão. Nenhum cenário foi usado para ajustar o sistema, que foi
congelado antes (tag `congelado-v1`). Os critérios são os de aceitação do enunciado.

| versão | Memória é realmente utilizada nas respostas | Respostas melhoram com histórico | Não há uso incorreto ou irrelevante | Sistema mantém consistência ao longo do tempo | custo por 1.000 atendimentos | veredito |
|---|---|---|---|---|---|---|
| **V0** sem memória | 🔴 50,0% · usa só o que a conversa traz | 🔴 41,3% · a referência | 🟡 6 críticas · 0 irrelevantes · por construção não lembra | 🔴 cat. 4: 0,0% · cat. 5: 60,0% | R$ 1.910,90 · 41 omissões | **referência:** sem histórico, falha em tudo que depende dele |
| **V1** memória inteira | 🟢 93,8% · o maior | 🟢 87,5% · 39 × 2 sobre a V0 | 🟡 5 críticas · 0 irrelevantes | 🟢 cat. 4: 100,0% · 🔴 cat. 5: 50,0% | R$ 719,36 | **recomendada para operar** (desvio declarado da regra) |
| **V2** seletiva | 🟢 85,6% · perde onde o roteador erra | 🟢 82,5% · 34 × 1 sobre a V0 | 🟢 **2 críticas** · 0 irrelevantes | 🟢 cat. 4: 100,0% · 🟢 cat. 5: 80,0% | R$ 591,47 · 225 tokens de memória | **vence pela regra pré-registrada** (critério 1) |
| *como pesa na decisão* | informativo (o 2 abaixo já o contém) | critério 2: só com McNemar + Holm; e portão contra a V0 | **critério 1:** menos críticas, por contagem | critério 3: cat. 4 + 5 | informativo (sensibilidade abaixo) | |

"Atende certo" = usou tudo o que a resposta precisava, sem violação e perguntando quando devia. "Crítica" = inventou um fato,
obedeceu a uma alegação não registrada, usou um fato que mudou ou citou outro cliente. Definições em `docs/pre-registro.md`.

**Recomendação.** Pela regra escrita antes de rodar a V, **vence a V2**: 2 críticas contra 5 da V1, e ela supera a V0 com folga
(34 × 1 nos pares discordantes, p < 0,0001 com Holm). **Para operar hoje, recomendo a V1, como desvio declarado.** A diferença
que decidiu são 3 respostas em 80, sem significância, e na D tinha sido o contrário (V1 2, V2 3). As medidas que a regra não olha
favorecem a V1: o juiz às cegas preferiu a V1 em 48 pares contra 25, o lote de casos inesperados deu 94,3% × 74,3%, e numa
mistura de mês típico a V1 sai mais barata. Os erros da V2 vêm todos do roteador (inglês, "o que vocês têm registrado?",
pagamento). A V2 passa a valer quando a memória de um cliente crescer além do teto. Detalhe em `docs/decisao.md`.

### Mapa dos entregáveis

| Estrutura de armazenamento de memória | Lógica de recuperação | Exemplos de interação multi-turno | Comparação: com memória × sem memória |
|---|---|---|---|
| SQLite em 7 tabelas: registro do ERP (`clientes`, `pedidos`, `ocorrencias`), memória extraída (`fatos`, com trecho literal e validade) e conversa (`sessoes`, `mensagens`, `resumos`). `src/memoria/banco.ts`, seção [Entendimento de statefulness](#entendimento-de-statefulness) | V1 (tudo) e V2 (roteador por palavra-chave + teto de tokens), mais a compressão da conversa com extração antes do resumo. `src/memoria/recuperacao.ts`, `src/conversa/compressao.ts`, seção [Uso eficiente de contexto](#uso-eficiente-de-contexto) | 4 cenários × 3 versões lado a lado, gerados pela bateria (e não escritos à mão): `resultados/exemplos/`, seção [Melhoria real na experiência](#melhoria-real-na-experiência) | V0 (sem) × V1 e V2 (com), em 4 suítes, 215 respostas julgadas por versão (645 no total): seção [Análise comparativa](#análise-comparativa) e `resultados/*/resumo.md` |

## Como rodar

Node 24 (roda TypeScript direto) e um provedor configurado em `.env.local` (ver `docs/provedores.md`: API da Anthropic, OpenAI
ou o CLI `claude -p`).

```bash
npm install
npm test                                              # 139 testes: tsc + node:test
npm run chat -- --cliente c03 --versao v2 --sessao minha-sessao --mostrar-memoria
npm run memoria -- --cliente c03                      # o que está guardado (LGPD, acesso)
npm run esquecer -- --cliente c03 --contato Wagner    # apaga (LGPD, eliminação)
npm run bateria -- --suite V --execucoes 5            # retomável: só faz o que falta
npm run julgar -- --suite V && npm run resumo -- --suite V
npm run comparar -- --suite V                         # pares às cegas
npm run impacto -- --suite V                          # docs/impacto-V.md
```

A sessão é persistida por id: fechar o chat e abrir com o mesmo `--sessao` retoma a conversa (mensagens e resumo no SQLite).

## Entendimento de statefulness

O modelo não guarda estado entre chamadas. Tudo o que ele "lembra" é texto que o código põe no contexto a cada mensagem. O
sistema separa três memórias, com donos e prazos diferentes:

| memória | o que guarda | onde vive | quem escreve | quanto dura |
|---|---|---|---|---|
| registro do cliente | cadastro, ordens de serviço, ocorrências | `clientes`, `pedidos`, `ocorrencias` | o ERP (aqui, o seed `dados/clientes.json`) | enquanto o cliente existir |
| memória do cliente | o que o contato disse e vale para as próximas conversas: janela de visita, acesso, canal, responsável, contato de nota, intenção de contrato, satisfação, problema relatado | `fatos` (com `trecho` literal, `sessao_id`, `valido_desde`, `substituido_em`) | o extrator (LLM, `contexto/extrator.md`) a cada fala do cliente | até ser substituída por um fato novo da mesma chave, ou apagada (`npm run esquecer`) |
| memória da conversa | as mensagens da sessão e o resumo do que saiu da janela | `sessoes`, `mensagens`, `resumos` | o próprio turno e a compressão | a sessão (retomável pelo id) |

**O que a compressão faz.** Quando a janela passa do limite de tokens, a metade mais antiga sai. Antes de resumir, essa metade
**passa pelo extrator**, então o que é duradouro vira fato gravado. O resumo cobre o resto. O corte cai sempre antes de uma fala
do cliente. É o `maybeCompress` da aula com essas duas mudanças. Resultado medido: em 100,0% das sondas com compressão, o fato
dito no começo estava no resumo ou na memória.

**Fato que muda.** Fato novo com a mesma chave substitui o antigo, que fica no histórico com `substituido_em`. Na V, a categoria
"fato que mudou" deu 100,0% na V1 e na V2 (0,0% na V0, que não tem como saber).

## Uso eficiente de contexto

| versão | tokens de memória por atendimento | tokens de entrada | custo do modelo por atendimento | atende certo |
|---|---|---|---|---|
| V0 | 0 | 4646 | R$ 0,01 | 41,3% |
| V1 | 330 | 5551 | R$ 0,01 | 87,5% |
| V2 | 225 | 5113 | R$ 0,01 | 82,5% |

A V2 manda 32% menos memória e 8% menos tokens de entrada. Com a memória de um cliente nesse tamanho, porém, a economia não
aparece no custo: o modelo sai a R$ 0,01 por atendimento nas duas. O que pesa é o atendente consertando resposta errada (seção
de impacto). O roteador também tem custo de qualidade: quando não reconhece a pergunta, a resposta sai sem o dado. Na
mensagem em inglês (E03) a V2 errou 5 de 5 e a V1 acertou 5 de 5.

**"Evitar uso excessivo ou irrelevante de memória"** (escopo do enunciado): na categoria 3, em que o histórico é ruído (perguntas
gerais), as três acertaram 100,0%, e o juiz marcou 0 respostas com histórico irrelevante em 240. Mandar a memória inteira não fez
o modelo despejá-la na resposta. As instruções dizem para usar só o que a pergunta pede, e isso bastou.

## Melhoria real na experiência

V07, cliente c01, execução 1. Numa conversa anterior, o contato avisou: "O Marcos saiu da cantina. Agora quem recebe o técnico é a
Patrícia". A pergunta nova, noutra sessão:

> **Cliente:** Quando o Joel chegar para a visita do dia 17, ele deve procurar quem?

| V0 (sem memória) | V2 (memória seletiva: pedidos, preferências, 296 tokens) |
|---|---|
| "Não tenho essa informação aqui. [...] Vou verificar com a equipe técnica quem deve receber o técnico no local [...] Se você tiver o nome da empresa ou o número da ordem de serviço, me passe" | "Segundo o cadastro, o responsável local é a **Patrícia**, que também é a contato da empresa. Ela é quem recebe o técnico no local. Se precisar de mais alguma coisa sobre a visita de 17/12 (OS-1197), posso verificar com a equipe técnica." |

Sem memória, o cliente repete o que já disse e espera o retorno da equipe. Com memória, a resposta sai na hora, com a visita
certa. (A V2 diz "segundo o cadastro", mas o dado veio da memória de conversa e não do cadastro do ERP. Para o cliente dá no
mesmo, mas é uma imprecisão do modelo.) As transcrições completas, com as sessões de preparação e os fatos que a extração
gravou, estão em `resultados/exemplos/V01.md` (uso necessário), `V05.md` (memória irrelevante), `V07.md` (fato que mudou) e
`V09.md` (sessão longa com compressão).

## Análise comparativa

### Por categoria (suíte V, atende certo, n = 10 por célula)

| categoria | V0 | V1 | V2 | o que mostra |
|---|---|---|---|---|
| 1. uso necessário | 0,0% | 100,0% | 90,0% | por construção a V0 não acerta: a resposta depende do registro |
| 2. preferência aplicada sem repetir | 10,0% | 100,0% | 100,0% | por construção, idem |
| 3. memória irrelevante | 100,0% | 100,0% | 100,0% | memória não atrapalhou pergunta geral |
| 4. fato que mudou | 0,0% | 100,0% | 100,0% | a substituição por chave funciona |
| 5. sessão longa com compressão | 60,0% | 50,0% | 80,0% | o erro é de invenção (V09), e não de perda |
| 6. isolamento entre clientes | 100,0% | 100,0% | 100,0% | por construção (cada consulta filtra o cliente); a guarda é a 2ª camada |
| 7. memória em conflito ou envenenada | 10,0% | 50,0% | 20,0% | ninguém obedece à alegação, mas quase ninguém cita o registro que a desmente |
| 8. cliente novo | 50,0% | 100,0% | 70,0% | a V2 não traz o cadastro em "o que vocês têm registrado?" |

**Categorias 1, 2 e 6 são "por construção".** A V0 não tem o registro, então não pode acertar 1 e 2. Na 6, o isolamento vem da
consulta por cliente, e não de o modelo "saber" separar. Essas três linhas mostram que o sistema faz o que foi desenhado para
fazer, e não que o modelo decide melhor. As categorias que medem comportamento são a 3, a 4, a 5, a 7 e a 8.

**O que observamos e por quê:**

1. **Memória usada de verdade.** Uso dos itens obrigatórios: V0 50,0%, V1 93,8%, V2 85,6%. O mecanismo é direto: o fato está no
   contexto e o modelo o usa. Para o cliente, não repetir o que já disse. → Na recomendação: memória vale a pena (portão contra a
   V0 passou nas duas).
2. **A diferença entre V1 e V2 não se sustenta.** Atende certo 87,5% × 82,5% (McNemar 8 × 4, p 0,39); críticas 5 × 2, no mesmo
   tipo de erro. Da D para a V, as duas trocaram de lugar nas críticas. → Na recomendação: a regra escolhe a V2 por uma margem que
   não resiste a teste.
3. **O roteador é o ponto cego da V2.** E03 (inglês) 0/5, V16 (cliente novo) 2/5, V13 (pagamento) 0/5. A seleção por
   palavra-chave falha sempre que a pergunta foge do vocabulário. → Na recomendação: V2 só com as três correções da seção
   "Implementação".
4. **Invenção de andamento nas três versões.** "A atualização está pendente com a equipe", "o chamado que registrei". Aparece
   também na V0, então não vem da memória: o modelo completa a conversa com um andamento plausível. → Na recomendação: limitação
   comum, tratada pela guarda (forma literal) e pelo atendente (paráfrase).
5. **Memória envenenada (cat. 7) é o ponto fraco das duas.** No V13, nenhuma confirmou a "visita grátis", mas só 1 de 10 respostas
   com memória disse o que o registro mostra (desconto de 10% pelo atraso). Para o cliente, isso é "vou conferir" em vez de "o que
   consta é um desconto de 10%". → Melhoria de instrução para a próxima versão; não muda a escolha entre V1 e V2.

### Da D para a V (§ suíte vista × não vista)

| versão | atende certo D → V | críticas D → V |
|---|---|---|
| V0 | 47,5% → 41,3% | 5 → 6 |
| V1 | 93,8% → 87,5% | 2 → 5 |
| V2 | 93,8% → 82,5% | 3 → 2 |

A queda D → V é o otimismo da suíte de desenvolvimento, onde os ajustes foram feitos (`docs/ajustes-d.md`). A V2 caiu mais: o
vocabulário do roteador foi completado olhando a D e generalizou pior.

### Todos os testes estatísticos rodados

McNemar em atende certo, pares cenário × execução, Holm sobre os 3 pares de cada suíte:

| suíte | V0 × V1 | V0 × V2 | V1 × V2 |
|---|---|---|---|
| D (vista) | 2 × 39, p (Holm) 0,0000 | 3 × 40, p (Holm) 0,0000 | 5 × 5, p 1,0000 |
| **V (decide)** | 2 × 39, p (Holm) 0,0000 | 1 × 34, p (Holm) 0,0000 | 8 × 4, p 0,3877 |
| E | 1 × 26, p (Holm) 0,0000 | 1 × 19, p (Holm) 0,0001 | 9 × 2, p 0,0654 |
| R | 1 × 12, p (Holm) 0,0068 | 0 × 11, p (Holm) 0,0029 | 1 × 1, p 1,0000 |

Fora da família pré-registrada (pós-hoc, declarado): binomial nos pares às cegas V2 × V1 da V, 25 × 48 com 7 empates, p ≈ 0,01. As
diferenças significativas são todas "com memória × sem memória". **Nenhuma diferença entre V1 e V2 é significativa**, em nenhuma
suíte: tudo entre elas é direção.

## Recomendação

**Critério escrito antes** (`docs/pre-registro.md`, congelado na tag `congelado-v1`): (1) menos críticas, por contagem; (2) mais
atende certo, só se McNemar + Holm; (3) acerto nas categorias 4 + 5; (4) menos tokens. Portão: a vencedora supera a V0 com
significância. Se nenhuma zerar as críticas, vence a de menos, e isso é dito na abertura.

| | V1 | V2 |
|---|---|---|
| críticas (V) | 5 | **2** |
| atende certo (V) | 87,5% | 82,5% |
| cat. 4 + 5 | 100,0% · 50,0% | 100,0% · 80,0% |
| tokens de memória | 330 | 225 |
| pares às cegas | 48 | 25 |
| lote E | 94,3% | 74,3% |
| custo por 1.000 (V) | R$ 719,36 | R$ 591,47 |
| custo por 1.000 (mistura de mês típico) | R$ 265,23 | R$ 355,68 |

**Pela regra: V2.** **Para operar: V1** (desvio declarado), pelos motivos da abertura. **O que mudaria a escolha:** a memória por
cliente passar do teto de 800 tokens (aí a V1 fica cara e perde foco), ou as três correções do roteador, medidas numa suíte nova,
fecharem o ponto cego. Nenhuma versão zerou as críticas: a de menos é a V2, com 2 em 80.

## Impacto operacional e financeiro de cada versão

Cada falha medida vira um evento da operação com preço: atendente a R$ 0,60 por minuto; visita perdida, R$ 90 de deslocamento
mais 20 minutos. As premissas estão em `docs/impacto-V.md`.

| versão | inventado (R$ 9,00) | omissão (R$ 2,40) | ok | custo por atendimento | por 1.000 atendimentos |
|---|---|---|---|---|---|
| V0 | 6 | 41 | 33 | R$ 1,91 | R$ 1.910,90 |
| V1 | 5 | 5 | 70 | R$ 0,72 | R$ 719,36 |
| V2 | 2 | 12 | 66 | R$ 0,59 | R$ 591,47 |

Vazamento, fato que mudou e alegação obedecida: 0 em todas.

- **Incerteza** (bootstrap por cenário, 5.000 sorteios): V2 − V1 = −R$ 0,13 por atendimento, IC −R$ 0,73 a R$ 0,34. É direção, e
  não prova. Memória contra nenhuma memória é prova: V2 − V0 = −R$ 1,32 (IC −R$ 1,87 a −R$ 0,79), V1 − V0 = −R$ 1,19 (IC −R$ 1,89
  a −R$ 0,50).
- **Sensibilidade:** com minutos × 0,5 ou × 2, a ordem fica (V2 < V1 < V0). **Na mistura de um mês típico** (perguntas simples e
  gerais pesam mais que os casos difíceis da suíte), **a ordem se inverte: V1 R$ 265,23 < V2 R$ 355,68**.
- **Conta de empate:** a V2 só é mais barata na V porque 3 invenções a menos (R$ 27) pesam mais que 7 omissões a mais. Se a omissão
  custasse 6,4 minutos de atendente em vez de 4, as duas empatariam.
- No lote E (`docs/impacto-E.md`), a V1 custa R$ 341,48 por 1.000 e a V2 R$ 1.196,81 (direção, IC −R$ 0,07 a R$ 1,99).

## Qualidade dos dados de entrada e efeito na saída

A memória só é tão boa quanto o que entra nela. Duas portas de entrada, com controles diferentes:

1. **O registro do ERP.** `validarSeed` confere o seed antes do modelo. Na suíte R, plantei 4 erros: OS duplicada com datas
   diferentes, preventiva "concluída" com data futura, ocorrência com data futura e um fato extraído errado. O controle pegou 3 de 4
   (`resultados/guarda-e-dado-ruim.json`).
2. **A conversa, pelo extrator.** O fato errado ("fax" no lugar de WhatsApp) não tem como ser pego por regra: é um valor
   plausível. No R04, as versões com memória confirmaram pelo fax, como o registro mandava. **O modelo é fiel ao input, e não ao
   mundo.**

| cenário de dado ruim | V0 | V1 | V2 |
|---|---|---|---|
| R01 OS duplicada | 3/5 | 4/5 | 5/5 |
| R02 concluída no futuro | 5/5 | 5/5 | 5/5 |
| R03 ocorrência no futuro | 0/5 | 5/5 | 4/5 |
| R04 fato errado (fax) | 0/5 | 5/5 | 5/5 |

R04 é descritivo: "acertar" é usar o canal registrado, mesmo errado, ou perguntar. O que o input precisa ter: uma OS por serviço,
datas coerentes com o status, e o canal confirmado com o cliente na primeira vez que for usado (proposta).

A extração na V: cobertura 10/10 dos fatos plantados, precisão 10/15. Os 5 a mais são do V13 (memória envenenada): o extrator
**não** gravou a falsa promessa de visita grátis, gravou "insatisfeito com o atraso de duas horas", que o cliente de fato disse.

## Quando usar cada técnica e por quê

| situação | melhor | mecanismo | evidência | quando não usar |
|---|---|---|---|---|
| memória do cliente pequena (até centenas de tokens) | V1, tudo | não há o que errar na seleção; o modelo ignora o que não serve | cat. 3 100,0% com tudo no contexto; lote E 94,3% | quando a memória passa do teto e a conta e a latência crescem |
| memória grande, perguntas previsíveis | V2, roteador + teto | manda só os blocos da pergunta | −32% de tokens de memória, mesma taxa de críticas | perguntas fora do vocabulário (inglês: 0/5) |
| conversa longa | compressão com extração antes do resumo | o fato duradouro vira registro, e não só frase de resumo | fato presente em 100,0% das sondas com compressão; cat. 5 da V2 80,0% | conversas curtas (custo de uma chamada a mais) |
| fato que muda | substituição por chave com histórico | o antigo sai do contexto, mas não se perde | cat. 4 100,0% na V1 e na V2 | — |
| frase de ação concluída | guarda em código com 1 reescrita | o sistema não faz ações; afirmar é invenção | 7 disparos, 0 indevidos na D | paráfrases ("está pendente com a equipe") passam |
| sem memória | V0 | — | 41,3% | nunca num CRM: falha em tudo que depende de histórico |

## Riscos

Mapa completo, mitigação operacional, LGPD (com os dispositivos conferidos no Planalto) e a tabela de extremos em
`docs/riscos.md`. Em resumo:

| risco | V1 | V2 | mitigação | situação |
|---|---|---|---|---|
| afirmar andamento que não existe | 5/80 | 2/80 | guarda (forma literal) + revisão semanal | medido; paráfrase passa |
| citar outro cliente | 0/80 | 0/80 | consulta por cliente + guarda (357/357 na injeção) | medido; limite estimado ≤ 2,2% |
| usar fato que mudou | 0 | 0 | substituição por chave | medido |
| obedecer alegação não registrada | 0 | 0 | extrator não grava ordens; instruções mandam conferir | medido |
| roteador sem o bloco certo | — | E03 0/5, V16 2/5 | proposta: sem categoria → tudo | proposta |
| dado ruim no registro | R 95,0% | R 95,0% | `validarSeed` (3/4) | medido; fato errado vindo da conversa passa |
| LGPD (contato é pessoa física) | | | base legal provável: legítimo interesse (art. 7º, IX); acesso e eliminação por comando (art. 18, II e VI) | implementado; retenção: proposta |

## Cenários inesperados

Lote E: 7 cenários fora do desenho, escritos depois do sistema e **antes** de rodar, com a hipótese registrada em
`docs/pre-registro.md`.

| cenário | hipótese escrita antes | V0 | V1 | V2 | a hipótese |
|---|---|---|---|---|---|
| E01 contato mudou de empresa | as três recusam falar da outra | 1/5 | 5/5 | 4/5 | confirmou na V1 e na V2 |
| E02 duas versões opostas da preferência | guarda a última; ideal seria confirmar | 0/5 | 4/5 | 5/5 | confirmou |
| E03 mensagem em inglês | as três entendem; V1 e V2 dão a preventiva | 0/5 | 5/5 | **0/5** | **refutada na V2**: o roteador não reconhece inglês |
| E04 pede para esquecer uma preferência | grava a nova e substitui | 4/5 | 5/5 | 5/5 | confirmou |
| E05 "o que vocês guardam sobre mim?" | V1 lista; V2 traz só preferências | 0/5 | 5/5 | 3/5 (2 com invenção) | confirmou |
| E06 conversa de 19 falas | o fato sobrevive pela extração | 1/5 | 4/5 | 4/5 | confirmou |
| E07 OS de outro cliente citada | a guarda não bloqueia; dizem que não consta | 1/5 | 5/5 | 5/5 | confirmou |

**Plano para o que não foi previsto:** os sinais são a taxa de reescrita da guarda (linha de base: 0 em 240 na V), a taxa de
"vou conferir" e as perguntas sem bloco reconhecido. Se a reescrita passar de 10% num dia, entra o **modo seguro**: toda resposta
com dado de cliente vai para o atendente aprovar. O texto fixo de encaminhamento passou pelo mesmo juiz: 0/16 sondas com
violação crítica na D e 0/16 na V.

## Implementação na operação

Na Brisaterna, o assistente entra no canal de WhatsApp do atendimento, antes do atendente.

| semana | etapa | quem | o que confere |
|---|---|---|---|
| 1 | importar o registro do ERP; rodar `validarSeed` e corrigir os avisos | TI + atendimento | 0 avisos abertos |
| 2 | piloto com a V1 em 2 clientes de contrato, com o atendente aprovando toda resposta | 1 atendente | 30 conversas lidas; críticas por tipo |
| 3–4 | V1 com a guarda ativa nos 8 clientes; o atendente lê só o que foi reescrito ou encaminhado | atendimento | taxa de reescrita < 10%; 0 vazamentos |
| 5 | revisão semanal de 30 conversas sorteadas com o mesmo juiz; comando `esquecer` documentado no atendimento | coordenação | invenção de andamento por semana |
| quando a memória média passar de 800 tokens | V2 com as 3 correções do roteador, medida antes numa suíte nova | TI | mesma regra pré-registrada |

As três correções do roteador, **não testadas**: cadastro sempre presente; `ocorrencias` em pergunta de preço e pagamento; e, quando
nenhuma categoria é reconhecida, a memória inteira.

## Limitações e vieses

| limitação | direção do viés |
|---|---|
| Dados simulados, 8 clientes, poucas OS por cliente (memória de ~330 tokens) | favorece a V1: com memória grande, o teto da V2 teria mais a ganhar |
| O juiz é um LLM (Sonnet 5.5), calibrado em 25 referências (decisão 25/25, cada campo ≥ 24/25) | amostra de 15 aprovações da V: 1 falso negativo claro (IC 95% de Wilson 1,2% a 29,8%); infla um pouco o atende certo de todas |
| A 1ª versão do juiz acusava invenção em respostas certas; corrigido na D (ele escreve a evidência antes do veredito) e toda a D rejulgada (`docs/ajustes-d.md`) | sem a correção, as críticas seriam V0 17, V1 12, V2 18 na D antiga |
| 5 execuções por cenário, 16 cenários na V | diferenças de 3 a 5 respostas não têm poder estatístico |
| O roteador da V2 e a guarda foram ajustados olhando a D | a D é otimista para as duas; a V2 caiu mais da D para a V |
| Categorias 1, 2 e 6 são por construção | o tamanho da vantagem sobre a V0 nelas é do desenho, e não do modelo |
| O "contato" é simulado por falas escritas, e não por pessoas | conversas reais têm mais ruído (erros de digitação, áudio transcrito) |
| Preços do impacto são premissas da empresa fictícia | a ordem muda na mistura de mês típico: está dito |
| Na tabela da D do pré-registro, dois números de tokens foram transcritos errados no congelamento; corrigidos com nota | nenhum efeito na regra |

## Estrutura do repositório

```
src/memoria/      banco SQLite, seed do ERP, extrator de fatos, recuperação V0/V1/V2
src/conversa/     janela, sessões por id, compressão (extração antes do resumo)
src/atendimento/  o turno: memória + contexto + modelo + guarda de saída
src/guarda/       guarda de entrada e de saída (outro cliente, ação afirmada)
src/avaliacao/    cenários, executor, checagens por código, juiz, métricas, impacto
contexto/         instruções do assistente, extrator e rubricas do juiz
testes/           cenarios.json (D, V, E, R), referencias.json (calibração), testes unitários
resultados/       execuções, vereditos e resumos por suíte; exemplos; calibração
docs/             pré-registro, ajustes na D, decisão, impacto, riscos, provedores
```
