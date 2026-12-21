"""Découpe les textes portugais de la Guinée-Bissau en articles.

Usage : python3 -I decouper_pt.py <dossier des PDF> <src/data/textes>

- gw-douane : Código das Alfândegas da CEDEAO (code-cedeao.pdf), une colonne.
- gw-douane-uemoa : Código aduaneiro comunitário da UEMOA (code-uemoa-pt.pdf), une colonne.
- gw-iva, gw-iec : Leis n.º 4/2022 e 6/2022, deux colonnes ; chaque colonne est lue à part.
  La page 48 du Código do IVA est une image, recopiée dans page-48-iva-gw.txt ;
  les tableaux en annexe (images) sont recopiés ci-dessous.
Même sortie que decouper_articles.py. Dépend de poppler (pdftotext).
"""
import json
import os
import re
import subprocess
import sys

SRC, SORTIE = sys.argv[1], sys.argv[2]
ICI = os.path.dirname(os.path.abspath(__file__))


def pdf(nom, *args):
    return subprocess.run(["pdftotext", *args, os.path.join(SRC, nom), "-"], capture_output=True, text=True, check=True).stdout


def colonnes(nom, debut, fin, remplacees={}):
    r = []
    for p in range(debut, fin + 1):
        if p in remplacees:
            r.append(remplacees[p])
            continue
        for x in (0, 298):
            r.append(pdf(nom, "-f", str(p), "-l", str(p), "-r", "72", "-x", str(x), "-y", "50", "-W", "298", "-H", "780"))
    return "\n".join(r)


RANG = {"livro": 0, "titulo": 1, "capitulo": 2, "secao": 3}
PLAN = re.compile(r"^\s*(LIVRO|Livro|T[IÍ]TULO|Título|CAP[IÍ]TULO|Capítulo|SEC?[CÇ][ÃA]O|Sec?ção)\s*((?:\(\d\)\s*)?(?:[IVX]+|\d+|PRIMEIRO)\b.*)$")
ART = re.compile(r"^\s*(?:ARTIGO|Artigo) (PRIMEIRO|\d+)\s*(?:\.?º|:|;|(?=D))?\s*(.*)$")
NOUVELLE = re.compile(r"^(\d+(\.\d+)*[.)-]|\d+-\d+|[a-z]{1,2}\s?[.)]|[ivx]+[.)]|[-–•▪]|P\d+/|TABELA|\d\.º trimestre)")


def cle(mot):
    m = mot.lower()
    return "livro" if m == "livro" else "titulo" if m[0] == "t" else "capitulo" if m[0] == "c" else "secao"


def recoller(lignes):
    out = []
    for l in lignes:
        l = re.sub(r"\s+", " ", l).strip()
        if not l:
            continue
        if out and not NOUVELLE.match(l):
            out[-1] += ("" if re.search(r"\w-$", out[-1]) and l[:1].islower() else " ") + l
        else:
            out.append(l)
    return "\n".join(out)


def decouper(texte, un_titre_par_ligne, attendus, trous=()):
    """un_titre_par_ligne : l'intitulé suit sur la ligne d'après (IVA, IEC)."""
    lignes = [l for l in texte.replace("\f", "\n").splitlines() if not re.fullmatch(r"\s*\d{1,3}\s*", l)]
    plan, articles, corps, titre, i, suivant = {}, [], None, "", 0, 1

    def fermer():
        if articles:
            articles[-1][2] = "\n".join(x for x in (titre, recoller(corps)) if x)

    while i < len(lignes):
        l = lignes[i]
        a = ART.match(l)
        n = 1 if a and a[1] == "PRIMEIRO" else int(a[1]) if a else None
        while suivant in trous:
            suivant += 1
        # Un renvoi (« Artigo 159º, número 1. ») n'a pas le numéro attendu.
        if a and n == suivant:
            fermer()
            suivant, corps, titre = n + 1, [], a[2].strip()
            articles.append([str(n), " › ".join(plan[k] for k in sorted(plan)), ""])
            if not titre and un_titre_par_ligne:
                i += 1
                titre = lignes[i].strip()
            i += 1
            continue
        p = PLAN.match(l)
        if p and not re.search(r"\.{5}", l):
            suite, i = [l.strip()], i + 1
            # L'intitulé peut occuper les lignes suivantes, en capitales ou jusqu'à une ligne vide.
            while i < len(lignes) and lignes[i].strip() and not ART.match(lignes[i]) and not PLAN.match(lignes[i]):
                if len(suite) > 3:
                    raise SystemExit(f"intitulé trop long : {suite}")
                suite.append(lignes[i].strip())
                i += 1
            k = RANG[cle(p[1])]
            plan = {r: v for r, v in plan.items() if r < k}
            plan[k] = re.sub(r"\s+", " ", " ".join(suite)).replace(" :", ":")
            continue
        if corps is not None:
            corps.append(l)
        i += 1
    fermer()
    nums = [int(a[0]) for a in articles]
    if nums != [n for n in range(1, attendus + 1) if n not in trous]:
        raise SystemExit(f"numérotation : {nums}")
    vides = [a[0] for a in articles if len(a[2]) < 25]
    print(len(articles), "articles ; très courts :", vides)
    return articles


def ecrire(ident, articles):
    with open(os.path.join(SORTIE, f"{ident}.json"), "w", encoding="utf-8") as f:
        json.dump({"id": ident, "articles": articles}, f, ensure_ascii=False, separators=(",", ":"))


t = pdf("code-cedeao.pdf", "-layout")
ecrire("gw-douane", decouper(t[t.index("TÍTULO I: DISPOSIÇÕES GERAIS"):], False, 313, trous=(85,)))

t = pdf("code-uemoa-pt.pdf", "-layout")
ecrire("gw-douane-uemoa", decouper(t, False, 189, trous=(56,)))

page48 = open(os.path.join(ICI, "page-48-iva-gw.txt"), encoding="utf-8").read()
t = colonnes("iva-lgt-2022.pdf", 39, 50, {48: page48})
loi, code = t[t.index("Aprovação do código do IVA") - 30:].split("CÓDIGO DO IMPOSTO SOBRE O\nVALOR ACRESCENTADO\n", 1)
code, annexe = re.split(r"\nANEXO I\n", code)
preambule = decouper(loi[loi.index("ARTIGO 1.º"):], True, 7)
arts = [[f"Lei 4/2022, {n}", "Lei n.º 4/2022, que aprova o Código do IVA", x] for n, _, x in preambule] + decouper(code, True, 48)
arts.append(["Anexo I", "Anexos", "Bens e serviços sujeitos à taxa de 10 %\n" + recoller(annexe.splitlines())])
ANEXO2 = open(os.path.join(ICI, "anexo-2-iva-gw.txt"), encoding="utf-8").read().strip()
arts.append(["Anexo II", "Anexos", ANEXO2])
ecrire("gw-iva", arts)

t = colonnes("iec-rgit-2022.pdf", 29, 33)
arts = decouper(t[t.index("CAPÍTULO I\n"):].split("\nANEXO\n")[0], True, 30)
arts.append(["Anexo", "Tabela do Imposto Especial de Consumo", open(os.path.join(ICI, "anexo-iec-gw.txt"), encoding="utf-8").read().strip()])
ecrire("gw-iec", arts)
