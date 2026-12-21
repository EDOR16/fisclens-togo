"""Découpe un code (texte extrait par `pdftotext`, sans -layout) en articles.

Usage : python3 -I decouper_articles.py <texte.txt> <sortie.json> <identifiant> [--annote]

--annote : code annoté, où des textes d'application sont insérés entre les
articles (voir `ranger`).
--debut=N : le sommaire occupe les pages avant N ; elles sont ignorées, et les lignes
à points de conduite du code (« Taux général …… 17,5 % ») sont alors gardées.
--annexes=N : à partir de la page N, des lois, décrets et circulaires sont reproduits à
la suite du code ; leurs articles sont rangés sous l'intitulé de leur texte.
--paragraphe-texte : « Paragraphe 3 » en début de ligne fait partie de l'article, pas du plan.
--reperes=fichier : lignes « page ; début de ligne ; nom » ; à cet endroit commence
un texte sans numéro d'article, gardé comme un article portant ce nom.
« @@SUITE@@ » (voir extraire_colonnes.py) : intitulé d'un texte d'application inséré
dans le code ; il reste dans l'article qui précède et n'entre pas dans le plan.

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
ANNOTE = "--annote" in sys.argv[4:]
option = {k: int(v) for k, v in (a[2:].split("=") for a in sys.argv[4:] if "=" in a and not a.startswith("--reperes"))}
REPERES = next((a.split("=", 1)[1] for a in sys.argv[4:] if a.startswith("--reperes=")), None)
DEBUT, ANNEXES = option.get("debut"), option.get("annexes")
MARQUE = "@@ANNEXES@@"
pages = open(src, encoding="utf-8", errors="ignore").read().split("\f")
TEXTE, SUITE = "@@TEXTE@@", "@@SUITE@@"
if REPERES:
    for l in open(REPERES, encoding="utf-8"):
        if l.strip() and not l.startswith("#"):
            p, debut, nom = [x.strip() for x in l.split(" ; ")]
            if pages[int(p) - 1].count("\n" + debut) != 1:
                sys.exit(f"page {p} : « {debut} » introuvable")
            pages[int(p) - 1] = pages[int(p) - 1].replace("\n" + debut, f"\n@@ANNEXE@@{nom}\n{debut}")
AVEC_SUITE = any(SUITE in p for p in pages)
TEXTE_ANNEXE = re.compile(r"\s*(LOI|ORDONNANCE|D[EÉ]CRET|ARR[EÊ]T[EÉ]|(?:LETTRE )?CIRCULAIRE|INSTRUCTION|D[EÉ]CISION|CONVENTION)\s+(?!:)\S")
# Fin de l'intitulé d'un texte reproduit : son auteur, ses visas, sa formule d'adoption.
FIN_INTITULE = re.compile(r"^(LE PR|LE MINISTRE|LE DIRECTEUR|L['’]Assemblée|Le Parlement|Le Président|PRESIDENCE|V[Uu]\b|A\s*$|A M|L['’]ASSEMBL|La présente|ARTICLE\b|CHAPITRE\b|AUTRES DISPOSITIONS|DISPOSITIONS RELATIVES|Monsieur|Mesdames|Messieurs|ARR[EÊ]T|D[EÉ]CID)")
if ANNEXES:
    # Chaque texte reproduit commence en haut d'une page, par son intitulé.
    for k in range(ANNEXES - 1, len(pages)):
        if TEXTE_ANNEXE.match(pages[k]):
            pages[k] = TEXTE + pages[k].lstrip()
    pages[ANNEXES - 1] = MARQUE + "\n" + pages[ANNEXES - 1]
lignes = "\n".join(pages[(DEBUT or 1) - 1:]).splitlines()
lignes = [re.sub(r"^(\s*Art\.)-(?=\d)", r"\1", l) for l in lignes]  # « Art.-392-7.- »
# « Chapitre 4 - (Loi n°…) Taxe … » : la loi qui a créé le chapitre passe après l'intitulé.
lignes = [re.sub(r"^(\s*Chapitre \d+ - )(\(Loi n°[^()]+\)) (\S.*)$", r"\1\3 \2", l) for l in lignes]
lignes = [l.replace("\u2010", "-").replace("\u00ad", "").rstrip() for l in lignes]
# « Article 116 (nouveau) bis.- » : la mention ne fait pas partie du numéro.
lignes = [re.sub(r"^(\s*Article\s+(?:[LPC]\s*)?\d+)\s*\(nouveau\)\s+(bis|ter|quater|quinquies)\b", r"\1 \2", l) for l in lignes]
lignes = [re.sub(r"^(\s*Article\s+(?:[LPC]\s*)?\d+(?: (?:bis|ter|quater|quinquies))?)\s*\(nouveau\)\s*\.", r"\1.", l) for l in lignes]

# En-têtes et pieds de page : lignes courtes très répétées, numéros de page seuls.
freq = collections.Counter(l.strip() for l in lignes if l.strip())
repetees = {l for l, n in freq.items() if n >= 15 and 15 <= len(l) < 140 and not re.match(r"^(Art|ARTICLE|Article|Abrog)", l)}
lignes = [l for l in lignes if l.strip() not in repetees and not re.fullmatch(r"\s*(\d{1,4}|-\s*\d+\s*-|Page \d+.*)\s*", l)]

SUFFIXE = r"(?:\s*(?:bis|ter|quater|quinquies|sexies|septies|octies|nonies|decies|undecies|duodecies|[A-Z])\b\s*\d*)?"
NUM = r"(?P<num>(?:[LPC]\s*[\.\-]?\s*)?(?:\d+|1er|premier)" + SUFFIXE + r"(?:\s*[\.\-]\s*\d+)*" + SUFFIXE + r"(?:\s+(?:à|et)\s+\d+" + SUFFIXE + ")?)"
ART = re.compile(r"^\s*(?:ARTICLE|Article|Art)\s*\.?\s*" + NUM + r"(?:\s+\d{1,3}(?=\s*:))?\s*(?:[\.\-–:)]|\(|$|(?=Abrog))\s*[\.\-–:]*\s*(?P<corps>.*)$")
# Rang d'un intitulé : chiffres romains ou arabes, ou « premier », « unique »…
RANG = r"(?:[IVXLC]+|\d{1,3}|PREMIER|Premier|premier|UNIQUE|Unique|unique|PRELIMINAIRE|PRÉLIMINAIRE|Préliminaire|1er|1ER)\b"
NIVEAUX = [
    (0, re.compile(r"^\s*(LIVRE|Livre\s+(?:\d+|[IVX]+|premier|Premier)\s*(?:[:\-–]|$))")),
    (1, re.compile(r"^\s*(PARTIE|(?:PREMI[EÈ]RE|DEUXI[EÈ]ME|TROISI[EÈ]ME|QUATRI[EÈ]ME|CINQUI[EÈ]ME) PARTIE)\b")),
    (2, re.compile(r"^\s*(TITRE|Titre)\s+" + RANG)),
    (3, re.compile(r"^\s*(DIVISION|Division|SOUS-TITRE)\s+" + RANG)),
    (4, re.compile(r"^\s*(CHAPITRE|Chapitre)\s+" + RANG)),
    (5, re.compile(r"^\s*(SECTION|Section)\s+" + RANG)),
    (6, re.compile(r"^\s*(SOUS-SECTION|Sous-section|SOUS SECTION|Paragraphe|PARAGRAPHE)\s+" + RANG)),
    (6, re.compile(r"^\s*§\s?\d{1,2}(?:\s+-|\.)\s")),
    (7, re.compile(r"^\s*¤ ")),  # intitulé sans rang, marqué par le script de préparation
]
if "--paragraphe-texte" in sys.argv[4:]:  # « Paragraphe 3 » fait partie des articles
    NIVEAUX = [n for n in NIVEAUX if "Paragraphe" not in n[1].pattern]


FIN_ARTICLES = re.compile(r"^(ANNEXES?\b|CIRCULAIRE\b|TABLE DES MATI|TABLE ANALYTIQUE|SOMMAIRE\b|INDEX\b|LISTE DES TEXTES)")

def numero(m):
    brut = re.sub(r"[\s\.\-–:]+$", "", m.group("num"))
    return re.sub(r"\s+", " ", brut).replace("premier", "1er").strip()

# Intitulé réduit à son rang et répété à chaque page (« PARTIE I ») : en-tête courant.
_rangs = collections.Counter(l.strip() for l in lignes if re.fullmatch(r"\s*\S+\s+[IVXLC0-9]+\.?\s*", l) and any(rx.match(l.strip()) for _, rx in NIVEAUX))
lignes = [l for l in lignes if _rangs.get(l.strip(), 0) < 25]

# Les parties ne sont un niveau sous le livre que si le code a des livres.
AVEC_LIVRES = any(NIVEAUX[0][1].match(l.strip()) for l in lignes)
chemin = [""] * 8
articles = []
courant = None
loi_courante = ""
loi_explicite = False
en_annexe = False
# Dans les textes reproduits à la suite du code, ces intitulés font partie de leur propre plan.
if AVEC_SUITE and MARQUE in (l.strip() for l in lignes):
    _k = next(k for k, l in enumerate(lignes) if l.strip() == MARQUE)
    lignes[_k:] = [l.strip()[len(SUITE):] if l.strip().startswith(SUITE) else l for l in lignes[_k:]]
i = 0
while i < len(lignes):
    l = lignes[i]
    s = l.strip()
    if s == MARQUE:
        en_annexe = True
        courant = None
        i += 1
        continue
    if s.startswith(SUITE):
        if courant is not None:
            courant[2].append("\n" + s[len(SUITE):])
        i += 1
        continue
    if s.startswith(TEXTE):  # texte reproduit en annexe : son intitulé tient lieu de livre
        titre = [s[len(TEXTE):].strip()]
        while i + 1 < len(lignes) and len(titre) < 8:
            suiv = lignes[i + 1].strip()
            if not suiv or suiv.startswith(("@@", "[")) or titre[-1].endswith(".") or FIN_INTITULE.match(suiv) or ART.match(suiv) or any(rx.match(suiv) for _, rx in NIVEAUX):
                break
            titre.append(suiv)
            i += 1
        chemin = [re.sub(r"\s+", " ", " ".join(titre)).strip(" .")] + [""] * 7
        loi_courante, courant = "", None
        i += 1
        continue
    if s.startswith("@@ANNEXE@@"):  # annexe placée au milieu du code
        courant = [s[10:].strip(), chemin[0], []]
        articles.append(courant)
        i += 1
        continue
    if AVEC_SUITE and s == "Dispositions finales":
        chemin, courant = [s] + [""] * 7, None
        i += 1
        continue
    if not DEBUT and re.search(r"\.{5,}|…{3,}", s):  # sommaire
        i += 1
        continue
    # Lois de finances reproduites en annexe, chacune avec sa propre numérotation.
    loi_annexe = re.fullmatch(r"LOI DES? FINANCES (20\d\d)", s)
    if loi_annexe:
        loi_courante = f"LF {loi_annexe.group(1)}"
        chemin = [s] + [""] * 7
        courant = None
        loi_explicite = False
        i += 1
        continue
    niveau = next((n for n, rx in NIVEAUX if rx.match(s)), None)
    if en_annexe:
        niveau = None if niveau is not None and niveau < 2 else niveau
    if niveau is not None and niveau <= 2:
        loi_courante = ""
        if chemin[0].startswith("LOI D"):
            chemin[0] = ""
    if niveau == 1 and not AVEC_LIVRES:  # sans livres, la partie est le premier niveau
        niveau = 0
    if niveau is not None and re.search(r"\s\d{1,4}$", s) and len(s.split()) > 3:  # sommaire sans points de conduite
        i += 1
        continue
    if niveau is not None and len(s) < (300 if s.startswith("Paragraphe ") or re.search(r"\(Loi n°[^()]+\)$", s) else 160):
        titre = s
        # Intitulé poursuivi sur les lignes suivantes, en majuscules.
        while i + 1 < len(lignes):
            seul = re.fullmatch(r"\S+\s+\S+\s*[:\-–.]?", titre.strip()) is not None
            # « CHAPITRE II », ligne vide (ou numéro de page), puis l'intitulé.
            if seul and not lignes[i + 1].strip():
                j = i + 1
                while j < len(lignes) and j <= i + 3 and (not lignes[j].strip() or re.fullmatch(r"\s*\d{1,4}\s*", lignes[j])):
                    j += 1
                if j < len(lignes) and lignes[j].strip() and not ART.match(lignes[j]) and not any(rx.match(lignes[j].strip()) for _, rx in NIVEAUX):
                    i = j - 1
            suiv = lignes[i + 1].strip()
            lettres = sum(c.isalpha() for c in suiv)
            if not suiv or len(suiv) > 120 or ART.match(suiv) or any(rx.match(suiv) for _, rx in NIVEAUX) or lettres < 2:
                break
            # « Titre 1 : » seul (intitulé à la ligne), ligne coupée qui reprend en minuscule,
            # ou suite en majuscules.
            coupe = (suiv[:1].islower() or re.search(r"\s(?:des|de|du|la|les|et|à|sur)$", titre)) and not re.search(r"[\.:;]$", titre)
            if not (seul or coupe or sum(c.isupper() for c in suiv) >= 0.7 * lettres):
                break
            titre = f"{titre} {suiv}" if (coupe and not seul) or titre.rstrip().endswith((":", "-", "–")) or len(titre.split()) > 4 or re.match(r"\S+\s+\S+?\s*[:–]\s*\w", titre) else f"{titre} : {suiv}"
            i += 1
        if AVEC_SUITE and i + 1 < len(lignes) and re.fullmatch(r"\(Loi n°[^()]+\)", lignes[i + 1].strip()):
            titre += " " + lignes[i + 1].strip()  # loi qui a créé le chapitre
            i += 1
        chemin[niveau] = re.sub(r":\s*:", ":", re.sub(r"\s+", " ", titre)).removeprefix("¤ ")
        # Césures et tirets de mise en page restés dans l'intitulé (« RELA-TIVES », « ET DE - REPARTITION »).
        chemin[niveau] = re.sub(r"\b(RELA|INDUS|ADMINIS)-\s?(?=TIVE|TRIE|TRATI)", r"\1", chemin[niveau])
        chemin[niveau] = re.sub(r"\s+-$", "", re.sub(r"(?<=\b(?:DE|ES)) - (?=[A-ZÀ-Ý]{3})", " ", chemin[niveau]))
        for k in range(niveau + 1, len(chemin)):
            chemin[k] = ""
        i += 1
        continue
    # Annexes, circulaires, tables : hors articles, rien n'est repris jusqu'à l'article suivant.
    if FIN_ARTICLES.match(s) and not AVEC_SUITE:
        courant = None
        i += 1
        continue
    # Loi de finances reproduite en annexe : l'article garde le nom de sa loi (« 44 LFI 2026 »).
    loi = re.fullmatch(r"\s*Art(?:icle)?\.?\s+(\d+)\s+(LFI?\s+20\d\d)\s*", l)
    if loi:
        courant = [f"{loi.group(1)} {loi.group(2).replace('LFI', 'LF')}", " › ".join(c for c in chemin if c), []]
        articles.append(courant)
        loi_explicite = True
        i += 1
        continue
    m = ART.match(l)
    # « Article 14 (nouveau) » cité par un article de la loi : c'est son contenu, pas un article à part.
    if m and loi_courante and courant and loi_explicite and re.search(r"nouveau|ancien", l, re.I):
        m = None
        courant[2].append(l)
        i += 1
        continue
    if m:
        courant = [numero(m) + (f" {loi_courante}" if loi_courante else ""), " › ".join(c for c in chemin if c), [re.sub(r"^(?=art(?:icle)?\.?\s*\d+[^()]{0,40}\))", "(", m.group("corps") or "", flags=re.I)]]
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
        elif re.search(r"\b(?:ci|celui|celle|ceux|celles|procès|sous|au|vice|avant|après|demi|non|quasi|peut|dit)-$", texte, re.I) and s[:1].islower():
            texte += s  # « ci- » / « dessus » : trait d'union du mot, pas une césure
        elif texte.endswith("-") and s[:1].islower():
            texte = texte[:-1] + s
        elif re.search(r"\d-$", texte) and s[:1].isdigit():  # « n° 2025- » / « 44 »
            texte += s
        elif re.match(r"^([-•–▪]|\d+[°\)\.]|[a-z]\)|[IVX]+[\.\-])\s", s) or re.search(r"[\.:;]$", texte) or re.search(r"(?:^|\n)▪ [^\n]* \| [^\n]*$", texte):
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

def valeur(num):
    m = re.match(r"\D*?(\d+)", num)
    if m:
        return int(m.group(1))
    return 1 if num.startswith("1er") else None


ANNEXE = "Textes reproduits à la suite du code dans le document officiel"


def ranger(articles):
    """Garde les articles du code dans leur suite.

    Les codes annotés insèrent des textes d'application (décrets, arrêtés) dont
    la numérotation repart à 1 au milieu du code : ils sont rattachés, tels quels,
    à l'article du code qui les précède. Une numérotation qui repart sans que la
    suite du code reprenne ensuite marque un autre texte : il est gardé à part.
    Corrige aussi un renvoi de note collé au numéro (« 10210 » pour « 102 »).
    """
    sortie, suite, i, annexe = [], None, 0, False
    while i < len(articles):
        num, ch, texte = articles[i]
        if annexe:
            sortie.append([num, ANNEXE + (" › " + ch if ch else ""), texte])
            i += 1
            continue
        v = valeur(num)
        if suite is None or v is None:
            sortie.append([num, ch, texte])
            suite = v if v is not None else suite
            i += 1
            continue
        if v > suite + 200:
            chiffres = re.match(r"\D*?(\d+)", num).group(1)
            for k in range(len(chiffres) - 1, 0, -1):
                p = int(chiffres[:k])
                if suite <= p <= suite + 30:
                    num, v = num.replace(chiffres, chiffres[:k], 1), p
                    break
        if not ANNOTE or suite - 3 <= v <= suite + 200:
            sortie.append([num, ch, texte])
            suite = max(suite, v) if ANNOTE else v
            i += 1
            continue
        retour = next((j for j in range(i + 1, min(i + 150, len(articles))) if (w := valeur(articles[j][0])) is not None and suite <= w <= suite + 40), None)
        if retour is not None and sortie:
            insere = "\n".join(f"Article {n} : {t}" for n, _, t in articles[i:retour])
            sortie[-1][2] += "\n\n[Texte d'application reproduit à la suite de cet article dans le code]\n" + insere
            i = retour
            continue
        # Un autre texte commence (code minier, code des investissements, arrêté…) :
        # ce texte et tout ce qui suit sont signalés comme reproduits à la suite du code.
        annexe = True
    return sortie


# Titre d'une loi de finances omis par l'édition : l'article qui prend effet une année
# antérieure à celle de la section où il se trouve (« Pour compter du 1er janvier 2017 »
# sous « LOI DES FINANCES 2018 ») est rattaché à la loi de cette année-là.
section = annee = None
for a in resultat:
    m = re.fullmatch(r"(.+) LF (20\d\d)", a[0])
    if not m:
        section = annee = None
        continue
    if m.group(2) != section:
        section = annee = m.group(2)
    effet = re.match(r"\W*Pour compter du\W+\S+ janvier (20\d\d)", a[2], re.I)
    if effet:
        annee = min(effet.group(1), section)
    if annee != section:
        a[0] = f"{m.group(1)} LF {annee}"
        a[1] = f"LOI DES FINANCES {annee}" + (" › " + a[1].split(" › ", 1)[1] if " › " in a[1] else "")
resultat = ranger(resultat)
json.dump({"id": ident, "articles": resultat}, open(out, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
print(ident, len(resultat), "articles", sum(len(a[2]) for a in resultat), "caractères")
