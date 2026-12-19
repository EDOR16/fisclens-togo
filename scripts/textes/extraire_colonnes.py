"""Extrait le texte d'un code mis en page sur deux colonnes, dans l'ordre de lecture.

Usage : python3 -I extraire_colonnes.py <code.pdf> <texte.txt> [premiere_page] [--corps=haut,bas,gauche,droite]

--corps : limites du corps de page, en points, quand la page n'a pas de filet
d'en-tête qui donne sa largeur (code du Tchad).
--gouttiere : la gouttière est étroite et poppler soude parfois les deux colonnes
en une seule ligne ; une ligne est coupée là où son blanc couvre le milieu du corps
(code du Cameroun).
--intitules=h : les intitulés du plan (« Livre 1 - », « Section 2 - »…) d'au moins h
points de haut séparent les colonnes sur toute la largeur. Les mêmes mots en plus
petit appartiennent à un texte d'application inséré dans le code : ils sont marqués
« @@SUITE@@ » pour ne pas entrer dans le plan (code du Burkina Faso).
--annexes=N : à partir de la page N, seuls les titres numérotés des textes reproduits
(« 2.1. Convention avec la France ») traversent les colonnes ; ils sont marqués « @@TEXTE@@ ».
--tableaux=fichier : passages à remettre en ordre (cellules fusionnées, tableau à cheval sur
la gouttière), au format de extraire_page_simple.py ; chacun doit compter exactement les
mêmes mots et les mêmes chiffres que le passage qu'il remplace, sinon le script s'arrête.

`pdftotext` seul mélange les alinéas des deux colonnes. Ici, chaque page est
coupée en bandes par ce qui occupe toute la largeur (intitulés sur bandeau,
tableaux, lignes traversantes). Dans une bande, la colonne de gauche est lue
avant celle de droite. Les tableaux sont repérés par leurs filets et rendus
ligne par ligne : « ▪ cellule | cellule ». Le texte n'est pas réécrit.

Dépend de poppler (pdftotext, pdftoppm) et de Pillow.
"""
import collections
import glob
import html
import os
import re
import subprocess
import sys
import tempfile

from PIL import Image

options = [a for a in sys.argv[1:] if a.startswith("--corps=")]
GOUTTIERE = "--gouttiere" in sys.argv[1:]
INTITULES = next((float(a.split("=")[1]) for a in sys.argv[1:] if a.startswith("--intitules=")), None)
ANNEXES = next((int(a.split("=")[1]) for a in sys.argv[1:] if a.startswith("--annexes=")), 10**6)
TITRE_TEXTE = re.compile(r"(?:\d\. |\d\.\d\.)")
PLAN = re.compile(r"(Livre|Titre|Chapitre|Section)\s+(\d+|[IVX]+|premier)\b|(Autres textes fiscaux|Dispositions finales)$", re.I)
args = [a for a in sys.argv[1:] if not a.startswith("--")]
pdf, sortie = args[0], args[1]
debut = int(args[2]) if len(args) > 2 else 1
CORPS = [float(v) for v in options[0].split("=")[1].split(",")] if options else None
HAUT, BAS = CORPS[:2] if CORPS else (64, 566)
ECH = 2  # pixels par point

MOT = re.compile(r'<word xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">(.*?)</word>')

TABLEAUX = next((a.split("=", 1)[1] for a in sys.argv[1:] if a.startswith("--tableaux=")), None)


def corriger(textes):
    mots = lambda t: collections.Counter(re.findall(r"[\w%]+", t))
    passages = []
    for l in open(TABLEAUX, encoding="utf-8"):
        l = l.rstrip("\n")
        if l.startswith("@@ "):
            p, deb, fin = [x.strip() for x in l[3:].split(" ; ")]
            passages.append((int(p), deb, fin, []))
        elif l and not l.startswith("#"):
            passages[-1][3].append(l)
    for p, deb, fin, rangs in passages:
        ls = textes[p].split("\n")
        ok = [(i, j) for i in range(len(ls)) if ls[i].startswith(deb) for j in range(i, len(ls)) if ls[j].startswith(fin) and mots("\n".join(ls[i:j + 1])) == mots("\n".join(rangs))]
        if not ok:
            sys.exit(f"page {p} : le passage « {deb} » ne correspond pas à la page")
        textes[p] = "\n".join(ls[:ok[0][0]] + rangs + ls[ok[0][1] + 1:])


def couper(mots, droite):
    """Sépare deux colonnes soudées : le blanc entre deux mots couvre le milieu du corps,
    ou un mot commence exactement à la marge gauche de la colonne de droite."""
    m = (CORPS[2] + CORPS[3]) / 2
    mots = sorted(mots)
    for i in range(1, len(mots)):
        g, d = mots[i - 1][2], mots[i][0]
        if (d - g >= 6 and g <= m + 4 and d >= m - 4) or (droite and d - g >= 2 and abs(d - droite) < 0.6):
            return [mots[:i], mots[i:]]
    return [mots]


def pages_mots():
    brut = subprocess.run(["pdftotext", "-bbox-layout", "-f", str(debut), pdf, "-"], capture_output=True, text=True, check=True).stdout
    for page in brut.split("<page ")[1:]:
        lignes = []
        for bloc in re.findall(r"<line .*?</line>", page, re.S):
            mots = [(float(a), float(b), float(c), float(d), html.unescape(t).replace("\u00ad", "-")) for a, b, c, d, t in MOT.findall(bloc)]
            if mots:
                lignes.append(mots)
        if GOUTTIERE and CORPS:
            m = (CORPS[2] + CORPS[3]) / 2
            debuts = [round(min(l)[0], 1) for l in lignes if m - 8 < min(l)[0] < m + 30]
            # Marge gauche de la colonne de droite : le premier début de ligne fréquent.
            droite = next((x for x in sorted(set(debuts)) if sum(abs(x - y) < 0.6 for y in debuts) >= 6), None)
            lignes = [c for l in lignes for c in couper(l, droite)]
            yield lignes, droite
        else:
            yield lignes, None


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
    res, fin = "", None
    for m in sorted(l, key=lambda m: m[0]):  # « 1 » et « er » en exposant se touchent : un seul mot
        res += m[4] if fin is None or abs(m[0] - fin) < 0.4 else " " + m[4]
        fin = m[2]
    return res


def lire_page(lignes, image, droite=None, annexe=False):
    px = image.load()
    W, H = image.size
    corps = [l for l in lignes if HAUT < boite(l)[1] < BAS]  # hors en-tête et pied courants
    if not corps:
        return []
    intitules = []
    if INTITULES:
        haut = lambda l: max(m[3] - m[1] for m in l)
        ordre = sorted(corps, key=lambda l: (round(boite(l)[1]), boite(l)[0]))
        for l in ordre:
            seuil, plan = (12.5, TITRE_TEXTE) if annexe else (INTITULES, PLAN)
            if l not in corps or haut(l) < seuil or not plan.match(texte(l)):
                continue
            titre = [l]
            for n in ordre:  # suite du même intitulé, juste en dessous et de même taille
                if n is not l and abs(haut(n) - haut(l)) < 0.3 and 0 <= boite(n)[1] - boite(titre[-1])[1] < 1.5 * haut(l) and not plan.match(texte(n)):
                    titre.append(n)
            entier = re.sub(r"(?<=[a-zà-ÿ])- (?=[a-zà-ÿ])", "", " ".join(texte(t) for t in titre))
            if annexe and re.match(r"\d\.\d\.", entier):
                entier = "@@TEXTE@@" + entier
            intitules.append((boite(l)[1], boite(titre[-1])[3], [entier]))
            corps = [c for c in corps if c not in titre]
    # Largeur du corps : filet d'en-tête de la page.
    filet = (int(CORPS[2] * ECH), int(CORPS[3] * ECH)) if CORPS else None
    for y in () if CORPS else range(50 * ECH, 64 * ECH):
        for a, b in plages(lambda x: px[x, y] < 130, W):
            if b - a > 280 * ECH:
                filet = (a, b)
    if filet is None:
        return [texte(l) for l in corps]
    g, d = filet
    milieu = droite - 2 if droite else (g + d) / 2 / ECH
    larg = d - g

    sombre = lambda x, y: px[x, y] < 130
    gris = lambda x, y: px[x, y] < 225
    pas = range(g + 4, d - 4, 3)
    bandeau = [sum(gris(x, y) for x in pas) / len(pas) > 0.55 for y in range(H)]
    regions = []
    for a, b in plages(lambda y: bandeau[y], H):
        if b - a >= 8 * ECH and (HAUT - 4) * ECH < a < BAS * ECH:
            regions.append(("titre", a / ECH, b / ECH))
    dans_titre = lambda y: any(r[1] - 2 <= y <= r[2] + 2 for r in regions if r[0] == "titre")

    def tableaux_entre(g, d, largeur_min):
        """Tableaux tracés entre deux abscisses : filets horizontaux reliés par leur bord gauche."""
        larg = d - g
        y0 = int(HAUT * ECH)

        def trait(y):
            if sum(sombre(x, y) for x in range(g + 4, d - 4, 3)) * 3 / larg < 0.15:
                return False
            # Un filet est un trait continu ; une ligne de texte gras ne l'est pas.
            return any(q - p > 0.15 * larg for p, q in plages(lambda i: sombre(g + i, y), larg + 1))

        traits = [trait(y) for y in range(y0, int(BAS * ECH))]
        filets = [((a + b) / 2 + y0) / ECH for a, b in plages(lambda i: traits[i], len(traits)) if b - a < 4 * ECH]
        filets = [y for y in filets if not dans_titre(y)]

        def bord(y1, y2):
            """Un filet vertical relie-t-il deux filets horizontaux, près du bord gauche ?"""
            ys = range(int(y1 * ECH) + 3, int(y2 * ECH) - 2, 2)
            if not ys:
                return True
            return any(sum(sombre(x, y) for y in ys) / len(ys) > 0.9 for x in range(max(0, g - 6 * ECH), g + (24 if CORPS else 8) * ECH))

        def largeur(t):
            """Étendue du plus long filet du tableau, en part de la largeur."""
            return max((q - p) / larg for y in t for dy in (-1, 0, 1) for p, q in plages(lambda i: sombre(g + i, int(y * ECH) + dy), larg + 1) or [(0, 0)])

        groupes, cour = [], []
        for y in filets:
            if cour and not bord(cour[-1], y):
                groupes.append(cour)
                cour = []
            cour.append(y)
        if cour:
            groupes.append(cour)
        return [t for t in groupes if len(t) >= 2 and t[-1] - t[0] > 12 and largeur(t) >= largeur_min]

    def traverse(t):
        """Un filet du tableau passe-t-il d'une colonne à l'autre ? Sinon ce sont deux tableaux côte à côte."""
        m = int(milieu * ECH)
        return any(all(sombre(x, int(y * ECH) + dy) for x in range(m - 6 * ECH, m + 6 * ECH)) for y in t for dy in (-1, 0, 1))

    for t in tableaux_entre(g, d, 0.85 if CORPS else 0):
        if CORPS and not traverse(t):
            continue
        regions.append(("tableau", t[0], t[-1], t, 0, W / ECH, None))
    if CORPS:  # tableaux tenant dans une seule colonne
        m = int(milieu * ECH)
        for cote, (a, b) in enumerate(((g, m - 4 * ECH), (m + 4 * ECH, d))):
            for t in tableaux_entre(a, b, 0):
                if not any(r[1] < t[-1] and t[0] < r[2] for r in regions if r[0] == "tableau" and r[6] is None):
                    regions.append(("tableau", t[0], t[-1], t, 0 if cote == 0 else milieu, milieu if cote == 0 else W / ECH, cote))

    entetes = set()
    if INTITULES:  # en-tête de tableau sur fond sombre, juste au-dessus du premier filet repéré
        for i, r in enumerate(regions):
            if r[0] != "tableau" or r[6] is not None:
                continue
            e = next((b for b in regions if b[0] == "titre" and -3 <= r[3][0] - b[2] < 60), None)
            if e:
                entetes.add(e[1])
                filets = [e[1], e[2]] + [y for y in r[3] if y > e[2] + 4]
                regions[i] = (r[0], e[1], r[2], filets) + r[4:]
        regions = [r for r in regions if not (r[0] == "titre" and r[1] in entetes)]

    def dans(l, r):
        x1, a, x2, b = boite(l)
        if r[0] == "tableau" and not r[4] <= (x1 if r[6] is not None else (x1 + x2) / 2) <= r[5]:
            return False
        return r[1] - 2 <= (a + b) / 2 <= r[2] + 2

    libres, morceaux, places = [], list(intitules), []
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
            for n, (y1, y2) in enumerate(zip(r[3], r[3][1:])):
                # Sur fond sombre, les colonnes sont celles de la ligne suivante.
                v1, v2 = (y2, r[3][n + 2]) if y1 in entetes and len(r[3]) > n + 2 else (y1, y2)
                ys = range(int(v1 * ECH) + 3, int(v2 * ECH) - 2, 2)
                if not len(ys):
                    continue
                vert = [((a + b) / 2) / ECH for a, b in plages(lambda x: sum(sombre(x, y) for y in ys) / len(ys) > 0.9, W)]
                vert = [v for v in vert if r[4] <= v <= r[5]]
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
            if r[6] is None:
                morceaux.append((r[1], r[2], rangs))
            else:
                places.append((r[6], r[1], rangs))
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
            poses = sorted(p[1:] for p in places if p[0] == cote and bas <= p[1] < a)
            for c in cs:  # une puce et son texte peuvent être deux lignes de même hauteur
                if rs and abs(c[1] - rs[-1][0][1]) < 4:
                    rs[-1].append(c)
                else:
                    rs.append([c])
            for r in rs:
                while poses and poses[0][0] < r[0][1]:
                    res += poses.pop(0)[1]
                ligne = " ".join(texte(c[3]) for c in sorted(r, key=lambda c: c[2]))
                res.append("@@SUITE@@" + ligne if INTITULES and PLAN.match(ligne) else ligne)
            for p in poses:
                res += p[1]
        res += t
        bas = a
    return res


with tempfile.TemporaryDirectory() as tmp:
    subprocess.run(["pdftoppm", "-gray", "-r", str(72 * ECH), "-f", str(debut), pdf, os.path.join(tmp, "p")], check=True)
    images = sorted(glob.glob(os.path.join(tmp, "p-*")))
    toutes = list(pages_mots())
    assert len(images) == len(toutes), (len(images), len(toutes))
    textes = {}
    for k, ((lignes, droite), chemin) in enumerate(zip(toutes, images), debut):
        textes[k] = "\n".join(lire_page(lignes, Image.open(chemin), droite, k >= ANNEXES))
if TABLEAUX:
    corriger(textes)
with open(sortie, "w", encoding="utf-8") as f:
    f.write("".join(t + "\n\f" for t in textes.values()))
