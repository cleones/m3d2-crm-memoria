# Provedores de LLM

O atendimento não conhece SDK nenhum: ele chama `responder` e `responderStream` (`src/clients/llm.ts`),
e a variável `LLM_PROVEDOR` escolhe quem responde. Trocar de provedor é trocar o `.env.local`, sem mexer no código.

| `LLM_PROVEDOR` | O que usa | Variáveis | Custo | Limites e cuidados |
|---|---|---|---|---|
| `claude` (padrão) | API da Anthropic | `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL` (padrão `claude-haiku-5-5`) | por token (Haiku 5.5: US$ 0,10 por milhão de tokens de entrada e US$ 0,50 de saída) | rate limit da conta; o 429 é repetido respeitando o `retry-after` |
| `openai` | API da OpenAI ou qualquer endpoint compatível | `OPENAI_API_KEY`, `OPENAI_MODEL` (padrão `gpt-4o-mini`), `OPENAI_BASE_URL` (opcional) | por token, conforme o provedor | o mesmo cliente serve Gemini, Groq ou Ollama trocando o `OPENAI_BASE_URL` |
| `openai` + Gemini | Gemini pelo endpoint compatível da Google | `OPENAI_BASE_URL=https://generativelanguage.googleapis.com/v1beta/openai/`, chave do Google AI Studio em `OPENAI_API_KEY`, `OPENAI_MODEL=gemini-2.5-flash` | tem camada gratuita | a camada gratuita aceita poucas requisições por minuto e devolve 503 em horário de pico (o retry repete) |
| `claude-cli` | `claude -p` (Claude Code em modo não interativo) pela assinatura | `CLAUDE_CLI_MODEL` (padrão `claude-haiku-5-5`); precisa estar logado no Claude Code | sai da assinatura, não de crédito de API | **só para uso pessoal ou estudo**; cada chamada abre um processo (mais lento) e consome o limite da assinatura |

## Como trocar

1. `cp .env.example .env.local`
2. Preencha o bloco do provedor e ajuste `LLM_PROVEDOR`.
3. `npm run chat -- --versao v3 --usuario u01`. O cabeçalho do chat mostra o provedor e o modelo em uso.

Sem a chave do provedor escolhido, o chat avisa qual variável configurar e encerra (sem stack trace).

## O que é igual em todos

- **Erros:** cada cliente traduz o erro do próprio SDK para `ErroLLM` (`src/clients/erros.ts`), com o tipo
  (`limite`, `servidor`, `timeout`, `conexao`, `autenticacao`, `requisicao`, `recusa`, `desconhecido`) e se vale repetir.
- **Retry numa camada só:** os SDKs rodam com `maxRetries: 0` e quem repete é o `withRetry` (3 tentativas, backoff
  exponencial com jitter, obedece ao `retry-after`). Com as duas camadas ligadas, um erro viraria até 9 chamadas.
- **Streaming:** os três fazem stream. Uma falha antes do 1º pedaço é repetida; depois dele, não (repetir duplicaria o texto).

## O que cada um não suporta

- `claude-cli`: o system prompt substitui o do Claude Code e as ferramentas ficam desligadas (`--tools ""`), para o
  comportamento ficar próximo ao da API. O CLI liga o prompt caching sozinho e informa quase toda a entrada em
  `cache_creation_input_tokens`; o cliente soma `input` + cache de criação + cache de leitura, e o custo da API é
  estimado sobre esse total (sem desconto de cache). O histórico multi-turno vira uma transcrição numa mensagem só,
  e não uma lista de mensagens como na API: é igual para as três versões, então não mexe na comparação.
- Sem `temperature` em nenhum caminho: o experimento usa o padrão do modelo.
- `openai` com outros endpoints: o nome do modelo e os limites dependem do provedor.

## O que o relatório usou

**A bateria do relatório usou só `claude-cli` + `claude-haiku-5-5`** (o Haiku 5.5 pela assinatura, via `claude -p`), para
as três versões serem comparadas no mesmo modelo e pelo mesmo caminho. O juiz é sempre um Claude (`JUIZ_MODELO`, padrão
`claude-sonnet-5-5`); `JUIZ_PROVEDOR` escolhe a API (`claude`) ou a assinatura (`claude-cli`), e o relatório também usou
`claude-cli`. O custo por versão em US$ é o que a **API** cobraria pelos mesmos tokens (preços em `src/avaliacao/custo.ts`),
não o que se pagou. Dos outros provedores, o `openai` foi testado com o SDK real contra um servidor local (`testes/unit/openai.test.ts`), sem chave; nenhum dos dois rodou contra a API real (`resultados/smoke-provedores.md`).
