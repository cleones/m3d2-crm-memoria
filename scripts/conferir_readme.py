"""Confere se cada número do README (%, R$, US$, p-valor, x/y) aparece numa fonte gerada pelo código.

uso: python3 -I scripts/conferir_readme.py — lista o que não foi achado, para conferência manual (sai com 1 se faltar algum).
Fontes: resumos das suítes, impacto, calibração do juiz, guarda e dado ruim, exemplos e o pré-registro.
"""
import re
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
fontes = ""
for caminho in sorted((RAIZ / "resultados").rglob("*")):
    if caminho.suffix in (".md", ".json") and caminho.is_file():
        fontes += caminho.read_text()
for caminho in sorted((RAIZ / "docs").glob("*.md")):
    fontes += caminho.read_text()

readme = (RAIZ / "README.md").read_text()
padrao = re.compile(r"\d+,\d+%|US\$ [\d.]+,\d+|R\$ [\d.]+,\d{2}|p = \d,\d+|p \(Holm\) = \d,\d+|\b\d+/\d+\b")
achados, faltam = 0, []
for m in padrao.finditer(readme):
    n = m.group()
    nucleo = re.sub(r"^(p \(Holm\) = |p = |US\$ |R\$ )", "", n).replace("%", "")
    if n in fontes or nucleo in fontes:
        achados += 1
    else:
        faltam.append((readme.count("\n", 0, m.start()) + 1, n))
print(f"{achados} números achados nas fontes; {len(faltam)} sem fonte direta:")
for linha, n in faltam:
    print(f"  linha {linha}: {n}")
sys.exit(1 if faltam else 0)
