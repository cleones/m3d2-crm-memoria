import type { Mensagem } from "../clients/tipos.ts";

// Estimativa da aula: ~3 caracteres por token (português). Serve para decidir quando comprimir, não para cobrar.
export function estimarTokensTexto(texto: string): number {
    return Math.ceil(texto.length / 3);
}

export function estimarTokens(mensagens: Mensagem[]): number {
    return mensagens.reduce((total, m) => total + estimarTokensTexto(m.content), 0);
}

// A janela não descarta nada por conta própria: o que sai dela sai pela compressão, que extrai os fatos antes.
export class Janela {
    private historico: Mensagem[];
    private readonly maxMensagens: number;

    constructor(historico: Mensagem[], maxMensagens = 40) {
        this.historico = [...historico];
        this.maxMensagens = maxMensagens;
    }

    adicionar(m: Mensagem): void {
        this.historico.push(m);
    }

    removerUltima(): void {
        this.historico.pop();
    }

    mensagens(): Mensagem[] {
        return [...this.historico];
    }

    passouDoLimite(): boolean {
        return this.historico.length > this.maxMensagens;
    }

    manterAPartirDe(indice: number): Mensagem[] {
        const saindo = this.historico.slice(0, indice);
        this.historico = this.historico.slice(indice);
        return saindo;
    }
}
