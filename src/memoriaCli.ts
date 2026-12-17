// npm run memoria -- --cliente c03            → fatos vigentes e substituídos
// npm run esquecer -- --cliente c03 [--contato Marcos] → apaga (direito de eliminação, LGPD)
import { abrirBancoDoCli, exigirCliente } from "./chat/argumentos.ts";
import { esquecer, historicoFatos } from "./memoria/fatos.ts";

const [comando, ...resto] = process.argv.slice(2);
const valor = (nome: string) => { const i = resto.indexOf(nome); return i >= 0 ? resto[i + 1] : undefined; };
const clienteId = valor("--cliente");
if (!clienteId || !["mostrar", "esquecer"].includes(comando)) {
    console.error("uso: npm run memoria -- --cliente c03 | npm run esquecer -- --cliente c03 [--contato Nome]");
    process.exit(1);
}

const db = abrirBancoDoCli();
try { exigirCliente(db, clienteId); } catch (e) { console.error((e as Error).message); process.exit(1); }

if (comando === "esquecer") {
    const n = esquecer(db, clienteId, valor("--contato"));
    console.log(`${n} fato(s) apagado(s) de ${clienteId}.`);
} else {
    const fatos = historicoFatos(db, clienteId);
    if (fatos.length === 0) console.log("Nenhum fato guardado para este cliente.");
    for (const f of fatos) {
        const estado = f.substituidoEm ? `substituído em ${f.substituidoEm}` : "vigente";
        console.log(`- [${estado}] ${f.chave} = ${f.valor}  (desde ${f.validoDesde}; fala: "${f.trecho}")`);
    }
}
