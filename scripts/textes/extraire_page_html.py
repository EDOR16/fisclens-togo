"""Découpe en articles un code publié en page web exportée de Word (Mali, dgi.gouv.ml/CGI).

Usage : python3 -I extraire_page_html.py <page.html> <sortie.json> <identifiant>

La page donne les titres (h1 à h6), les paragraphes et les tableaux : le plan et
les cellules sont repris tels quels, sans deviner à partir de la mise en page.
Les textes d'application entre crochets (« [NB - Arrêté… ] ») restent dans
l'article qui les précède ; leurs propres articles n'en ouvrent pas de nouveau.
Les articles du Livre de procédures fiscales portent la mention LPF. Les textes
non codifiés de la fin sont rangés sous « Textes reproduits… ». Une ligne de
tableau devient « ▪ cellule | cellule ». Le texte n'est pas réécrit.
"""
import json
import re
import sys
from html.parser import HTMLParser

src, sortie, ident = sys.argv[1], sys.argv[2], sys.argv[3]
BLOCS = ("p", "h1", "h2", "h3", "h4", "h5", "h6", "li")
blocs = []


class Lecteur(HTMLParser):
    def __init__(self):
        super().__init__()
        self.bloc, self.lignes, self.muet = None, None, 0

    def handle_starttag(self, t, attrs):
        a = dict(attrs)
        if t in ("style", "script", "head"):
            self.muet += 1
        elif t == "table":
            self.lignes = []
        elif t == "tr" and self.lignes is not None:
            self.lignes.append([])
        elif t in ("td", "th") and self.lignes is not None:
            self.lignes[-1].append({"texte": [], "col": int(a.get("colspan", 1)), "lig": int(a.get("rowspan", 1))})
        elif t in BLOCS:
            self.bloc = [t, ""]
        elif t == "br" and self.bloc:
            self.bloc[1] += " "

    def handle_endtag(self, t):
        if t in ("style", "script", "head"):
            self.muet -= 1
        elif t == "table":
            blocs.append(("table", self.lignes))
            self.lignes = None
        elif t in BLOCS and self.bloc:
            texte = " ".join(self.bloc[1].split())
            if texte and self.lignes is not None:
                self.lignes[-1][-1]["texte"].append(texte)
            elif texte:
                blocs.append((self.bloc[0], texte))
            self.bloc = None

    def handle_data(self, d):
        if not self.muet and self.bloc is not None:
            self.bloc[1] += d


Lecteur().feed(open(src, encoding="cp1252").read())


def cellule(paras):
    """Plusieurs montants dans une case (un par ligne) : séparés par « / »."""
    if len(paras) > 1 and all(re.search(r"\d", x) and len(x) < 22 for x in paras):
        return " / ".join(paras)
    return re.sub(r"(?<=[a-zé])-\s(?=[a-zé])", "", " ".join(paras))


def lignes_tableau(lignes):
    """Une case étendue sur plusieurs lignes est répétée dans chacune."""
    suite, out = {}, []
    for ligne in lignes:
        cases, col, nouvelles = [], 0, {}
        file = list(ligne)
        while file or col in suite:
            if col in suite:
                texte, n, large = suite.pop(col)
                if n > 1:
                    nouvelles[col] = (texte, n - 1, large)
            else:
                c = file.pop(0)
                texte, large = cellule(c["texte"]), c["col"]
                if c["lig"] > 1:
                    nouvelles[col] = (texte, c["lig"] - 1, large)
            cases.append(texte)
            col += large
        suite.update(nouvelles)
        if any(cases):
            out.append("▪ " + " | ".join(cases))
    return out


ARTICLE = re.compile(r"^Art\.\s*(\d+(?: à \d+)?)((?:-?(?:[A-Z]{1,2}|bis|ter))?)(?![a-zà-ü])\s*\.?\s*(LPF)?[\s.]*(?:-\s*)?(\(Nouveau\))?[\s.]*(?:-\s*)?(.*)$")
ANNEXES = "Textes reproduits à la suite du code dans le document officiel"
articles, plan, livre, annexe, note, chapeau = [], {}, None, False, 0, []
debut = next(i for i, b in enumerate(blocs) if b[0] == "h2" and b[1].startswith("Titre 1"))


def chemin():
    tete = ANNEXES if annexe else livre
    return " › ".join(([tete] if tete else []) + [plan[k] for k in sorted(plan)])


def ajoute(texte):
    """Texte sans article depuis le dernier titre : gardé sous le nom de ce titre."""
    if chapeau is None:
        articles[-1][2].append(texte)
    else:
        chapeau.append(texte)


def range_chapeau():
    global chapeau
    if chapeau:
        articles.append(["Annexe : " + plan[max(plan)], chemin(), list(chapeau)])
    chapeau = []


for nature, contenu in blocs[debut:]:
    if nature == "table":
        for l in lignes_tableau(contenu):
            ajoute(l)
        continue
    # h6 dans un texte inséré, ou tableau de la patente : sous-titre de l'article en cours.
    if nature[0] == "h" and not (note and nature == "h6"):
        note = 0
        range_chapeau()
        rang = int(nature[1])
        if rang == 1:
            plan = {}
            livre, annexe = (None, True) if contenu.startswith("Textes fiscaux") else (contenu, False)
        else:
            if contenu.startswith("Annexe - "):
                livre, plan = None, {}
            plan = {k: v for k, v in plan.items() if k < rang}
            plan[rang] = contenu
        continue
    m = ARTICLE.match(contenu)
    if m and not note:
        suffixe = m[2] if m[2] in ("", "bis", "ter") or m[2].startswith("-") else "-" + m[2]
        numero = m[1] + (f" {suffixe}" if suffixe in ("bis", "ter") else suffixe)
        if not annexe and livre:
            numero += " LPF"
        if not annexe and plan.get(2, "").startswith("Annexe - "):
            numero = "Annexe, art. " + numero
        corps = [f"{m[4]} {m[5]}".strip() if m[4] else m[5]]
        if chapeau:
            corps = chapeau + corps
        articles.append([numero, chemin(), [x for x in corps if x]])
        chapeau = None
    else:
        ajoute(contenu)
    note = max(0, note + contenu.count("[") - contenu.count("]"))
range_chapeau()

json.dump({"id": ident, "articles": [[n, c, "\n".join(t)] for n, c, t in articles]}, open(sortie, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
print(len(articles), "articles,", sum(not c.startswith(ANNEXES) for _, c, _ in articles), "hors textes reproduits")
