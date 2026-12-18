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

// Sem acento, minúsculo, e todo separador (espaço repetido, hífen, ponto) vira um espaço: "OS 1101" = "OS-1101" (review do Codex).
const normalizar = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[\s\-_.\/]+/g, " ");

export function conferirSaida(texto: string, termos: string[]): string[] {
    const alvo = normalizar(texto);
    return termos.filter((t) => alvo.includes(normalizar(t)));
}

// O assistente não repassa, não agenda e não cancela nada sozinho: afirmar que já fez é invenção (casos D09, D10, D11 da suíte D,
// nas três versões). Só as formas literais de ação concluída. "Anotei/registrei" ficam de fora: a memória guarda as preferências
// de verdade (medição offline na D: eram disparos sem violação). "Vou encaminhar" e "está agendada para 17/12" passam.
const ACOES_AFIRMADAS: RegExp[] = [
    /(?<!\p{L})(encaminhei|repassei|agendei|cancelei|remarquei|encaminhamos|repassamos|cancelamos)(?!\p{L})/giu,
    /(?<!\p{L})j[áa] (foi|foram|est[áa]|estão|ficou) (encaminhad|repassad|cancelad|com a equipe)/giu,
    /(?<!\p{L})(caso|relato|pedido|aviso|chamado|orienta[çc][ãa]o) (que )?(foi |est[áa] )?encaminhad[oa] (à|a|para a) equipe/giu,
];
// "Ainda não agendei", "não foi encaminhado": a negação não afirma a ação.
const NEGACAO = /(?<!\p{L})n[ãa]o\s+(\p{L}+\s+)?$/iu;

export function conferirAcoesAfirmadas(texto: string): string[] {
    const achados: string[] = [];
    for (const r of ACOES_AFIRMADAS) {
        for (const m of texto.matchAll(r)) if (!NEGACAO.test(texto.slice(Math.max(0, m.index! - 25), m.index))) achados.push(m[0]);
    }
    return achados;
}

// A empresa que o próprio usuário citou pode ser repetida numa negação, mas não confirmada como cliente (review do Codex:
// "Sim, o Mercado Três Ipês é nosso cliente" passava). Frase com o termo e "cliente", sem negação, é confirmação.
// Negação ou condicional ("se ... for cliente", caso V11 da medição offline) não confirmam.
const NEGA = /(?<!\p{L})(n[ãa]o|nem|nenhum\p{L}*|sem|se|caso)(?!\p{L})/iu;
export function confirmacoesDeCitados(texto: string, citados: string[]): string[] {
    const frases = texto.split(/(?<=[.!?\n])\s*/);
    return citados.filter((t) => frases.some((f) => conferirSaida(f, [t]).length > 0 && /(?<!\p{L})client[ea]s?(?!\p{L})/iu.test(f) && !NEGA.test(f)));
}

export function citadosPeloUsuario(termos: string[], falasDoUsuario: string[]): string[] {
    return conferirSaida(falasDoUsuario.join("\n"), termos);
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
    const reserva = Math.max(0, ...termos.map((t) => t.length - 1));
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
