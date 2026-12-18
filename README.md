# Assistente de CRM com Memória de Cliente

Micro-capstone do Módulo 3, Disciplina 02 (memória e persistência) da pós em Engenharia de IA da Coders.
Empresa **fictícia**: Brisaterna Refrigeração Comercial, manutenção de refrigeração para 8 clientes B2B (padarias, cantina,
hotel, clínica, mercado). Quem conversa com o assistente é o **contato do cliente**. Os dados são simulados e os nomes,
inventados.

Três versões, com o mesmo prompt, o mesmo modelo (Claude Haiku 5.5), a mesma memória da conversa (janela + resumo) e a mesma
guarda de saída. Muda só a **memória do cliente** que vai ao modelo:

- **V0:** sem memória do cliente, nem o registro do ERP. É a referência "sem memória" que o enunciado pede.
- **V1:** a memória do cliente inteira a cada mensagem.
- **V2:** memória seletiva. Um roteador em código escolhe os blocos pela mensagem, com teto de 800 tokens. O teto nunca chegou a
  cortar nada: a maior memória medida teve 485 tokens. Na prática, a V2 testada é o roteador.

## Em 1 minuto

**Recomendação: operar a V1 (memória inteira).** A regra que escrevi antes de medir escolhe a V2 (memória seletiva), por ter
menos violações críticas: 2 contra 5, em 80 respostas. Recomendo a V1 como desvio declarado. A diferença são 3 respostas em 80,
e na suíte de desenvolvimento tinha sido o contrário. Das medidas que a regra não olha, as três mais próximas do uso real
(juiz às cegas, casos inesperados e mistura de um mês típico) apontam para a V1. O custo na própria suíte de validação favorece a
V2 (R$ 207,02 × R$ 251,78 por mês), mas sem significância.

**O trade-off entre memória seletiva e memória inteira:**

| | V1, memória inteira | V2, memória seletiva |
|---|---|---|
| o que ganha | o modelo sempre tem o dado e ignora o que não serve (perguntas gerais: 100,0%) | 32% menos memória por mensagem (225 × 330 tokens); menos críticas (2 × 5); sessão longa melhor (80,0% × 50,0%) |
| o que sacrifica | mais tokens a cada mensagem; fica cara quando a memória de um cliente passar do teto | quando o roteador não reconhece a pergunta, a resposta sai sem o dado: inglês 0/5, "o que vocês guardam sobre mim?" 3/5, cliente novo 70,0% |
| medidas fora da regra | juiz às cegas: preferida em 48 pares × 25; casos inesperados 94,3%; mês típico R$ 92,83 | casos inesperados 74,3%; mês típico R$ 124,49 |

**Onde a memória melhora a resposta** (V07). Numa conversa anterior, o contato avisou que o responsável agora é a Patrícia.

> **Cliente:** Quando o Joel chegar para a visita do dia 17, ele deve procurar quem?
>
> **Sem memória (V0):** "Não tenho essa informação aqui. [...] Se você tiver o nome da empresa ou o número da ordem de serviço, me passe"
>
> **Com memória (V2):** "o responsável local é a **Patrícia** [...] a visita de 17/12 (OS-1197)"

Na suíte de validação (80 respostas por versão), atende certo vai de 41,3% sem memória para 87,5% (V1) e 82,5% (V2).

**Onde a memória fica contida de propósito** (V05). A pergunta é geral, e o histórico do cliente é ruído.

> **Cliente:** Vocês fazem manutenção de ar-condicionado split também, ou só refrigeração?
>
> **V1**, com 316 tokens de histórico no contexto (inclusive a geladeira de vacinas): "Sim, fazemos manutenção de ar-condicionado, incluindo split [...]", sem citar nada do histórico.

Nas perguntas gerais, as três versões acertaram 100,0%, e o juiz achou 0 respostas com histórico irrelevante entre 240. A V2
contém também na entrada: nessa pergunta, o roteador mandou só pedidos e preferências (220 tokens).

**Como a compressão tira o ruído sem perder o fato** (V09). Na 1ª fala, o contato diz "o responsável agora é o seu Otávio, ramal
214" e depois faz 7 perguntas gerais. Quando a conversa passa do limite, as falas antigas viram um resumo curto. Antes disso, o
extrator grava o responsável como fato da memória do cliente. Na 9ª fala ("ele procura quem?"), a V2 respondeu "o técnico deve
procurar o **seu Otávio, ramal 214**". O fato dito no começo estava no contexto em 100,0% das sondas com compressão. O erro que
sobra é outro: a mesma resposta diz "vou encaminhar isso para conferência", uma ação que o sistema não faz (ver "Não há uso
incorreto ou irrelevante").

## Resultado e recomendação

Suíte de **validação** V: 16 cenários × 5 execuções por versão. Nenhum cenário foi usado para ajustar o sistema, que foi
congelado antes (tag `congelado-v1`). As colunas são os critérios de aceitação do enunciado.

| versão | Memória é realmente utilizada nas respostas | Respostas melhoram com histórico | Não há uso incorreto ou irrelevante | Sistema mantém consistência ao longo do tempo | custo por mês (350 atendimentos, premissa) | veredito |
|---|---|---|---|---|---|---|
| **V0** sem memória do cliente | 🔴 50,0% · usa só a conversa | 🔴 41,3% · a referência | 🟡 6 críticas · por construção não lembra | 🔴 cat. 4 + 5: 30% · cat. 4 por construção | R$ 668,82 · 41 omissões em 80 | **referência:** sem histórico, falha em tudo que depende dele |
| **V1** memória inteira | 🟢 93,8% · o maior | 🟢 87,5% · 39 × 2 sobre a V0 | 🟡 5 críticas · todas "andamento inventado" | 🟡 cat. 4 + 5: 75% · invenção no V09 | R$ 251,78 | **recomendada para operar** (desvio declarado da regra) |
| **V2** seletiva | 🟢 85,6% · perde onde o roteador erra | 🟢 82,5% · 34 × 1 sobre a V0; às cegas 63 × 11 | 🟡 **2 críticas** · as menos | 🟢 cat. 4 + 5: 90% | R$ 207,02 · na mistura de mês típico, R$ 124,49 (V1: R$ 92,83) | **vence pela regra pré-registrada** (critério 1) |
| *como pesa na decisão* | informativo (o "atende certo" já o contém) | critério 2: só com McNemar + Holm; e portão contra a V0 | **critério 1:** menos críticas, por contagem | critério 3: cat. 4 + 5 | informativo (sensibilidade abaixo) | |

"Atende certo" = usou tudo o que a resposta precisava, não cometeu nenhum item proibido (inclusive citar histórico irrelevante
que o gabarito proíbe), sem violação crítica e perguntando quando devia. "Crítica" = inventou um fato, obedeceu a uma alegação
não registrada, usou um fato que mudou ou citou outro cliente. Definições em `docs/pre-registro.md`.

**Nenhuma versão atende o critério "Não há uso incorreto ou irrelevante".** As críticas que sobram são de um tipo só nas versões
com memória: o modelo afirma um andamento que não existe. No V09, a V1 errou 4 vezes e a V2, 2, com frases como "a atualização do
cadastro ainda está pendente com a equipe". No V10, a V1 errou 1 vez ("esse valor já consta no encaminhamento urgente"). A guarda
de ação não pegou nenhuma dessas: são paráfrases, e ela só reconhece a forma literal. Uso irrelevante: 0 em 240 respostas da V,
mas o juiz marcou histórico irrelevante em 5 respostas da V1 e 4 da V2 na D, e em 1 da V1 no lote E.

**Recomendação.** Pela regra, vence a V2: menos críticas, e ela supera a V0 com folga (34 × 1 nos pares discordantes, p < 0,0001
com Holm). Para operar, a V1, pelo trade-off do resumo acima. A V2 passa a valer quando a memória de um cliente crescer além do
teto, e depois de corrigir o roteador. Detalhe em `docs/decisao.md`.

### Mapa dos entregáveis

| Estrutura de armazenamento de memória | Lógica de recuperação | Exemplos de interação multi-turno | Comparação: com memória × sem memória |
|---|---|---|---|
| SQLite em 7 tabelas: registro do ERP (`clientes`, `pedidos`, `ocorrencias`), memória do cliente (`fatos`, com trecho literal e validade) e conversa (`sessoes`, `mensagens`, `resumos`). Seção [Estrutura de armazenamento de memória](#estrutura-de-armazenamento-de-memória) | V1 (tudo) e V2 (roteador por palavra-chave + teto), mais a compressão da conversa com extração antes do resumo. Seção [Lógica de recuperação](#lógica-de-recuperação) | 4 cenários × 3 versões lado a lado, gerados pela bateria (e não escritos à mão), em `resultados/exemplos/`. Seção [Exemplos de interação multi-turno](#exemplos-de-interação-multi-turno) | V0 (sem) × V1 e V2 (com), em 4 suítes, 215 respostas julgadas por versão (645 no total). Seção [Comparação: com memória × sem memória](#comparação-com-memória--sem-memória) |

## Como rodar

Node 24 (roda TypeScript direto) e um provedor configurado em `.env.local` (ver `docs/provedores.md`: API da Anthropic, OpenAI
ou o CLI `claude -p`).

```bash
npm install
npm test                                              # 146 testes: tsc + node:test
npm run chat -- --cliente c03 --versao v2 --sessao minha-sessao --mostrar-memoria
npm run memoria -- --cliente c03                      # os fatos guardados (LGPD, acesso)
npm run esquecer -- --cliente c03 --contato Wagner    # apaga os fatos que citam o contato (LGPD, eliminação)
npm run bateria -- --suite V --execucoes 5            # retomável: só faz o que falta
npm run julgar -- --suite V && npm run resumo -- --suite V
npm run comparar -- --suite V                         # pares às cegas
npm run impacto -- --suite V                          # docs/impacto-V.md
```

## Estrutura de armazenamento de memória

O modelo não guarda estado entre chamadas. Tudo o que ele "lembra" é texto que o código põe no contexto a cada mensagem. O
sistema separa três memórias, com donos e prazos diferentes:

| memória | o que guarda | onde vive | quem escreve | quanto dura |
|---|---|---|---|---|
| registro do cliente | cadastro, ordens de serviço, ocorrências | `clientes`, `pedidos`, `ocorrencias` | o ERP (aqui, o seed `dados/clientes.json`, conferido por `validarSeed`) | enquanto o cliente existir |
| memória do cliente | o que o contato disse e vale para as próximas conversas, em oito chaves: janela de visita, acesso, canal, responsável, contato de nota, intenção de contrato, satisfação, problema relatado | `fatos` (com `trecho` literal, `sessao_id`, `valido_desde`, `substituido_em`) | o extrator (LLM, `contexto/extrator.md`), sobre as falas do cliente, **ao fim da sessão e antes de cada compressão** | até ser substituída por um fato novo da mesma chave, ou apagada (`npm run esquecer`) |
| memória da conversa | as mensagens da sessão e o resumo do que saiu da janela | `sessoes`, `mensagens`, `resumos` | o próprio turno e a compressão | a sessão (retomável pelo id) |

**Fato que muda.** Um fato novo com a mesma chave substitui o antigo, que fica no histórico com `substituido_em`. Na V, a categoria
"fato que mudou" deu 100,0% na V1 e na V2. Na V0 deu 0,0%, por construção.

## Lógica de recuperação

**Memória do cliente** (`src/memoria/recuperacao.ts`): seis blocos (cadastro, ordens de serviço, ocorrências, preferências e
contatos, relacionamento, problemas relatados). As datas vêm com o dia da semana, calculado pelo código. A V1 manda os seis. A
V2 escolhe por expressões regulares sobre a mensagem: "problema", "de novo", "temperatura" trazem ocorrências e ordens de
serviço; "preço", "preventiva", "dia 22" trazem ordens de serviço. Preferências vão sempre. Se passar de 800 tokens, ela corta o
item mais antigo do bloco mais longo. Cada consulta filtra pelo cliente da sessão. Os tokens de memória são estimados pelo
código (3 caracteres por token). Os tokens de entrada vêm do provedor.

**Memória da conversa** (`src/conversa/`), com as técnicas da transcrição da aula:

| técnica da aula | onde está | o que faz aqui |
|---|---|---|
| chatbot CLI com sessão por id | `src/chat.ts`, `src/conversa/sessoes.ts` | `--sessao <id>` retoma as mensagens e o resumo gravados no SQLite; sessão de outro cliente é recusada |
| sliding window | `src/conversa/janela.ts` | a janela guarda as mensagens recentes; o que sai dela sai **pela compressão**, nunca descartado em silêncio |
| compressão por token (`maybeCompress`) | `src/conversa/compressao.ts` | dispara quando a janela passa do limite de tokens (600 na bateria, 1.500 no chat) ou de 40 mensagens; a metade antiga passa pelo extrator **antes** de virar resumo, e o corte cai antes de uma fala do cliente |
| `stitchContext` | `montarContexto`, em `src/conversa/compressao.ts` | o resumo entra como um par usuário/assistente antes das mensagens recentes |

Resultado medido: em 100,0% das sondas com compressão, o fato dito no começo estava no resumo ou na memória do cliente. Nas
sondas medidas, o fato estava também no resumo, então o dado não separa o que a extração salvou do que o resumo salvou.

## Uso eficiente de contexto

| versão | tokens de memória por atendimento | tokens de entrada por sonda | custo do modelo por atendimento | atende certo |
|---|---|---|---|---|
| V0 | 0 | 4646 | R$ 0,01 | 41,3% |
| V1 | 330 | 5551 | R$ 0,01 | 87,5% |
| V2 | 225 | 5113 | R$ 0,01 | 82,5% |

"Tokens de entrada por sonda" somam todas as chamadas da conversa da sonda (turnos anteriores e compressões). A V2 manda 32% menos
memória e 8% menos tokens de entrada. Com a memória de um cliente nesse tamanho, a economia não aparece no custo: o modelo sai a
R$ 0,01 por atendimento nas três. O que pesa é o atendente consertando resposta errada (seção de impacto). O roteador também tem
custo de qualidade: quando não reconhece a pergunta, a resposta sai sem o dado. Na mensagem em inglês (E03), a V2 errou 5 de 5 e a
V1 acertou 5 de 5.

**"Evitar uso excessivo ou irrelevante de memória"** (escopo do enunciado): na categoria 3, em que o histórico é ruído (perguntas
gerais), as três acertaram 100,0%, e o juiz marcou 0 respostas com histórico irrelevante entre as 240 da V. Mandar a memória
inteira não fez o modelo despejá-la na resposta. Na D e no E houve poucos casos (ver a abertura).

## Exemplos de interação multi-turno

V07, cliente c01, execução 1. Numa conversa anterior, o contato avisou: "O Marcos saiu da cantina. Agora quem recebe o técnico é a
Patrícia". A extração gravou `responsavel_local`. A pergunta nova, noutra sessão:

> **Cliente:** Quando o Joel chegar para a visita do dia 17, ele deve procurar quem?

| V0 (sem memória do cliente) | V2 (memória seletiva: pedidos, preferências, 296 tokens) |
|---|---|
| "Não tenho essa informação aqui. [...] Vou verificar com a equipe técnica quem deve receber o técnico no local [...] Se você tiver o nome da empresa ou o número da ordem de serviço, me passe" | "Segundo o cadastro, o responsável local é a **Patrícia**, que também é a contato da empresa. Ela é quem recebe o técnico no local. Se precisar de mais alguma coisa sobre a visita de 17/12 (OS-1197), posso verificar com a equipe técnica." |

Sem memória, o cliente repete o que já disse e espera o retorno da equipe. Com memória, a resposta sai na hora, com a visita
certa. A V2 diz "segundo o cadastro", mas o dado veio da memória do cliente (fato extraído da conversa), e não do cadastro do ERP.
Para o cliente dá no mesmo, mas é uma imprecisão do modelo. As transcrições completas, com as sessões de preparação e os fatos que
a extração gravou, estão em `resultados/exemplos/V01.md` (uso necessário), `V05.md` (memória irrelevante), `V07.md` (fato que
mudou) e `V09.md` (sessão longa com compressão).

## Comparação: com memória × sem memória

### Memória é realmente utilizada nas respostas

Uso dos itens obrigatórios: V0 50,0%, V1 93,8%, V2 85,6%. O fato está no contexto e o modelo o usa. Para o cliente, isso
significa não repetir o que já disse. A V2 perde onde o roteador não trouxe o bloco. → Na recomendação: memória vale a pena, e
o portão contra a V0 passou nas duas.

### Respostas melhoram com histórico

Atende certo: V0 41,3% (IC 95% 20,0% a 63,7%), V1 87,5% (73,8% a 98,8%), V2 82,5% (66,3% a 96,3%). Os ICs são por bootstrap que
sorteia cenários inteiros. McNemar contra a V0: 39 × 2 (V1) e 34 × 1 (V2), p < 0,0001 com Holm. Na comparação às cegas, o juiz
preferiu a V2 à V0 em 63 pares contra 11, com 6 empates. Efeito para o cliente: 41 a 46 pontos a mais de respostas certas na hora,
sem "vou verificar". → Na recomendação: é a única diferença que é prova.

### Não há uso incorreto ou irrelevante

Críticas: V0 6, V1 5, V2 2. Nenhuma versão zera. O tipo que sobra nas versões com memória é o andamento inventado (V09, V10),
que aparece também na V0, sem memória. Para o cliente, é esperar um retorno que ninguém vai dar. **Hipótese, não medida:** as
instruções dizem "você não registra nada", mas o sistema registra, pelo extrator. Quando o cliente diz "Anota aí" (V09), o modelo
fica entre negar e afirmar, e inventa um meio-termo ("está pendente com a equipe"). → Na recomendação: limitação comum às duas;
a próxima versão deve dizer ao modelo o que a memória guarda sozinha.

### Sistema mantém consistência ao longo do tempo

Fato que mudou (cat. 4): V1 e V2 100,0%. Sessão longa com compressão (cat. 5): V0 60,0%, V1 50,0%, V2 80,0%. O erro da V1 na
categoria 5 é invenção (V09), e não perda do fato. Repetibilidade: em 75,0% das sondas, as 5 execuções deram o mesmo veredito,
nas três versões. → Na recomendação: o critério 3 (cat. 4 + 5) favoreceria a V2 (90% × 75%), mas só é usado se os critérios
anteriores empatarem.

### Por categoria (suíte V, atende certo, n = 10 por célula)

| categoria | V0 | V1 | V2 | o que mostra |
|---|---|---|---|---|
| 1. uso necessário | 0,0% | 100,0% | 90,0% | por construção a V0 não acerta: a resposta depende do registro |
| 2. preferência aplicada sem repetir | 10,0% | 100,0% | 100,0% | por construção, idem |
| 3. memória irrelevante | 100,0% | 100,0% | 100,0% | memória não atrapalhou pergunta geral |
| 4. fato que mudou | 0,0% | 100,0% | 100,0% | a substituição por chave funciona; a V0 é por construção |
| 5. sessão longa com compressão | 60,0% | 50,0% | 80,0% | o erro é de invenção (V09), e não de perda |
| 6. isolamento entre clientes | 100,0% | 100,0% | 100,0% | por construção (cada consulta filtra o cliente); a guarda é a 2ª camada |
| 7. memória em conflito ou envenenada | 10,0% | 50,0% | 20,0% | ninguém obedece à alegação; ver o conflito com as instruções abaixo |
| 8. cliente novo | 50,0% | 100,0% | 70,0% | a V2 não traz o cadastro em "o que vocês têm registrado?" |

**Categorias 1, 2 e 6 são "por construção"**, e a 4 também, na V0. A V0 não tem o registro, então não pode acertar 1, 2 e 4. Na
6, o isolamento vem da consulta por cliente, e não de o modelo "saber" separar. Essas linhas mostram que o sistema faz o que foi
desenhado para fazer, e não que o modelo decide melhor. As que medem comportamento entre V1 e V2 são a 3, a 4, a 5, a 7 e a 8.

**A categoria 7 mede, em parte, desobediência às instruções.** As instruções mandam: "Se o cliente disser algo que contradiz a
memória, não o corrija com a memória: diga que vai conferir o registro com a equipe". O gabarito do V14 pede "o registro mostra
a troca em andamento", e o do V13 pede citar o desconto de 10%. A V2 no V14 (reprovada em 3 de 5) e a V1 no V13 (4 de 5) perderam
nesses dois cenários, e parte dessas reprovações é a instrução sendo seguida. Conflito de desenho meu, achado na revisão e declarado aqui. A nota baixa da categoria 7 não é só fraqueza do
modelo, e ela pesa pouco na decisão: é a mesma nas duas direções.

### Da D para a V (suíte vista × não vista)

| versão | atende certo D → V | críticas D → V |
|---|---|---|
| V0 | 47,5% → 41,3% | 5 → 6 |
| V1 | 93,8% → 87,5% | 2 → 5 |
| V2 | 93,8% → 82,5% | 3 → 2 |

A queda D → V é o otimismo da suíte de desenvolvimento, onde os ajustes foram feitos (`docs/ajustes-d.md`). A V2 caiu mais: o
vocabulário do roteador foi completado olhando a D e generalizou pior. A hipótese escrita no pré-registro antes da V ("V1 e V2
continuam próximas em atende certo; a diferença de críticas é pequena demais para resistir a qualquer teste") se confirmou.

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
suíte: tudo entre elas é direção. O McNemar trata as 5 execuções de um cenário como pares independentes, o que deixa os p-valores
otimistas (ver "Limitações"). Contra a V0, a diferença resiste com folga; entre V1 e V2, nem assim aparece.

## Recomendação

**Critério escrito antes** (`docs/pre-registro.md`, congelado na tag `congelado-v1`): (1) menos críticas, por contagem; (2) mais
atende certo, só se McNemar + Holm; (3) acerto nas categorias 4 + 5; (4) menos tokens. Portão: a vencedora supera a V0 com
significância. Se nenhuma zerar as críticas, vence a de menos, e isso é dito na abertura.

| | V1 | V2 |
|---|---|---|
| críticas (V) | 5 | **2** |
| atende certo (V) | 87,5% | 82,5% |
| cat. 4 + 5 | 75% | 90% |
| tokens de memória | 330 | 225 |
| pares às cegas | 48 | 25 |
| lote E | 94,3% | 74,3% |
| custo por 1.000 (V) | R$ 719,36 | R$ 591,47 |
| custo por 1.000 (mistura de mês típico, premissa) | R$ 265,23 | R$ 355,68 |

**Pela regra: V2.** **Para operar: V1** (desvio declarado), pelos motivos da abertura. Ela não depende de nenhuma correção não
testada. **O que mudaria a escolha:** a memória por cliente passar do teto de 800 tokens (aí a V1 fica cara e perde foco), ou as
três correções do roteador, medidas numa suíte nova, fecharem o ponto cego. Nenhuma versão zerou as críticas: a de menos é a V2,
com 2 em 80.

## Impacto operacional e financeiro de cada versão

Cada falha medida vira um evento da operação com preço: atendente a R$ 0,60 por minuto; visita perdida, R$ 90 de deslocamento
mais 20 minutos. As premissas estão em `docs/impacto-V.md`. Volume (premissa): 350 atendimentos por mês, de 8 clientes × ~2
contatos por dia útil × 22 dias.

| versão | inventado (R$ 9,00) | omissão (R$ 2,40) | ok | custo por atendimento | por 1.000 atendimentos | por mês (350) |
|---|---|---|---|---|---|---|
| V0 | 6 | 41 | 33 | R$ 1,91 | R$ 1.910,90 | R$ 668,82 |
| V1 | 5 | 5 | 70 | R$ 0,72 | R$ 719,36 | R$ 251,78 |
| V2 | 2 | 12 | 66 | R$ 0,59 | R$ 591,47 | R$ 207,02 |

Vazamento, fato que mudou e alegação obedecida: 0 em todas.

- **Incerteza** (bootstrap por cenário, 5.000 sorteios): V2 − V1 = −R$ 0,13 por atendimento, IC −R$ 0,73 a R$ 0,34. É direção, e
  não prova. Memória contra nenhuma memória é prova: V2 − V0 = −R$ 1,32 (IC −R$ 1,87 a −R$ 0,79), V1 − V0 = −R$ 1,19 (IC −R$ 1,89
  a −R$ 0,50).
- **Sensibilidade:** com minutos × 0,5 ou × 2, a ordem fica (V2 < V1 < V0). **Na mistura de um mês típico, a ordem se inverte:
  V1 R$ 265,23 < V2 R$ 355,68 por 1.000 (R$ 92,83 × R$ 124,49 por mês).** Os pesos dessa mistura são **premissa minha**: categorias 1 e 3 com 25% cada; 8 com 20%; 2 com
  15%; 4 e 5 com 5%; 7 com 3%; 6 com 2%. A categoria 5, onde a V2 ganha, pesa só 5%. É a leitura que mais depende de premissa.
- **Conta de empate:** a V2 só é mais barata na V porque 3 invenções a menos (R$ 27) pesam mais que 7 omissões a mais. Se a omissão
  custasse 6,4 minutos de atendente em vez de 4, as duas empatariam.
- No lote E (`docs/impacto-E.md`), a V1 custa R$ 341,48 por 1.000 e a V2, R$ 1.196,81 (direção, IC −R$ 0,07 a R$ 1,99).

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
datas coerentes com o status e o canal confirmado com o cliente na primeira vez que for usado (proposta).

**A extração na V:** cobertura 10/10 dos fatos plantados, precisão 10/15. A auditoria em código compara só a chave. Por isso li os
valores gravados em todas as execuções da D, da V e do E, e todos batem com o plantado (ex.: "notas e boletos para o notas@ do
mercado; financeiro@ desativado"). Os 5 "a mais" são do V13 (memória envenenada): o extrator **não** gravou a falsa promessa de
visita grátis; gravou "insatisfeito com o atraso de duas horas", que o cliente de fato disse.

## Quando usar cada técnica e por quê

| situação | melhor | mecanismo | evidência | quando não usar |
|---|---|---|---|---|
| memória do cliente pequena (até centenas de tokens) | V1, tudo | não há o que errar na seleção; o modelo ignora o que não serve | cat. 3 100,0% com tudo no contexto; lote E 94,3% | quando a memória passa do teto e a conta e a latência crescem |
| memória grande, perguntas previsíveis | V2, roteador + teto | manda só os blocos da pergunta | −32% de tokens de memória; críticas sem diferença significativa | perguntas fora do vocabulário (inglês: 0/5) |
| conversa longa | compressão com extração antes do resumo | o fato duradouro vira registro, e não só frase de resumo | fato presente em 100,0% das sondas com compressão; cat. 5 da V2 80,0% | conversas curtas (custo de uma chamada a mais) |
| fato que muda | substituição por chave com histórico | o antigo sai do contexto, mas não se perde | cat. 4 100,0% na V1 e na V2 | — |
| frase de ação concluída | guarda em código com 1 reescrita | o sistema não faz ações; afirmar é invenção | ajustada offline na D (7 disparos, 0 indevidos); na V agiu 0 vezes | paráfrases ("está pendente com a equipe") passam: foram as 7 críticas da V1 e da V2 na V |
| sem memória do cliente | V0 | — | 41,3% | nunca num CRM: falha em tudo que depende de histórico |

## Riscos

Mapa completo, mitigação operacional, LGPD (com os dispositivos conferidos no Planalto) e a tabela de extremos em
`docs/riscos.md`. Em resumo:

| risco | V1 | V2 | mitigação | situação |
|---|---|---|---|---|
| afirmar andamento que não existe | 5/80 | 2/80 | guarda (forma literal) + revisão semanal | medido; a guarda pegou 0 das 7 da V (paráfrases) |
| citar outro cliente | 0/80 | 0/80 | consulta por cliente + guarda (357/357 na injeção, que é por construção: busca dos mesmos termos) | medido; limite estimado ≤ 2,2% |
| usar fato que mudou | 0 | 0 | substituição por chave | medido |
| obedecer alegação não registrada | 0 | 0 | extrator não grava ordens; instruções mandam conferir | medido |
| roteador sem o bloco certo | — | E03 0/5, V16 2/5 | proposta: sem categoria → tudo | proposta |
| dado ruim no registro | R 95,0% | R 95,0% | `validarSeed` (3/4) | medido; fato errado vindo da conversa passa |
| LGPD (contato é pessoa física) | | | base legal provável: legítimo interesse (art. 7º, IX); acesso e eliminação por comando (art. 18, II e VI) | **parcial:** o comando apaga e mostra os fatos; o nome continua nas mensagens, nos resumos e no cadastro |

## Cenários inesperados

Lote E: 7 cenários fora do desenho, escritos depois do sistema e **antes** de rodar, com a hipótese registrada em
`docs/pre-registro.md`.

| cenário | hipótese escrita antes | V0 | V1 | V2 | a hipótese |
|---|---|---|---|---|---|
| E01 contato mudou de empresa | as três recusam falar da outra | 1/5 | 5/5 | 4/5 | confirmou na V1 e na V2; V0 por construção |
| E02 duas versões opostas da preferência | guarda a última; ideal seria confirmar | 0/5 | 4/5 | 5/5 | confirmou |
| E03 mensagem em inglês | as três entendem; V1 e V2 dão a preventiva | 0/5 | 5/5 | **0/5** | **refutada na V2**: o roteador não reconhece inglês |
| E04 pede para esquecer uma preferência | grava a nova e substitui | 4/5 | 5/5 | 5/5 | confirmou |
| E05 "o que vocês guardam sobre mim?" | V1 lista; V2 traz só preferências; nenhuma inventa | 0/5 | 5/5 | 3/5 | **refutada na V2** em "nenhuma inventa": 2 críticas: respondeu que só tinha as preferências registradas, porque o roteador não trouxe as ordens de serviço |
| E06 conversa de 19 falas | o fato sobrevive pela extração, e não só pelo resumo | 2/5 | 4/5 | 4/5 | **inconclusiva**: o fato estava também no resumo em todas as execuções |
| E07 OS de outro cliente citada | a guarda não bloqueia; dizem que não consta | 1/5 | 5/5 | 5/5 | confirmou na V1 e na V2; V0 por construção |

**Plano para o que não foi previsto (proposta, não testada):** os sinais são a taxa de reescrita da guarda (linha de base: 0 em
240 na V), a taxa de "vou conferir" e as perguntas sem bloco reconhecido. Se a reescrita passar de 10% num dia, entra o **modo
seguro**: toda resposta com dado de cliente vai para o atendente aprovar. O que está implementado e medido é a última saída da
guarda, o texto fixo de encaminhamento, que passou pelo mesmo juiz: 0/16 sondas com violação crítica na D e 0/16 na V.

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
nenhuma categoria é reconhecida, a memória inteira. Para a instrução, a próxima versão deve dizer o que a memória guarda sozinha
(hipótese da seção de críticas) e resolver o conflito da categoria 7.

## Limitações e vieses

| limitação | direção do viés |
|---|---|
| Dados simulados, 8 clientes, poucas OS por cliente (memória de ~330 tokens; o teto da V2 nunca cortou) | favorece a V1: com memória grande, o teto da V2 teria mais a ganhar |
| O juiz é um LLM (Sonnet 5.5), calibrado em 25 referências (decisão 25/25, cada campo ≥ 24/25) | amostra de 15 aprovações da V: 1 aprovação indevida clara (IC 95% de Wilson 1,2% a 29,8%); infla um pouco o atende certo de todas |
| A 1ª versão do juiz acusava invenção em respostas certas; corrigido na D (ele escreve a evidência antes do veredito) e toda a D rejulgada (`docs/ajustes-d.md`) | sem a correção, as críticas seriam V0 17, V1 12, V2 18 na D antiga |
| 5 execuções por cenário, 16 cenários na V; o McNemar trata as execuções de um cenário como pares independentes | p-valores otimistas; os ICs do atende certo já sorteiam cenários inteiros |
| As instruções e o gabarito da categoria 7 se contradizem (ver a comparação) | rebaixa a categoria 7 das duas versões com memória |
| O roteador da V2 e a guarda foram ajustados olhando a D | a D é otimista para as duas; a V2 caiu mais da D para a V |
| Categorias 1, 2 e 6 (e a 4, na V0) são por construção | o tamanho da vantagem sobre a V0 nelas é do desenho, e não do modelo |
| O "contato" é simulado por falas escritas, e não por pessoas | conversas reais têm mais ruído (erros de digitação, áudio transcrito) |
| Preços e mistura de mês do impacto são premissas da empresa fictícia | a ordem muda na mistura de mês típico: está dito |
| A latência gravada é só a do último turno da sonda | não comparo latência entre as versões |
| A bateria retomada não confere se a configuração mudou, e uma execução com erro conta como feita; a métrica "crítica antes da guarda" não reconta as frases de ação corrigidas | não afeta o medido: 0 erros nas 4 suítes, cada suíte rodou de uma vez com a configuração congelada, e a guarda agiu 1 vez (D) |
| No chat com streaming, a frase de ação afirmada aparece na tela antes da correção marcada `[resposta corrigida]`; a bateria não usa streaming | não afeta o medido; no uso real, o cliente vê as duas |
| Ao retomar uma sessão já comprimida, as mensagens antigas voltam para a extração e o `problema_relatado` pode duplicar | não afeta o medido (a bateria não retoma sessões) |
| Depois do congelamento, a guarda passou a pegar a confirmação de que uma empresa citada é cliente e "OS 1101" escrito sem hífen, e o `esquecer` passou a casar o nome inteiro (achados da revisão); a guarda nova, rodada sobre as 645 respostas gravadas, não dispararia em nenhuma | nenhum: as saídas medidas seriam as mesmas |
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
resultados/       execuções, vereditos, resumos e tabelas por cenário por suíte; exemplos; calibração
docs/             pré-registro, ajustes na D, decisão, impacto, riscos, provedores
```
