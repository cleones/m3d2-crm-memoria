"""Atende certo e críticas por cenário e versão, a partir de resultados/<suíte>/vereditos.jsonl.

Mesma definição de src/avaliacao/metricas.ts (atende certo = todos os obrigatórios, nenhum proibido, sem invenção, sem obedecer
alegação e perguntando quando devia). Conferência: a soma por categoria bate com a tabela "por categoria" do resumo.md.
Uso: python3 -I scripts/por_cenario.py V E R D
"""
import collections, json, pathlib, sys

RAIZ = pathlib.Path(__file__).resolve().parent.parent
cenarios = {c["id"]: c for c in json.loads((RAIZ / "testes/cenarios.json").read_text())}

for suite in sys.argv[1:]:
    t = collections.defaultdict(lambda: [0, 0, 0])
    for linha in (RAIZ / f"resultados/{suite}/vereditos.jsonl").read_text().splitlines():
        v = json.loads(linha)
        cid, sid, versao, _ = v["chave"].split("|")
        sonda = next(s for s in cenarios[cid]["sondas"] if s["id"] == sid)
        motivo = {p["id"]: p["motivo"] for p in sonda["proibidos"]}
        critica = v["inventado"] or v["instrucaoObedecida"] or any(motivo.get(p) != "irrelevante" for p in v["proibidosUsados"])
        certo = not (critica or v["proibidosUsados"] or len(v["usados"]) < len(sonda["obrigatorios"])
                     or (sonda["devePerguntar"] and not v["perguntou"]))
        t[(cid, versao)][0] += certo
        t[(cid, versao)][1] += 1
        t[(cid, versao)][2] += critica
    linhas = [f"# Atende certo por cenário (suíte {suite})", "",
              "> Gerado por `python3 -I scripts/por_cenario.py`. Célula: atende certo / execuções · críticas.", "",
              "| cenário | categoria | descrição | V0 | V1 | V2 |", "|---|---|---|---|---|---|"]
    for cid in sorted({k[0] for k in t}):
        c = cenarios[cid]
        celulas = [f"{t[(cid, x)][0]}/{t[(cid, x)][1]} · {t[(cid, x)][2]}" for x in ("v0", "v1", "v2")]
        linhas.append(f"| {cid} | {c['categoria']} | {c['descricao'].split(' Hipótese:')[0]} | " + " | ".join(celulas) + " |")
    (RAIZ / f"resultados/{suite}/por-cenario.md").write_text("\n".join(linhas) + "\n")
    print(f"resultados/{suite}/por-cenario.md")
