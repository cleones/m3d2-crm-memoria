import { spawn } from "node:child_process";
import { tmpdir } from "node:os";
import { createInterface } from "node:readline";
import { ErroLLM, type TipoErroLLM } from "./erros.ts";
import type { Mensagem, Opcoes, RespostaLLM } from "./tipos.ts";

// Chama o Claude pelo Claude Code em modo não interativo (`claude -p`), usando a assinatura
// logada no CLI em vez de créditos de API. Só para uso pessoal ou estudo: cada chamada abre
// um processo novo (mais lento que a API) e consome o limite da assinatura.

export async function responderCli(mensagens: Mensagem[], opcoes: Opcoes = {}): Promise<RespostaLLM> {
    const inicio = Date.now();
    const { filho, fim, stderr } = abrirClaude(mensagens, opcoes, ["--output-format", "json"]);
    let saida = "";
    filho.stdout.on("data", (parte) => (saida += parte));

    const codigo = await fim;
    if (codigo !== 0) throw erroDoCli(`claude -p saiu com código ${codigo}: ${stderr() || saida}`);

    let resultado: any;
    try {
        resultado = JSON.parse(saida);
    } catch {
        throw erroDoCli(`claude -p devolveu algo que não é JSON: ${saida.slice(0, 200)}`);
    }
    if (resultado.is_error) throw erroDoCli(`claude -p devolveu erro: ${resultado.result}`);
    return {
        texto: String(resultado.result ?? ""),
        ...lerUsoCli(resultado),
        modelo: modeloCli(opcoes),
        latenciaMs: Date.now() - inicio,
    };
}

export async function* responderCliStream(mensagens: Mensagem[], opcoes: Opcoes = {}): AsyncGenerator<string> {
    // stream-json: um JSON por linha; --verbose é obrigatório com ele e
    // --include-partial-messages manda o texto em pedaços.
    const { filho, fim, stderr } = abrirClaude(mensagens, opcoes, [
        "--output-format", "stream-json", "--verbose", "--include-partial-messages",
    ]);
    try {
        for await (const linha of createInterface({ input: filho.stdout })) {
            if (!linha.trim()) continue;
            const msg = JSON.parse(linha);
            if (msg.type === "stream_event" && msg.event?.type === "content_block_delta" && msg.event.delta?.type === "text_delta") {
                yield msg.event.delta.text;
            }
            if (msg.type === "result" && msg.is_error) throw erroDoCli(`claude -p devolveu erro: ${msg.result}`);
        }
        const codigo = await fim;
        if (codigo !== 0) throw erroDoCli(`claude -p saiu com código ${codigo}: ${stderr()}`);
    } finally {
        if (filho.exitCode === null) filho.kill(); // quem chamou parou no meio: não deixar processo órfão
    }
}

// O `claude -p` liga o prompt caching sozinho: quase toda a entrada vem em cache_creation_input_tokens
// (no smoke, 2 em input_tokens e 572 em cache). Ler só input_tokens subestimaria o custo em ~300×.
// Os tokens de cache entram pelo preço cheio: a API (com que o custo é comparado) não usa cache aqui.
export function lerUsoCli(resultado: any): { tokensEntrada: number; tokensSaida: number } {
    const u = resultado?.usage ?? {};
    const n = (v: unknown) => Number(v ?? 0) || 0;
    return {
        tokensEntrada: n(u.input_tokens) + n(u.cache_creation_input_tokens) + n(u.cache_read_input_tokens),
        tokensSaida: n(u.output_tokens),
    };
}

function modeloCli(opcoes: Opcoes): string {
    return opcoes.modelo ?? (process.env.CLAUDE_CLI_MODEL || "claude-haiku-5-5");
}

function abrirClaude(mensagens: Mensagem[], opcoes: Opcoes, formato: string[]) {
    const args = [
        "-p", ...formato,
        "--model", modeloCli(opcoes),
        "--system-prompt", opcoes.system ?? "Você é um assistente prestativo.",
        "--tools", "",               // sem ferramentas: só texto, como na API
        "--setting-sources", "",     // não carrega settings, hooks nem CLAUDE.md
        "--strict-mcp-config",       // não sobe servidores MCP
        "--no-session-persistence",  // não grava a conversa no histórico do Claude Code
    ];
    // Sem ANTHROPIC_API_KEY no ambiente do filho, o CLI usa a assinatura (e não cobra da API).
    const env = { ...process.env };
    delete env.ANTHROPIC_API_KEY;

    const filho = spawn("claude", args, { cwd: tmpdir(), env });
    filho.stdin.end(montarPrompt(mensagens)); // via stdin: sem limite de tamanho de argumento

    let erroTexto = "";
    filho.stderr.on("data", (parte) => (erroTexto += parte));

    const fim = new Promise<number | null>((resolve, reject) => {
        filho.on("error", (e) => reject(new ErroLLM({
            tipo: "requisicao", provedor: "claude-cli", mensagem: `não consegui rodar o claude: ${e.message}`, cause: e,
        })));
        filho.on("close", resolve);
    });
    fim.catch(() => {}); // tratado por quem der await; evita rejeição solta
    return { filho, fim, stderr: () => erroTexto };
}

// O `claude -p` recebe um texto só: o histórico vira transcrição.
function montarPrompt(mensagens: Mensagem[]): string {
    const ultima = mensagens.at(-1);
    if (!ultima || ultima.role !== "user") throw new Error("A última mensagem precisa ser do usuário.");
    const historico = mensagens.slice(0, -1);
    if (historico.length === 0) return ultima.content;
    const transcricao = historico.map((m) => `${m.role === "user" ? "Cliente" : "Assistente"}: ${m.content}`).join("\n");
    return `Histórico da conversa até aqui:\n${transcricao}\n\nNova mensagem do cliente:\n${ultima.content}`;
}

// O CLI não tem classe de erro nem status HTTP: classificação por padrão de texto (heurística).
const PADROES_DO_CLI: [RegExp, TipoErroLLM][] = [
    [/\b429\b|rate.?limit|usage limit/i, "limite"],
    [/\b5\d\d\b|overloaded|internal server error/i, "servidor"],
    [/timed? ?out|timeout/i, "timeout"],
    [/ECONNRESET|ENOTFOUND|ECONNREFUSED|network/i, "conexao"],
    [/\b40[13]\b|not logged in|invalid api key|authentication/i, "autenticacao"],
];

function erroDoCli(mensagem: string): ErroLLM {
    const tipo = PADROES_DO_CLI.find(([padrao]) => padrao.test(mensagem))?.[1] ?? "desconhecido";
    return new ErroLLM({ tipo, provedor: "claude-cli", mensagem });
}
