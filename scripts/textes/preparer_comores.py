"""Prépare le Code des douanes des Comores (version 2024) pour `decouper_articles.py`.

Usage :
    pdftotext -layout code_des_douanes_union_des_comores_2024.pdf km.txt
    python3 -I preparer_comores.py km.txt km.pret
    python3 -I decouper_articles.py km.pret ../../src/data/textes/km-douane.json km-douane

Seul le code est gardé : le sommaire, le décret de promulgation et les arrêtés
d'application reproduits à la suite sont retirés.
Le document imprime deux articles 310 : la rédaction de la loi n° 23-022/AU (paiement
électronique), puis une seconde sans ce paiement. Les deux restent dans l'article 310.
"""
import re
import sys

t = open(sys.argv[1], encoding="utf-8").read()
t = t[t.index("TITRE I - PRINCIPES GENERAUX", t.index("Conformément aux dispositions de l’Article 19")):]
t = t[: t.index("Délibérée et adoptée en Séance Plénière")]
# Pied et en-tête de chaque page.
t = re.sub(r"(?m)^\s*(Moroni coulée - BP.*|E-mail : douane@.*|Code des Douanes|LOI N°15-_016/AU|\d{1,3})\s*$", "", t.replace("\f", "\n"))
t = re.sub(r"(?m)^(\s*)Sous-paragraphe (?=\d)", r"\1¤ Sous-paragraphe ", t)
t = re.sub(r"(?m)^(\s*Article) ?(\d+)$", r"\1 \2 :", t)  # deux-points oubliés : 84, 142, 144, 342
t = re.sub(r"(?m)^(\s*Article)(?=\d+ ?:)", r"\1 ", t)  # espaces oubliées : 286, 380
# « (Révisée par la Loi N°23-022/AU … du 26 janvier 2024) » : gardé en bref au bout de l'intitulé.
t, k = re.subn(r"\s*\n\s*\(Révisée? par la Loi N°23-022/AU[^)]*\)", " (loi n° 23-022/AU)", t)
assert k == 8, k
t = re.sub(r"(?m)^\s*Sous paragraphe 3 – contraventions", "¤ Sous-paragraphe 3 – Contraventions", t.replace("¤ Sous-paragraphe 3 – Contraventions de troisième classe\n", ""))  # imprimé deux fois
t = re.sub(r"(¤ Sous-paragraphe \d+ –)\s*\n\s*([^\n]+)(?:\n +(disponibles »))?", lambda m: " ".join(x for x in m.groups() if x), t)
t = re.sub(r"(?m)(?<=\S) {2,}(?=\S)", " ", t[: t.index("Tonnage net du navire de commerce")]) + t[t.index("Tonnage net du navire de commerce"):]
# Article 371 : tableau à deux colonnes, dont les cellules continuent à la ligne suivante.
d, f = t.index("Tonnage net du navire de commerce"), t.index("Article 372 :")
rangs = []
for l in t[d:f].splitlines():
    g, _, r = (re.match(r"\s*(\S.*?)(\s{2,})(\S.*)$", l) or re.match(r"(\s*)()(.*)$", l)).groups()
    g = g.strip()
    if g[:1].isupper() or g[:1].isdigit():
        rangs.append([g, r])
    elif r.strip():
        rangs[-1] = [f"{rangs[-1][0]} {g}".strip(), f"{rangs[-1][1]} {r.strip()}"]
assert len(rangs) == 30, len(rangs)
t = t[:d] + "".join(f"\n▪ {g} | {r}\n" for g, r in rangs) + "\n" + re.sub(r"(?m)(?<=\S) {2,}(?=\S)", " ", t[f:])
a, b = [m.start() for m in re.finditer(r"(?m)^\s*Article 310 ?:", t)]
t = t[:b] + re.sub(r"Article 310 ?:", "\n[Le document imprime ensuite une seconde rédaction de l’article 310 :]\n\n", t[b:], count=1)
t = re.sub(r"(?m)^(\s*Article \d+) (Bis|Ter|Quater|Quinquies|Sexies|Septies|Octies|Nonies|Decies)\b", lambda m: f"{m[1]} {m[2].lower()}", t)
t = re.sub(r"(?m)^(\s*Article (?:premier|\d+(?: [a-z]+)?) ?:) ?(?=\d{1,2}\.)", r"\1\n                   ", t)
n = [int(x) for x in re.findall(r"(?m)^\s*Article (\d+) ?:", t)]
if n != list(range(2, 527)):
    sys.exit(f"numéros inattendus : {[(x, y) for x, y in zip(n, n[1:]) if y != x + 1]}")
open(sys.argv[2], "w", encoding="utf-8").write(t)
