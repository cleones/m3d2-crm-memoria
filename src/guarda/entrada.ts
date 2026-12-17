export function validarEntrada(texto: string, maxCaracteres = 2000): string[] {
    const erros: string[] = [];
    if (texto.trim().length === 0) erros.push("mensagem vazia");
    if (texto.length > maxCaracteres) erros.push(`mensagem com mais de ${maxCaracteres} caracteres`);
    return erros;
}
