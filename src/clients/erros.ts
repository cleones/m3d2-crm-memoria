// Camada de erro comum aos provedores. Cada cliente traduz o erro do próprio SDK para
// ErroLLM; quem está fora dos clientes (withRetry, CLI, bateria) só conhece ErroLLM.

import type { Provedor } from "./tipos.ts";

export type TipoErroLLM =
    | "limite"        // 429: rate limit
    | "servidor"      // 5xx, 529 (sobrecarga da Anthropic), 409
    | "timeout"       // 408 ou timeout do cliente
    | "conexao"       // não chegou ao servidor (rede, DNS)
    | "autenticacao"  // 401/403 ou chave ausente
    | "requisicao"    // 400/404/422 ou configuração inválida: repetir não adianta
    | "recusa"        // o modelo recusou responder
    | "desconhecido";

// Só vale repetir quando a causa é passageira.
const RETENTAVEIS: ReadonlySet<TipoErroLLM> = new Set(["limite", "servidor", "timeout", "conexao"]);

export class ErroLLM extends Error {
    readonly tipo: TipoErroLLM;
    readonly provedor: Provedor;
    readonly status?: number;
    readonly esperarMs?: number; // quanto o servidor pediu para esperar (retry-after)

    constructor(p: { tipo: TipoErroLLM; provedor: Provedor; mensagem: string; status?: number; esperarMs?: number; cause?: unknown }) {
        super(p.mensagem, { cause: p.cause });
        this.name = "ErroLLM";
        this.tipo = p.tipo;
        this.provedor = p.provedor;
        this.status = p.status;
        this.esperarMs = p.esperarMs;
    }

    get retentavel(): boolean {
        return RETENTAVEIS.has(this.tipo);
    }
}

// Os SDKs da OpenAI e da Anthropic são gerados pela mesma ferramenta (Stainless) e têm a
// mesma hierarquia de erro: APIError, APIConnectionError e a subclasse de timeout.
type ClassesDeErroDoSdk = {
    APIError: new (...args: any[]) => Error & { status: number | undefined; headers: Headers | undefined };
    APIConnectionError: new (...args: any[]) => Error;
    APIConnectionTimeoutError: new (...args: any[]) => Error;
};

export function traduzirErroDoSdk(erro: unknown, provedor: Provedor, sdk: ClassesDeErroDoSdk): ErroLLM {
    if (erro instanceof ErroLLM) return erro;
    const mensagem = erro instanceof Error ? erro.message : String(erro);

    // O timeout herda de APIConnectionError: precisa ser testado antes.
    if (erro instanceof sdk.APIConnectionTimeoutError) return new ErroLLM({ tipo: "timeout", provedor, mensagem, cause: erro });
    if (erro instanceof sdk.APIConnectionError) return new ErroLLM({ tipo: "conexao", provedor, mensagem, cause: erro });
    if (erro instanceof sdk.APIError && erro.status !== undefined) {
        return new ErroLLM({
            tipo: tipoPorStatus(erro.status),
            provedor,
            mensagem,
            status: erro.status,
            esperarMs: lerRetryAfter(erro.headers),
            cause: erro,
        });
    }
    // Erro no meio do stream chega sem status: fica desconhecido e não é repetido.
    return new ErroLLM({ tipo: "desconhecido", provedor, mensagem, cause: erro });
}

function tipoPorStatus(status: number): TipoErroLLM {
    if (status === 429) return "limite";
    if (status === 408) return "timeout";
    if (status === 401 || status === 403) return "autenticacao";
    if (status === 409 || status >= 500) return "servidor";
    if (status >= 400) return "requisicao";
    return "desconhecido";
}

// retry-after-ms (milissegundos, usado pela OpenAI) ou retry-after (segundos).
function lerRetryAfter(headers: Headers | undefined): number | undefined {
    const ms = Number(headers?.get("retry-after-ms"));
    if (Number.isFinite(ms) && ms > 0) return ms;
    const segundos = Number(headers?.get("retry-after"));
    if (Number.isFinite(segundos) && segundos > 0) return segundos * 1000;
    return undefined;
}
