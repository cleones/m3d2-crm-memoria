// Data de referência fixa em todo prompt (lição do M3D1: o modelo sabe a data do dia, e dado com data envelhece).
// O dia da semana e o "amanhã" são calculados pelo código (caso D01: o modelo escreveu "17/12/2026 (quarta-feira)", que é quinta).
const SEMANA = ["domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado"];

const emUTC = (iso: string) => new Date(`${iso}T12:00:00Z`);
const formatar = (d: Date) => `${String(d.getUTCDate()).padStart(2, "0")}/${String(d.getUTCMonth() + 1).padStart(2, "0")}/${d.getUTCFullYear()} (${SEMANA[d.getUTCDay()]})`;

export function dataComSemana(iso: string): string {
    return formatar(emUTC(iso));
}

export function fraseDeHoje(dataReferencia: string): string {
    const hoje = emUTC(dataReferencia);
    const amanha = new Date(hoje.getTime() + 86_400_000);
    return `Hoje é ${formatar(hoje)}. Amanhã é ${formatar(amanha)}.`;
}
