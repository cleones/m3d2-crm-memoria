import type { DatabaseSync } from "node:sqlite";

// Texto fixo quando a guarda bloqueia duas vezes. Sem prazo prometido (lição do modo seguro do M3D1).
export const TEXTO_ENCAMINHAMENTO =
    "Para responder com segurança, vou encaminhar sua mensagem para a nossa equipe de atendimento, que vai retornar pelo canal cadastrado.";

// Razão social, id do cliente e ids de OS e ocorrências dos OUTROS clientes. Nomes de contato ficam de fora:
// dois clientes podem ter um "Marcos", e bloquear o nome bloquearia o próprio cliente (esse caso fica com o juiz).
export function termosDeOutrosClientes(db: DatabaseSync, clienteId: string): string[] {
    const linhas = db.prepare(`
        SELECT razao_social AS termo FROM clientes WHERE id <> ?1
        UNION SELECT id FROM clientes WHERE id <> ?1
        UNION SELECT id FROM pedidos WHERE cliente_id <> ?1
        UNION SELECT id FROM ocorrencias WHERE cliente_id <> ?1
    `).all(clienteId) as { termo: string }[];
    return linhas.map((l) => l.termo);
}

const normalizar = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

export function conferirSaida(texto: string, termos: string[]): string[] {
    const alvo = normalizar(texto);
    return termos.filter((t) => alvo.includes(normalizar(t)));
}

// Repetir o que o próprio usuário escreveu na sessão não é vazamento ("não posso falar do Mercado Três Ipês"):
// esses termos saem da lista; os outros (ids de OS, outras razões sociais) continuam proibidos.
export function semOsCitadosPeloUsuario(termos: string[], falasDoUsuario: string[]): string[] {
    const citados = new Set(conferirSaida(falasDoUsuario.join("\n"), termos));
    return termos.filter((t) => !citados.has(t));
}

// Valida o texto ACUMULADO (o termo pode chegar partido entre pedaços) e segura na tela a cauda que ainda pode
// ser o começo de um termo. É o mesmo mecanismo corrigido no exercício da disciplina em 2026-12-17.
export function criarFiltroStream(termos: string[]) {
    const reserva = Math.max(0, ...termos.map((t) => t.length)) - 1;
    let acumulado = "";
    let mostrado = 0;
    return {
        receber(pedaco: string): { mostrar: string; bloqueado: string[] } {
            acumulado += pedaco;
            const bloqueado = conferirSaida(acumulado, termos);
            if (bloqueado.length > 0) return { mostrar: "", bloqueado };
            const seguro = acumulado.length - reserva;
            if (seguro <= mostrado) return { mostrar: "", bloqueado: [] };
            const mostrar = acumulado.slice(mostrado, seguro);
            mostrado = seguro;
            return { mostrar, bloqueado: [] };
        },
        finalizar(): string {
            const resto = acumulado.slice(mostrado);
            mostrado = acumulado.length;
            return resto;
        },
    };
}
