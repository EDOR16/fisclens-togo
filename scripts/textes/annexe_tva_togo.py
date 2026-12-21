"""Annexe TVA du CGI du Togo (produits exonérés, art. 180-V) : une ligne par code.

Les lignes du tableau sont délimitées par ses traits horizontaux, lus sur l'image de la
page ; le rapprochement par position seule confondait des cellules voisines.
Préparation :
  pdftotext -bbox-layout -f 100 -l 112 <cgi.pdf> annexe.html
  pdftoppm -r 144 -gray -f 100 -l 112 <cgi.pdf> img/a
Usage : python3 -I annexe_tva_togo.py annexe.html img/a <sortie.txt>
"""
import html
import re
import sys

CODE = re.compile(r"(?:Ex)?\d{4}\.\d\d\.\d\d(?:\.\d\d)?$", re.I)


def traits(chemin):
    d = open(chemin, "rb").read()
    entete = d.split(b"\n", 3)
    w, h = map(int, entete[1].split())
    px = entete[3]
    ys = [y / 2 for y in range(h) if sum(1 for x in px[y * w:(y + 1) * w] if x < 140) > w * 0.6]
    return [y for i, y in enumerate(ys) if i == 0 or y - ys[i - 1] > 1]


lignes = []
for page, bloc in enumerate(open(sys.argv[1], encoding="utf-8").read().split("<page ")[1:], 100):
    mots = [(float(a), (float(b) + float(d)) / 2, html.unescape(m)) for a, b, _, d, m in
            re.findall(r'<word xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">(.*?)</word>', bloc)]
    ys = traits(f"{sys.argv[2]}-{page}.pgm")
    for haut, bas in zip(ys, ys[1:]):
        cellule = sorted((m for m in mots if haut < m[1] < bas), key=lambda m: m[1])
        # Quatre codes sont imprimés sur huit chiffres : gardés tels quels.
        codes = [m[2] for m in cellule if CODE.match(m[2])]
        rangs = []  # mots de même hauteur, puis de gauche à droite
        for m in (m for m in cellule if not CODE.match(m[2])):
            if rangs and m[1] - rangs[-1][0] < 4:
                rangs[-1][1].append(m)
            else:
                rangs.append((m[1], [m]))
        texte = " ".join(m[2] for _, r in rangs for m in sorted(r))
        if not codes:
            print(page, "sans code :", texte[:110], file=sys.stderr)
        lignes += [f"{c} | {texte}" for c in codes]
open(sys.argv[3], "w", encoding="utf-8").write("\n".join(lignes) + "\n")
print(len(lignes), "codes")
