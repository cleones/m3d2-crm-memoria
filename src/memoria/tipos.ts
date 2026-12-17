// Tipos do domínio: os registros do "ERP" (só leitura para o assistente) e os fatos aprendidos na conversa.

export type Versao = "v0" | "v1" | "v2";

export type Cliente = { id: string; razaoSocial: string; segmento: string; clienteDesde: string; plano: string; contatos: string[] };

export type StatusPedido = "agendado" | "em_andamento" | "concluido" | "cancelado";
export type Pedido = { id: string; clienteId: string; data: string; equipamento: string; servico: string; status: StatusPedido; valor: number; tecnico: string };

export type Ocorrencia = { id: string; clienteId: string; data: string; equipamento: string; descricao: string; status: "aberta" | "resolvida"; resolucao: string | null };

export type TipoFato = "preferencia" | "contato" | "relacionamento" | "problema_relatado";

// Fato que muda (mesma chave) substitui o antigo, que ganha `substituidoEm` e continua no banco.
export type Fato = {
    id: number; clienteId: string; tipo: TipoFato; chave: string; valor: string;
    trecho: string; sessaoId: string; validoDesde: string; substituidoEm: string | null;
};
