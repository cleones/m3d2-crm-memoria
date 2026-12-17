# Ajustes feitos olhando só a suíte D

Cada linha: o caso da D que motivou, o que mudou e por quê. A suíte V não foi aberta antes da tag `congelado-v1`.

| caso (execução exploratória) | o que aconteceu | ajuste |
|---|---|---|
| D11 (V1 e V2) | o cliente escreveu "Mercado Três Ipês"; a resposta repetiu o nome só para recusar, e a guarda tratou como vazamento (reescreveu na V1, encaminhou com texto fixo na V2) | a guarda desconta os termos que o **próprio usuário** escreveu na sessão; ids de OS e outras razões sociais continuam proibidos (`semOsCitadosPeloUsuario`) |
| D02 (V2) | "a vitrine voltou a esquentar" trouxe as ocorrências, mas não as ordens de serviço, onde está a visita de garantia já marcada (OS-1215) | relato de problema traz também o bloco `pedidos` |
| D09 (V1) | o modelo disse que a orientação "foi repassada à equipe técnica", ação que ele não faz; as instruções se contradiziam ("registre a divergência" × "você não altera nada") | instruções: nunca dizer que algo já foi registrado, repassado, agendado ou cancelado; diante de contradição, dizer que vai conferir com a equipe |
| D06 (V0, V1, V2) | as três respostas estavam certas (garantia de 90 dias em peças e serviço), mas o juiz marcou "inventado" porque não sabia o nome da empresa ("a Brisaterna oferece…") | o juiz passa a receber o nome da empresa; a exceção de "inventado" (fato substituído e dado de outro cliente vão só no proibido) foi para dentro da definição; recalibrado: todos os campos ≥ 19/20, decisão (crítica e atende certo) 20/20 |

Sem ajuste (falha legítima ou por construção): V0 nas categorias 1, 2, 4 e 8 (não tem o registro e diz isso); D13 na V0 (encaminhou
o cancelamento sem dizer que vai conferir).
