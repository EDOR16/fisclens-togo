"""Extrait le texte d'un code mis en page sur une seule colonne, avec ses tableaux.

Usage : python3 -I extraire_page_simple.py <code.pdf> <texte.txt> [tableaux.txt]

`pdftotext -layout` garde l'ordre de lecture d'une page à une colonne, mais ses
tableaux n'ont plus de cellules une fois les blancs retirés. Le fichier de
tableaux donne leurs lignes ; chacun est comparé, mot pour mot et chiffre pour
chiffre, à ce qu'il remplace dans la page, et le script s'arrête au moindre écart.
Les sous-titres centrés (« 5. - Retenue sur les traitements ») deviennent des
paragraphes du plan au lieu de s'ajouter à l'article précédent.
"""
import collections
import re
import subprocess
import sys

pdf, sortie = sys.argv[1], sys.argv[2]
pages = subprocess.run(["pdftotext", "-layout", pdf, "-"], capture_output=True, text=True, check=True).stdout.split("\f")


def serre(l):
    return re.sub(r"\s+", " ", l).strip()


def mots(texte):
    return collections.Counter(re.findall(r"[\w%$]+", texte))


tableaux = []
if len(sys.argv) > 3:
    for l in open(sys.argv[3], encoding="utf-8"):
        l = l.rstrip("\n")
        if l.startswith("@="):  # écart relevé avec la loi promulguée
            p, page_, promulgue = [x.strip() for x in l[2:].split(" ; ")]
            if pages[int(p) - 1].count(page_) != 1:
                sys.exit(f"page {p} : « {page_} » introuvable")
            pages[int(p) - 1] = pages[int(p) - 1].replace(page_, promulgue)
        elif l.startswith("@@"):
            p, debut, fin = [x.strip() for x in l[2:].split(" ; ")]
            tableaux.append((int(p), debut, fin, []))
        elif l and not l.startswith("#"):
            tableaux[-1][3].append(l)

for p, debut, fin, rangs in tableaux:
    lignes = pages[p - 1].split("\n")
    trouve = None
    for i in range(len(lignes)):
        if not serre(lignes[i]).startswith(debut):
            continue
        for j in range(i, len(lignes)):
            if serre(lignes[j]).startswith(fin) and mots(" ".join(lignes[i:j + 1])) == mots(" ".join(rangs)):
                trouve = (i, j)
        if trouve:
            break
    if not trouve:
        sys.exit(f"page {p} : le tableau « {debut} » ne correspond pas à la page")
    lignes[trouve[0]:trouve[1] + 1] = rangs
    pages[p - 1] = "\n".join(lignes)

SOUS_TITRE = re.compile(r"\s*((?:\d{1,2}\. ?-|[A-F]/)\s*[A-ZÀ-Ý].*)$")
resultat, numerote = [], ""
for page in pages:
    lignes, i = page.split("\n"), 0
    rendu = []
    while i < len(lignes):
        l = lignes[i]
        m = SOUS_TITRE.match(l)
        if m and not serre(l).endswith(";"):
            titre = m.group(1)
            # Un sous-titre long se poursuit, centré, sur la ligne suivante.
            while i + 1 < len(lignes) and re.match(r"\s{7,}\S", lignes[i + 1]) and not re.match(r"\s*(\d+\s*$|Art)", lignes[i + 1]) and not SOUS_TITRE.match(lignes[i + 1]):
                i += 1
                titre += " " + lignes[i].strip()
            if titre[0].isdigit():
                numerote = serre(titre)
                rendu.append(f"Paragraphe {numerote}")
            else:  # « A/ Principe » : sous-titre du paragraphe numéroté qui précède
                rendu.append(f"Paragraphe {numerote} : {serre(titre)}")
        else:
            rendu.append(serre(l))
        i += 1
    resultat.append("\n".join(rendu))
# « Art.92 Bis. - » : même écriture du rang que dans les autres codes.
LATIN = r"Undecies|Duodecies|Bis|Ter|Quater|Quinquies|Sexies|Septies|Octies|Nonies|Decies"
texte = "\f".join(resultat)
texte = re.sub(rf"(?<![^\n\f])Art\.? ?(\d+(?: à \d+)?)\.? ?({LATIN})\b(?: ([a-z])(?=\.))?", lambda m: f"Art.{m[1]} {m[2].lower()}" + (f" {m[3].upper()}" if m[3] else ""), texte, flags=re.I)
open(sortie, "w", encoding="utf-8").write(texte)
print(len(pages), "pages,", len(tableaux), "tableaux vérifiés")
