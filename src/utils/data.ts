// Data de referência fixa em todo prompt (lição do M3D1: o modelo sabe a data do dia, e dado com data envelhece).
export function fraseDeHoje(dataReferencia: string): string {
    const [ano, mes, dia] = dataReferencia.split("-");
    return `Hoje é ${dia}/${mes}/${ano}.`;
}
