"""Extrait le texte d'un code mis en page sur une seule colonne, avec ses tableaux.

Usage : python3 -I extraire_page_simple.py <code.pdf> <texte.txt> [tableaux.txt]

`pdftotext -layout` garde l'ordre de lecture d'une page à une colonne, mais ses
tableaux n'ont plus de cellules une fois les blancs retirés. Le fichier de
tableaux donne leurs lignes ; chacun est comparé, mot pour mot et chiffre pour
chiffre, à ce qu'il remplace dans la page, et le script s'arrête au moindre écart.
Les sous-titres centrés (« 5. - Retenue sur les traitements ») deviennent des
paragraphes du plan au lieu de s'ajouter à l'article précédent. La ligne
« @# page ; intitulé » du fichier de tableaux annonce des textes annexés : à
partir de cette page, chaque texte est rangé sous son titre et sa loi d'origine.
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


tableaux, annexes, plan_annexes = [], None, ""
if len(sys.argv) > 3:
    for l in open(sys.argv[3], encoding="utf-8"):
        l = l.rstrip("\n")
        if l.startswith("@-"):  # en-tête répété en haut des pages
            entete = serre(l[2:])
            pages = ["\n".join(x for x in pg.split("\n") if serre(x) != entete) for pg in pages]
        elif l.startswith("@+"):  # annexe placée au milieu du code : gardée comme un article
            p, debut, nom = [x.strip() for x in l[2:].split(" ; ")]
            pg = pages[int(p) - 1].split("\n")
            k = [i for i, x in enumerate(pg) if serre(x) == debut]
            if len(k) != 1:
                sys.exit(f"page {p} : annexe « {debut} » introuvable")
            pg[k[0]] = f"@@ANNEXE@@{nom}"
            pages[int(p) - 1] = "\n".join(pg)
        elif l.startswith("@="):  # écart relevé avec la loi promulguée
            p, page_, promulgue = [x.strip() for x in l[2:].split(" ; ")]
            if pages[int(p) - 1].count(page_) != 1:
                sys.exit(f"page {p} : « {page_} » introuvable")
            pages[int(p) - 1] = pages[int(p) - 1].replace(page_, promulgue)
        elif l.startswith("@#"):
            annexes, plan_annexes = [x.strip() for x in l[2:].split(" ; ")]
            annexes = int(annexes)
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
if annexes:
    # « 3.1. Taxe sur les véhicules de luxe » puis « [NB - Loi de finances rectificative pour 2018] ».
    TITRE_ANNEXE = re.compile(r"\s*\d{1,2}\.(?:\d\.)? (?=[A-ZÀ-Ý])(.*)$")
    for k in range(annexes - 1, len(pages)):
        lignes, rendu, i = pages[k].split("\n"), [], 0
        while i < len(lignes):
            m = TITRE_ANNEXE.match(lignes[i])
            suite = [x for x in lignes[i + 1:] if x.strip()][:2] if m else []
            # Le titre tient sur une ou deux lignes, juste avant la mention de sa loi.
            nb = next((n for n, x in enumerate(suite) if x.strip().startswith("[NB")), None)
            groupe = m and any(TITRE_ANNEXE.match(x) for x in suite)
            if m and nb is not None and not groupe:
                titre = " ".join([m.group(1)] + [x.strip() for x in suite[:nb]])
                loi = re.sub(r"^\[NB\s*\S\s*|\]?$", "", suite[nb].strip()).strip()
                while not lignes[i].strip().startswith("[NB"):
                    i += 1
                rendu += ["", f"@@TEXTE@@{plan_annexes} › {titre} ({loi})", ""]
            elif groupe:
                pass  # titre de groupe : repris par les textes qui suivent
            else:
                rendu.append(lignes[i])
            i += 1
        pages[k] = "\n".join(rendu)

    # « 4) Obligations déclaratives » centré : intitulé, et non un alinéa de l'article qui précède.
    pages = [re.sub(r"(?m)^ {12,}(?=\d{1,2}\) [A-ZÀ-Ý][^\n]*[^;:.,\n]$)", "Paragraphe ", p) for p in pages]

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
texte = "\f".join(resultat).replace("\uf0b7", "•")
texte = re.sub(rf"(?<![^\n\f])Art\.? ?(\d+(?: à \d+)?)\.? ?({LATIN})\b(?: ([a-z])(?=\.))?", lambda m: f"Art.{m[1]} {m[2].lower()}" + (f" {m[3].upper()}" if m[3] else ""), texte, flags=re.I)
open(sortie, "w", encoding="utf-8").write(texte)
print(len(pages), "pages,", len(tableaux), "tableaux vérifiés")
