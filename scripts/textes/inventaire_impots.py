"""Recense les impôts, taxes et droits prévus par chaque code découpé.

Usage : python3 -I inventaire_impots.py <dossier src/data/textes> <sortie.json>

Pour chaque article, l'impôt est le premier intitulé de son chemin (livre ›
titre › chapitre › section) qui nomme un impôt au singulier (« Impôt sur les
sociétés », « Taxe foncière »…) ; les intitulés de regroupement (« Impôts
directs », « Autres taxes », « Dispositions communes ») sont passés. Les
articles qui se suivent sous le même impôt forment une entrée, avec le premier
et le dernier article. Rien n'est inventé : chaque libellé est l'intitulé du
code, chaque entrée renvoie à ses articles.
"""
import json
import os
import re
import sys
import unicodedata

dossier, sortie = sys.argv[1], sys.argv[2]

NOM = re.compile(r"\b(imp[oô]ts?|taxes?|droits?\s+(?:d['’]|de |des |du |sur |fixes?|proportionnels?)|surtaxes?|contributions?|redevances?|pr[ée]l[èe]vements?|retenues?|patentes?|licences?|vignettes?|accises?|timbres?|minimum|centimes|cotisations?|tva|irpp|irvm|ircm|its|iuts|synth[ée]tique)\b", re.I)
# Intitulés de regroupement ou de procédure : jamais un impôt.
HORS = re.compile(r"^(d[eu]s?\s|de\s+l['’]|de\s+la\s|principes?\b|exclusions?\b|limitations?\b|modalit[ée]s?\b|r[ée]ductions?\b|cr[ée]dits?\s+d['’]imp|calcul\b|[ée]tablissement\b|taux\b|base\b|liquidation\b|exon[ée]rations?\b|exemptions?\b|visa\b|dispositions?\b|obligations?\b|proc[ée]dures?\b|r[ée]gimes?\s+(d['’]incitation|particuliers?|sp[ée]ciaux|d['’]imposition|fiscaux?\s+(privil|d[ée]rog|particul))|sanctions?\b|contr[oô]le\b|contentieux\b|recouvrement\b|garanties?\b|textes reproduits|droits?\s+(de\s+visite|d['’]enqu[eê]te|de\s+communication|de\s+reprise|de\s+titre)|g[ée]n[ée]ralit[ée]s\b|d[ée]finitions?\b|champ d)", re.I)
# Regroupements : passés quand un niveau plus bas nomme l'impôt.
REGROUPEMENT = re.compile(r"^(autres?\b|imp[oô]ts?\s+(directs?|indirects?|d['’][ée]tat|locaux|et\s+taxes|r[ée]els|des\s+collectivit|cat[ée]goriels|[ée]tablis\s+par|au\s+profit|sur\s+les\s+revenus?$|sur\s+le\s+revenu$)|taxes?\s+(assimil|diverses|affect)|fiscalit[ée]\b)", re.I)
PLURIEL = re.compile(r"^(imp[oô]ts|taxes|droits|contributions|redevances|pr[ée]l[èe]vements|retenues)\b", re.I)
RANG = re.compile(r"^\s*(LIVRE|Livre|PARTIE|(?:PREMI[EÈ]RE|DEUXI[EÈ]ME|TROISI[EÈ]ME|QUATRI[EÈ]ME|CINQUI[EÈ]ME) PARTIE|TITRE|Titre|CHAPITRE|Chapitre|SECTION|Section|SOUS-SECTION|Sous-section|SOUS SECTION|Paragraphe|PARAGRAPHE|DIVISION|Division)\b\s*([IVXLC0-9]+(?:\s*(?:bis|ter))?|(?i:premi[eè]re?|deuxi[eè]me|troisi[eè]me|quatri[eè]me|cinqui[eè]me|sixi[eè]me|septi[eè]me|huiti[eè]me|neuvi[eè]me|dixi[eè]me|unique|1er|pr[eé]liminaire))?\b\s*[\.:\-–]*\s*", re.U)


def libelle(intitule):
    """Intitulé sans son rang (« CHAPITRE III : »), en casse de phrase."""
    t = intitule
    for _ in range(3):
        t2 = RANG.sub("", t).strip(" .:-–")
        if t2 == t:
            break
        t = t2
    t = re.sub(r"\s+", " ", t)
    t = re.sub(r"\s*\(loi n°[^()]*\)$", "", t, flags=re.I)  # loi qui a créé l'impôt (Burkina Faso)
    t = re.split(r"\s+(?:[ivx]+\)|sous-titre\b|SOUS-TITRE\b)", t)[0].strip(" :.-–")
    if t.isupper():
        t = t.lower()
        t = t[:1].upper() + t[1:]
        t = re.sub(r"\(([a-z]{2,6})\)", lambda m: "(" + m.group(1).upper() + ")", t)
        t = re.sub(r"\b(tva|irpp|ircm|irvm|is|its|iuts|ibic|ibnc|tps|tpu|tfu|ifu|cfe|cme|imf|mfp)\b", lambda m: m.group(1).upper(), t)
    return t


ARTICLE_DEFINI = re.compile(r"^(les?|la|l['’]|des(?=\s+droits?\s+(?:d['’]enregistrement|de timbre|d['’]accises)))\s*", re.I)


# L'intitulé d'un impôt commence par le nom du prélèvement.
DEBUT = re.compile(r"^(imp[oô]ts?|taxes?|droits?\s+(?:d['’]|de |des |du |sur )|surtaxes?|contributions?\s+(?!au paiement)|redevances?|pr[ée]l[èe]vements?|retenues?|patentes?|droit de patente|licences?|vignettes?|timbres?\s+(?!et\s+frais)|contribution du timbre|minimum (?:forfaitaire|fiscal)|pr[ée]compte|acomptes?|r[ée]gimes?\s+(?:fiscal\s+synth|de la retenue|des acomptes)|cotisations?|centimes|enregistrement|tva\b)", re.I)
# Noms pluriels qui désignent un seul impôt.
PLURIEL_UNIQUE = re.compile(r"^(droits?\s+(d['’]accises|d['’]enregistrement|de timbre|de publicit|de conservation|de douane)|contributions fonci)", re.I)


def nomme_un_impot(intitule):
    t = ARTICLE_DEFINI.sub("", libelle(intitule))
    if not t or len(t) > 140 or not NOM.search(t) or HORS.match(t) or REGROUPEMENT.match(t) or not DEBUT.match(t):
        return False
    # « Droits d'accises » est un impôt ; « Droits d'enregistrement et de timbre » en regroupe deux.
    return not (PLURIEL.match(t) and re.search(r",| et (de |d['’]|du |des )", t))


def singulier(intitule):
    t = ARTICLE_DEFINI.sub("", libelle(intitule))
    return nomme_un_impot(intitule) and (PLURIEL_UNIQUE.match(t) or not PLURIEL.match(t)) and not re.search(r", .* et ", t)


def repli(intitule):
    """Faute de mieux, un regroupement qui nomme des impôts (« Autres taxes… »)."""
    t = ARTICLE_DEFINI.sub("", libelle(intitule))
    return bool(t) and len(t) < 140 and t.lower().startswith("autres") and NOM.search(t) is not None


def cle(t):
    t = unicodedata.normalize("NFD", t.lower())
    return re.sub(r"[^a-z0-9]+", " ", "".join(c for c in t if unicodedata.category(c) != "Mn")).strip()


FAMILLES = [
    ("enregistrement", r"enregistrement"),
    ("timbre", r"timbre"),
    ("foncier-publicite", r"conservation|publicite fonciere|hypothec|(?<!taxe sur la )propriete fonciere|curatelle"),
    ("minimum", r"minimum|\bmfp\b|\bimf\b"),
    ("plus-values", r"plus[- ]values?"),
    ("salaires-employeur", r"patronale|apprentissage|a la charge des employeurs|complementaire sur les traitements|taxes? sur les salaires|formation professionnelle|frais generaux"),
    ("salaires", r"traitements|salaires|\biuts\b|\bits\b"),
    ("capitaux-mobiliers", r"capitaux mobiliers|valeurs mobilieres|\bircm\b|\birvm\b"),
    ("revenus-fonciers", r"revenus? fonciers?|revenus locatifs|\birf\b|loyers"),
    ("retenues", r"retenues?|precompte|prelevements? (?:et retenues )?a la source|a la source|acomptes?"),
    ("synthetique", r"synthetique|micro entreprises|secteur elevage|professionnelle unique|\btpu\b|global forfaitaire|entreprenant|impot forfaitaire|minimum fiscal|forfaitaires? sur le revenu"),
    ("societes", r"(impot|benefices?).*societes|\bis\b"),
    ("revenu", r"revenu des personnes physiques|\birpp\b|benefices? d.affaires|benefices industriels|non commerciales|benefices agricoles|exploitation agricole|benefices non commerciaux|impots? sur le revenu|benefices et revenus|revenu global|\\bbic\\b|\\bbnc\\b|revenus professionnels|impot professionnel"),
    ("patente", r"patente|contribution economique|taxe professionnelle|licences?|impots professionnels"),
    ("foncier", r"fonciere?s?|terrains non mis en valeur|immobiliere|habitation|residence|mainmorte"),
    ("tva", r"valeur ajoutee|\btva\b|chiffre d.affaires"),
    ("accises", r"accises?|boissons|tabac|petroli|cosmetique|parfumerie|emballages|sachets|\bcafe\b|\bthe\b|colas|bouillons|corps gras|textiles|produits de luxe|alcool|certains produits|produits specifiques"),
    ("telecom", r"entreprises de telecommunication"),
    ("financier", r"activites financieres|assurances?|transferts? d.argent|operations bancaires|depots|paiements en numeraire|credits a la consommation"),
    ("transport", r"vehicules?|vignette automobile|billets? d.avion|transport|embarquement|usure de la route|carburants|bateaux|aeronef|permis de conduire"),
    ("jeux-tourisme", r"jeux|loterie|spectacles?|sejour|hotel|touris|divertissement|culturelles|recreatives|machines a sous"),
    ("telecom", r"telecommunication|reseaux?|audiovisuel|communications? electroniques"),
    ("environnement", r"environnement|forest|abattage|minier|carrieres?|chasse|peche|bois|arbres|ordures"),
]


def famille(libelle_):
    t = cle(libelle_)
    return next((nom for nom, rx in FAMILLES if re.search(rx, t)), "autres")


# Lois, décrets et arrêtés reproduits après le code (Cameroun).
ANNEXE = re.compile(r"^(LOI|D[EÉ]CRET|ARR[EÊ]T[EÉ]|INSTRUCTION|ORDONNANCE)\b.{0,30}N°")
DETERMINANT = re.compile(r"^(.*?(?:[:\-]\s*))(?:DE LA |DE L['’]\s*|DU |DES )(?=\S)")
RELATIVES = re.compile(r"^(.*?:\s*)DISPOSITIONS RELATIVES A LA (?=TAXE SUR LA VALEUR AJOUTEE)")

resultat = {}
for nom in sorted(os.listdir(dossier)):
    if not nom.endswith(".json"):
        continue
    ident = nom[:-5]
    articles = json.load(open(os.path.join(dossier, nom), encoding="utf-8"))["articles"]
    entrees = []
    for index, (numero, chemin, texte) in enumerate(articles):
        if chemin.startswith("Textes reproduits") or ANNEXE.match(chemin) or "› Chapitre 2 - Incidences fiscales" in chemin:
            continue
        niveaux = [n for n in chemin.split(" › ") if n]
        if re.match(r"LIVRE TROISI[EÈ]ME : FISCALIT[EÉ] LOCALE", chemin):  # Cameroun : « De la contribution des patentes »
            niveaux = [DETERMINANT.sub(r"\1", n) for n in niveaux]
        niveaux = [RELATIVES.sub(r"\1", n) for n in niveaux]
        # Livres ou titres de procédure (contrôle, contentieux, recouvrement) : pas d'impôt.
        if any(HORS.match(ARTICLE_DEFINI.sub("", libelle(n))) or re.search(r"proc[ée]dures?\s+fiscales", n, re.I) for n in niveaux[:2]) and "› Titre 2 - Régimes synthétiques ›" not in chemin and not (ident == "ml-cgi" and singulier(niveaux[0])):
            continue
        if ident == "ml-cgi":  # impôts logés dans le chapitre d'un autre
            niveaux = next((niveaux[k:] for k, n in enumerate(niveaux) if n.startswith(("Chapitre 3 - Taxe sur les contrats", "I. Le régime de l’Impôt Synthétique"))), niveaux)
            niveaux[0] = niveaux[0].replace("I. Le régime de l’", "")
        # L'impôt nommé au singulier le plus haut ; sinon le regroupement le plus précis.
        choisi = (next((n for n in niveaux if singulier(n)), None)
                  or next((n for n in reversed(niveaux) if nomme_un_impot(n)), None)
                  or next((n for n in reversed(niveaux) if repli(n)), None))
        if choisi is None:
            continue
        impot = re.sub(r" et aux droits ", " et droits ", libelle(choisi))
        abroge = bool(re.match(r"\W*(?:supprim|abrog)[ée]+s?\b\W*$", texte.split("\n")[0], re.I)) and len(texte) < 60
        if entrees and entrees[-1]["cle"] == cle(impot) and entrees[-1]["dernier"] == index - 1:
            entrees[-1]["dernier"] = index
            entrees[-1]["numeroDernier"] = numero
            entrees[-1]["articles"] += 1
            entrees[-1]["abroge"] += abroge
            continue
        groupe = " › ".join(libelle(n) for n in niveaux[: niveaux.index(choisi)])
        entrees.append({"cle": cle(impot), "libelle": impot, "groupe": groupe, "premier": index, "dernier": index, "numeroPremier": numero, "numeroDernier": numero, "articles": 1, "abroge": abroge})
    # Un même impôt repris plus loin (articles non contigus) : une seule entrée, plusieurs plages.
    fusion = {}
    for e in entrees:
        # Tous les articles sont supprimés (ou tous sauf une disposition transitoire) : l'impôt n'existe plus.
        if e["abroge"] == e["articles"] or e["libelle"].endswith("(Abrogé)") or (e["articles"] >= 6 and e["abroge"] >= e["articles"] - 1):
            continue
        f = fusion.setdefault(e["cle"], {"libelle": e["libelle"], "famille": famille(e["libelle"]), "groupe": e["groupe"], "plages": [], "articles": 0})
        f["plages"].append([e["premier"], e["dernier"], e["numeroPremier"], e["numeroDernier"]])
        f["articles"] += e["articles"]
    resultat[ident] = [v for v in fusion.values() if v["articles"] >= 1]

json.dump(resultat, open(sortie, "w", encoding="utf-8"), ensure_ascii=False, indent=0)
for k, v in resultat.items():
    print(k, len(v), "impôts")
