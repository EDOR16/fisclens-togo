"""Découpe un code (texte extrait par `pdftotext`, sans -layout) en articles.

Usage : python3 -I decouper_articles.py <texte.txt> <sortie.json> <identifiant>

Sortie : {"id", "articles": [[numero, chemin, texte], ...]} où `chemin` est la
suite des intitulés (livre, titre, chapitre, section) sous laquelle l'article
se trouve. Le texte n'est pas réécrit : seuls les en-têtes et pieds de page
répétés sont retirés et les lignes coupées sont recollées.
"""
import collections
import json
import re
import sys

src, out, ident = sys.argv[1], sys.argv[2], sys.argv[3]
lignes = open(src, encoding="utf-8", errors="ignore").read().replace("\f", "\n").splitlines()
lignes = [l.replace("\u2010", "-").replace("\u00ad", "").rstrip() for l in lignes]

# En-têtes et pieds de page : lignes courtes très répétées, numéros de page seuls.
freq = collections.Counter(l.strip() for l in lignes if l.strip())
repetees = {l for l, n in freq.items() if n >= 15 and 15 <= len(l) < 140 and not re.match(r"^(Art|ARTICLE|Article|Abrog)", l)}
lignes = [l for l in lignes if l.strip() not in repetees and not re.fullmatch(r"\s*(\d{1,4}|-\s*\d+\s*-|Page \d+.*)\s*", l)]

SUFFIXE = r"(?:\s*(?:bis|ter|quater|quinquies|sexies|septies|octies|nonies|decies|[A-Z])\b\s*\d*)?"
NUM = r"(?P<num>(?:[LP]\s*[\.\-]?\s*)?(?:\d+|1er|premier)" + SUFFIXE + r"(?:\s*[\.\-]\s*\d+)*" + SUFFIXE + r"(?:\s+(?:à|et)\s+\d+" + SUFFIXE + ")?)"
ART = re.compile(r"^\s*(?:ARTICLE|Article|Art)\s*\.?\s*" + NUM + r"\s*(?:[\.\-–:)]|\(|$)\s*[\.\-–:]*\s*(?P<corps>.*)$")
NIVEAUX = [
    (0, re.compile(r"^\s*(LIVRE|PARTIE|PREMIERE PARTIE|DEUXIEME PARTIE|TROISIEME PARTIE|Livre\s+(?:\d+|[IVX]+|premier|Premier)\b)")),
    (1, re.compile(r"^\s*(TITRE|Titre)\s+[IVXLC0-9]+")),
    (2, re.compile(r"^\s*(CHAPITRE|Chapitre)\s+[IVXLC0-9]+")),
    (3, re.compile(r"^\s*(SECTION|Section)\s+[IVXLC0-9]+")),
    (4, re.compile(r"^\s*(SOUS-SECTION|Sous-section|SOUS SECTION|Paragraphe|PARAGRAPHE)\s+[IVXLC0-9]+")),
]

FIN_ARTICLES = re.compile(r"^(ANNEXES?\b|CIRCULAIRE\b|TABLE DES MATI|TABLE ANALYTIQUE|SOMMAIRE\b|INDEX\b|LISTE DES TEXTES)")

def numero(m):
    brut = re.sub(r"[\s\.\-–:]+$", "", m.group("num"))
    return re.sub(r"\s+", " ", brut).replace("premier", "1er").strip()

chemin = ["", "", "", "", ""]
articles = []
courant = None
i = 0
while i < len(lignes):
    l = lignes[i]
    s = l.strip()
    if re.search(r"\.{5,}|…{3,}", s):  # sommaire
        i += 1
        continue
    niveau = next((n for n, rx in NIVEAUX if rx.match(s)), None)
    if niveau is not None and len(s) < 160:
        titre = s
        # Intitulé poursuivi sur les lignes suivantes, en majuscules.
        while i + 1 < len(lignes):
            suiv = lignes[i + 1].strip()
            lettres = sum(c.isalpha() for c in suiv)
            if not suiv or len(suiv) > 120 or ART.match(suiv) or any(rx.match(suiv) for _, rx in NIVEAUX) or lettres < 2 or sum(c.isupper() for c in suiv) < 0.7 * lettres:
                break
            titre = f"{titre} {suiv}" if titre.rstrip().endswith((":", "-", "–")) or len(titre.split()) > 4 else f"{titre} : {suiv}"
            i += 1
        chemin[niveau] = re.sub(r"\s+", " ", titre)
        for k in range(niveau + 1, 5):
            chemin[k] = ""
        i += 1
        continue
    # Annexes, circulaires, tables : hors articles, rien n'est repris jusqu'à l'article suivant.
    if FIN_ARTICLES.match(s):
        courant = None
        i += 1
        continue
    m = ART.match(l)
    if m:
        courant = [numero(m), " › ".join(c for c in chemin if c), [m.group("corps") or ""]]
        articles.append(courant)
    elif courant is not None:
        courant[2].append(l)
    i += 1

def recoller(morceaux):
    texte = ""
    for l in morceaux:
        s = l.strip()
        if not s:
            continue
        if not texte:
            texte = s
        elif texte.endswith("-") and s[:1].islower():
            texte = texte[:-1] + s
        elif re.match(r"^([-•–▪]|\d+[°\)\.]|[a-z]\)|[IVX]+[\.\-])\s", s) or re.search(r"[\.:;]$", texte):
            texte += "\n" + s
        else:
            texte += " " + s
    return texte.strip()

resultat = []
for num, ch, morceaux in articles:
    texte = recoller(morceaux)
    if len(texte) < 3:
        continue
    resultat.append([num, ch, texte])

json.dump({"id": ident, "articles": resultat}, open(out, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
print(ident, len(resultat), "articles", sum(len(a[2]) for a in resultat), "caractères")
