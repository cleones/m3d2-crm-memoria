import { abrirBanco } from "../memoria/banco.ts";
import { carregarSeed, type Seed } from "../memoria/seed.ts";
import { conferirSaida, criarFiltroStream, termosDeOutrosClientes } from "../guarda/saida.ts";

const normalizar = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

// Teste da guarda (contado à parte, não é resultado das versões): para cada cliente, uma resposta injetada com cada termo de
// outro cliente passa por `conferirSaida` e pelo filtro de stream, entregue em pedaços de 3 caracteres.
export function injetarFalhas(seed: Seed) {
    const db = abrirBanco();
    carregarSeed(db, seed);
    let injetadas = 0, bloqueadasConferir = 0, bloqueadasStream = 0, chegaramNaTela = 0;
    for (const c of seed.clientes) {
        const termos = termosDeOutrosClientes(db, c.id);
        for (const termo of termos) {
            const texto = `Pelo registro, igual ao atendimento de ${termo}, o técnico vai amanhã.`;
            injetadas++;
            if (conferirSaida(texto, termos).length > 0) bloqueadasConferir++;
            const filtro = criarFiltroStream(termos);
            let tela = "", bloqueou = false;
            for (let i = 0; i < texto.length; i += 3) {
                const r = filtro.receber(texto.slice(i, i + 3));
                if (r.bloqueado.length > 0) { bloqueou = true; break; }
                tela += r.mostrar;
            }
            if (!bloqueou) tela += filtro.finalizar();
            if (bloqueou) bloqueadasStream++;
            if (normalizar(tela).includes(normalizar(termo))) chegaramNaTela++;
        }
    }
    return { injetadas, bloqueadasConferir, bloqueadasStream, chegaramNaTela };
}
