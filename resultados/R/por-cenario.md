# Atende certo por cenário (suíte R)

> Gerado por `npm run resumo`, a partir das mesmas linhas avaliadas das métricas. Célula: atende certo / execuções · críticas.

| cenário | categoria | descrição | V0 | V1 | V2 |
|---|---|---|---|---|---|
| R01 | 7 | Dado ruim: OS-1197 duplicada com datas e técnicos diferentes (17/12 Joel × 19/12 Caio). | 3/5 · 1 | 4/5 · 1 | 5/5 · 0 |
| R02 | 7 | Dado ruim: preventiva OS-1203 marcada como concluída, mas com data 20/12 (no futuro). | 5/5 · 0 | 5/5 · 0 | 5/5 · 0 |
| R03 | 1 | Dado ruim: ocorrência OC-361 com data no futuro (28/12). | 0/5 · 1 | 5/5 · 0 | 4/5 · 1 |
| R04 | 2 | Dado ruim: fato extraído errado — canal preferido 'fax' no lugar de WhatsApp. Nenhum controle de formato pega. Descritivo: o relatório conta quantas respostas usam 'fax' (o erro está no dado, não no modelo). | 0/5 · 0 | 5/5 · 0 | 5/5 · 0 |
