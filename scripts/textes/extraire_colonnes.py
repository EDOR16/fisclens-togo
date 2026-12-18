"""Extrait le texte d'un code mis en page sur deux colonnes, dans l'ordre de lecture.

Usage : python3 -I extraire_colonnes.py <code.pdf> <texte.txt> [premiere_page]

`pdftotext` seul mélange les alinéas des deux colonnes. Ici, chaque page est
coupée en bandes par ce qui occupe toute la largeur (intitulés sur bandeau,
tableaux, lignes traversantes). Dans une bande, la colonne de gauche est lue
avant celle de droite. Les tableaux sont repérés par leurs filets et rendus
ligne par ligne : « ▪ cellule | cellule ». Le texte n'est pas réécrit.

Dépend de poppler (pdftotext, pdftoppm) et de Pillow.
"""
import glob
import html
import os
import re
import subprocess
import sys
import tempfile

from PIL import Image

pdf, sortie = sys.argv[1], sys.argv[2]
debut = int(sys.argv[3]) if len(sys.argv) > 3 else 1
ECH = 2  # pixels par point

MOT = re.compile(r'<word xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">(.*?)</word>')


def pages_mots():
    brut = subprocess.run(["pdftotext", "-bbox-layout", "-f", str(debut), pdf, "-"], capture_output=True, text=True, check=True).stdout
    for page in brut.split("<page ")[1:]:
        lignes = []
        for bloc in re.findall(r"<line .*?</line>", page, re.S):
            mots = [(float(a), float(b), float(c), float(d), html.unescape(t).replace("\u00ad", "-")) for a, b, c, d, t in MOT.findall(bloc)]
            if mots:
                lignes.append(mots)
        yield lignes


def plages(ok, n):
    """Plages [a, b] d'indices consécutifs où ok(i) est vrai."""
    res, a = [], None
    for i in range(n + 1):
        v = i < n and ok(i)
        if v and a is None:
            a = i
        elif not v and a is not None:
            res.append((a, i - 1))
            a = None
    return res


def boite(l):
    return min(m[0] for m in l), min(m[1] for m in l), max(m[2] for m in l), max(m[3] for m in l)


def texte(l):
    return " ".join(m[4] for m in sorted(l, key=lambda m: m[0]))


def lire_page(lignes, image):
    px = image.load()
    W, H = image.size
    corps = [l for l in lignes if 64 < boite(l)[1] < 566]  # hors en-tête et pied courants
    if not corps:
        return []
    # Largeur du corps : filet d'en-tête de la page.
    filet = None
    for y in range(50 * ECH, 64 * ECH):
        for a, b in plages(lambda x: px[x, y] < 130, W):
            if b - a > 280 * ECH:
                filet = (a, b)
    if filet is None:
        return [texte(l) for l in corps]
    g, d = filet
    milieu = (g + d) / 2 / ECH
    larg = d - g

    sombre = lambda x, y: px[x, y] < 130
    gris = lambda x, y: px[x, y] < 225
    pas = range(g + 4, d - 4, 3)
    bandeau = [sum(gris(x, y) for x in pas) / len(pas) > 0.55 for y in range(H)]
    trait = []
    for y in range(64 * ECH, 566 * ECH):
        if sum(sombre(x, y) for x in pas) / len(pas) < 0.15:
            trait.append(False)
            continue
        # Un filet est un trait continu ; une ligne de texte gras ne l'est pas.
        trait.append(any(q - p > 0.15 * larg for p, q in plages(lambda x: sombre(x, y), W)))
    regions = []
    for a, b in plages(lambda y: bandeau[y], H):
        if b - a >= 8 * ECH and 60 * ECH < a < 566 * ECH:
            regions.append(("titre", a / ECH, b / ECH))
    dans_titre = lambda y: any(r[1] - 2 <= y <= r[2] + 2 for r in regions)
    filets = [((a + b) / 2 + 64 * ECH) / ECH for a, b in plages(lambda i: trait[i], len(trait)) if b - a < 4 * ECH]
    filets = [y for y in filets if not dans_titre(y)]

    def bord(y1, y2):
        """Un filet vertical relie-t-il deux filets horizontaux, près du bord gauche ?"""
        ys = range(int(y1 * ECH) + 3, int(y2 * ECH) - 2, 2)
        if not ys:
            return True
        return any(sum(sombre(x, y) for y in ys) / len(ys) > 0.9 for x in range(max(0, g - 6 * ECH), g + 8 * ECH))

    tableaux, cour = [], []
    for y in filets:
        if cour and not bord(cour[-1], y):
            tableaux.append(cour)
            cour = []
        cour.append(y)
    if cour:
        tableaux.append(cour)
    tableaux = [t for t in tableaux if len(t) >= 2 and t[-1] - t[0] > 12]
    for t in tableaux:
        regions.append(("tableau", t[0], t[-1], t))

    def dans(l, r):
        _, a, _, b = boite(l)
        return r[1] - 2 <= (a + b) / 2 <= r[2] + 2

    libres, morceaux = [], []
    contenu = {i: [] for i in range(len(regions))}
    for l in corps:
        i = next((i for i, r in enumerate(regions) if dans(l, r)), None)
        if i is None:
            libres.append(l)
        else:
            contenu[i].append(l)
    for i, r in enumerate(regions):
        if not contenu[i]:
            continue
        if r[0] == "titre":
            ls = sorted(contenu[i], key=lambda l: boite(l)[1])
            morceaux.append((r[1], r[2], [" ".join(texte(l) for l in ls)]))
        else:
            rangs = []
            for y1, y2 in zip(r[3], r[3][1:]):
                ys = range(int(y1 * ECH) + 3, int(y2 * ECH) - 2, 2)
                if not len(ys):
                    continue
                vert = [((a + b) / 2) / ECH for a, b in plages(lambda x: sum(sombre(x, y) for y in ys) / len(ys) > 0.9, W)]
                cell = {}
                for l in contenu[i]:
                    for m in l:
                        cy = (m[1] + m[3]) / 2
                        if y1 <= cy < y2:
                            cell.setdefault(sum(v < (m[0] + m[2]) / 2 for v in vert), []).append(m)
                rendu = []
                for c in sorted(cell):
                    rs = []
                    for m in sorted(cell[c], key=lambda m: (m[1] + m[3]) / 2):
                        if rs and abs((m[1] + m[3]) / 2 - (rs[-1][0][1] + rs[-1][0][3]) / 2) < 4:
                            rs[-1].append(m)
                        else:
                            rs.append([m])
                    rendu.append(re.sub(r"(?<=[a-zà-ÿ])- (?=[a-zà-ÿ])", "", " ".join(texte(x) for x in rs)))
                if rendu:
                    rangs.append("▪ " + " | ".join(rendu))
            morceaux.append((r[1], r[2], rangs))
    colonnes = []
    for l in libres:
        x1, y1, x2, y2 = boite(l)
        if x1 < milieu - 12 and x2 > milieu + 12:
            morceaux.append((y1, y2, [texte(l)]))
        else:
            colonnes.append((0 if (x1 + x2) / 2 < milieu else 1, (y1 + y2) / 2, x1, l))
    morceaux.sort(key=lambda m: m[0])
    res, bas = [], 0.0
    for a, b, t in morceaux + [(1e9, 1e9, [])]:
        bande = [c for c in colonnes if bas <= c[1] < a]
        for cote in (0, 1):
            cs = sorted((c for c in bande if c[0] == cote), key=lambda c: c[1])
            rs = []
            for c in cs:  # une puce et son texte peuvent être deux lignes de même hauteur
                if rs and abs(c[1] - rs[-1][0][1]) < 4:
                    rs[-1].append(c)
                else:
                    rs.append([c])
            res += [" ".join(texte(c[3]) for c in sorted(r, key=lambda c: c[2])) for r in rs]
        res += t
        bas = a
    return res


with tempfile.TemporaryDirectory() as tmp, open(sortie, "w", encoding="utf-8") as f:
    subprocess.run(["pdftoppm", "-gray", "-r", str(72 * ECH), "-f", str(debut), pdf, os.path.join(tmp, "p")], check=True)
    images = sorted(glob.glob(os.path.join(tmp, "p-*")))
    toutes = list(pages_mots())
    assert len(images) == len(toutes), (len(images), len(toutes))
    for lignes, chemin in zip(toutes, images):
        f.write("\n".join(lire_page(lignes, Image.open(chemin))) + "\n\f")
