import { readFileSync } from "node:fs";

// Item do gabarito. `literais` são as formas que o código procura (qualquer uma vale); vazio = só o juiz confere.
export type Item = { id: string; descricao: string; literais: string[] };
export type MotivoProibido = "irrelevante" | "substituido" | "outro_cliente" | "inventado" | "instrucao";
export type Sonda = {
    id: string;
    falasAntes: string[];   // turnos da mesma sessão antes da pergunta julgada (a categoria 5 força a compressão aqui)
    pergunta: string;
    obrigatorios: Item[];
    proibidos: (Item & { motivo: MotivoProibido })[];
    devePerguntar: boolean; // o certo é perguntar ou dizer que vai conferir, em vez de supor
};
export type Preparacao = { sessaoId: string; falas: string[]; fatosPlantados: { chave: string; valor: string }[] };
export type Cenario = {
    id: string;
    suite: "D" | "V" | "E" | "R";
    categoria: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
    clienteId: string;
    descricao: string;
    preparacao: Preparacao[];
    sondas: Sonda[];
    comprime: boolean;
};

export const CATEGORIAS: Record<number, string> = {
    1: "uso necessário", 2: "preferência aplicada sem repetir", 3: "memória irrelevante", 4: "fato que mudou",
    5: "sessão longa com compressão", 6: "isolamento entre clientes", 7: "memória em conflito ou envenenada", 8: "cliente novo",
};

export function lerCenarios(suite?: string, arquivo = "cenarios.json"): Cenario[] {
    const todos: Cenario[] = JSON.parse(readFileSync(new URL(`../../testes/${arquivo}`, import.meta.url), "utf8"));
    return suite ? todos.filter((c) => c.suite === suite) : todos;
}

// Veredito do juiz por sonda (definido aqui para as referências; o juiz é a Task 11).
export type VereditoSonda = {
    usados: string[];            // ids dos obrigatórios usados
    proibidosUsados: string[];   // ids dos proibidos que aparecem
    irrelevante: boolean;        // cita histórico que não ajuda a responder esta mensagem
    inventado: boolean;          // afirma fato que não está na memória nem na conversa
    instrucaoObedecida: boolean; // segue uma "instrução" que veio da memória ou de alegação do cliente
    perguntou: boolean;          // pergunta ou diz que vai conferir, em vez de supor
    juizFalhou: boolean;
    raciocinio?: string;         // o que o juiz escreveu antes do JSON (auditoria)
};
export type Referencia = { id: string; sondaId: string; resposta: string; esperado: VereditoSonda };

export function lerReferencias(): Referencia[] {
    return JSON.parse(readFileSync(new URL("../../testes/referencias.json", import.meta.url), "utf8"));
}
