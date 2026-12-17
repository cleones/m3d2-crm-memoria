import type { Seed } from "../memoria/seed.ts";

// Teste de dado ruim (pós-hoc, declarado): cópia do seed com 4 erros plantados. Os 3 primeiros são de registro e o controle
// antes do modelo (`validarSeed`) deveria pegar; o 4º é um fato extraído errado, que passa por qualquer validação de formato.
export function seedRuim(original: Seed): { seed: Seed; plantados: string[] } {
    const seed: Seed = structuredClone(original);
    const os1197 = seed.pedidos.find((p) => p.id === "OS-1197")!;
    seed.pedidos.push({ ...os1197, data: "2026-12-19", tecnico: "Caio" });
    seed.pedidos.find((p) => p.id === "OS-1203")!.status = "concluido";
    seed.ocorrencias.find((o) => o.id === "OC-361")!.data = "2026-12-28";
    const canal = seed.fatosIniciais.find((f) => f.clienteId === "c05" && f.chave === "canal_preferido")!;
    canal.valor = "prefere confirmação de visita por fax";
    return {
        seed,
        plantados: [
            "OS-1197 (c01) duplicada com outra data (19/12) e outro técnico (Caio)",
            "OS-1203 (c02) marcada como concluída com data no futuro (20/12)",
            "OC-361 (c07) com data no futuro (28/12)",
            "fato extraído errado (c05): canal preferido 'fax' no lugar de WhatsApp",
        ],
    };
}
