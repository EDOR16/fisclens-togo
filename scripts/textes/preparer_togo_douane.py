"""Prépare le Code des douanes national du Togo (loi n° 2018-007) pour `decouper_articles.py`.

Le document publié est un scan sans texte : il est lu par Tesseract, puis corrigé ici.
    pdftoppm -r 300 -gray -png code-douanes.pdf p
    for f in p-*.png; do tesseract $f ${f%.png} -l fra --psm 6; done
    python3 -I preparer_togo_douane.py <dossier des p-NNN.txt> tg.pret
    python3 -I decouper_articles.py tg.pret ../../src/data/textes/tg-douane.json tg-douane

Corrections : les bandes floues du scan (une ligne sur une cinquantaine de pages) sont
recopiées à l'œil depuis l'image ; les pages 43 et 44, scannées à l'envers, sont remises
dans l'ordre. Les pages imprimées 128 et 133 manquent dans le scan : les articles 372, 373
et 389 à 392 sont signalés comme absents, rien n'est reconstitué. L'intitulé
du chapitre des articles 389 et suivants étant sur la page 133, seul leur titre est donné.
"""
import re
import sys

dossier, sortie = sys.argv[1], sys.argv[2]
P = {i: open(f"{dossier}/p-{i:03d}.txt", encoding="utf-8").read().replace("\f", "").splitlines() for i in range(1, 135)}

# page : [(début de la ligne lue, texte de l'image)] ; None retire la ligne.
LIGNES = {
    2: [(": a)", None), ("AAA A Au", "Méthode de travail qui consiste à identifier l’ensemble des composantes du risque de fraude, à"), ("AVAVUIUUL", None)],
    4: [("La jauge Liu", "La jauge brute est une des méthodes de mesure de la capacité de transport d'un navire. Cette"), ("brute vaut cent", "brute vaut cent (100) pieds cubes, soit environ 2,832 m³."), ("les produits contenus", "les produits contenus dans les marchandises exportées, ou consommés au cours de leur")],
    7: [("des normes équiv", "des normes équivalentes en matière de sécurité et de sûreté de la chaine logistique.")],
    8: [("ifroduites", "introduites sur le territoire douanier sans acquittement des droits et taxes de mise à la"), ("c) letransit", "c) le transit,")],
    10: [("Fe]", None), ("CHAPITRE I", "CHAPITRE I - GENERALITES")],
    11: [("LNGLIAU", "internationales, les textes communautaires et le présent code.")],
    12: [("mention ‘", "mention ’’importé’’, en caractères manifestement apparents.")],
    13: [("de ssatanticss", "- de protection de la santé ou de la vie des personnes et des animaux ;"), ("de metection", None)],
    20: [("CHAPITRE I *", "CHAPITRE I - CHAMP D'ACTION DE L'ADMINISTRATION DES DOUANES")],
    22: [("9 Ta Anr", "2. La durée d’ouverture des bureaux, postes et brigades de douane ne peut toutefois être"), ("CHAPITRE II -", "CHAPITRE III - IMMUNITES - SAUVEGARDE ET OBLIGATIONS DES AGENTS")],
    25: [("Article dd", "Article 44 :")],
    27: [("1. Le personnel", "1. Le personnel professionnel ou les officiers des douanes exerçant les fonctions de chef")],
    30: [("CHAPITRE :", "CHAPITRE I - IMPORTATION")],
    31: [("un même bureau", "un même bureau de douane, la voie à suivre ou route légale est indiquée par arrêté du"), ("a. àtitre", "a. à titre de déclaration sommaire, le manifeste de la cargaison ;")],
    33: [("Article 67", "Article 67 :")],
    34: [("Exées", "fixées par le commissaire des douanes et droits indirects.")],
    35: [("2. rouefois", "2. Toutefois, le commandant de l’aéronef a le droit de faire jeter en cours de route le"), ("Les dispositions des alinéas 2, 3", "Les dispositions des alinéas 2, 3 et 4 de l’article 60 concernant les déchargements et")],
    36: [("1 Tee", "1. Les marchandises destinées à être exportées doivent être conduites à un bureau ou"), ("S. Aucun", "5. Aucun navire chargé ou sur lest ne peut sortir du port avant l’accomplissement des"), ("nv |", None)],
    37: [("CHAPITRE IT", "CHAPITRE III - MAGASINS ET AIRES DE DEDOUANEMENT, MAGASINS ET"), ("ATDTC", "AIRES D’EXPORTATION, TERMINAUX A CONTENEURS"), ("SÉARR", None)],
    39: [("165 AApASLS", "les magasins et aires de dédouanement ;")],
    40: [("1. LACS", "1. Les marchandises importées ou exportées doivent être déclarées en détail par leurs")],
    41: [("2. Ilest", "2. Il est tenu de conserver lesdits répertoires ainsi que les correspondances et documents"), ("3. 1lest", "3. Il est interdit au commissionnaire en douane agréé de céder, pour quelque motif que")],
    42: [("l. Les décl", "1. Les déclarations en détail établies par un procédé électronique sont reçues dès leur")],
    45: [("2. Les mentions", "2. Les mentions des déclarations complémentaires sont réputées constituer, avec les")],
    46: [("prelevement", "prélèvement d'échantillons."), ("L'ORIGINE", "L'ORIGINE OU LA VALEUR DES MARCHANDISES")],
    47: [("2. Les marchandises dont", "2. Les marchandises dont l’abandon est accepté par le service des douanes sont vendues")],
    48: [("1. LES 1806", "1. Les redevables peuvent être admis à présenter des obligations dûment cautionnées à")],
    49: [("4. Li Cas", "4. En cas de non-respect du délai visé à l’alinéa 2 du présent article, une pénalité de retard")],
    51: [("- des expeditions", "- des expéditions de douane concernant le navire lui-même et sa cargaison ;")],
    52: [("en raison de", "en raison de l’absence du déclarant sont constitués d’office en dépôt par le service"), ("Article 118", "Article 118 :")],
    57: [("et la nature dec", "et la nature des colis, leurs marques et numéros, ainsi que le poids de chacun")],
    60: [("OUREEL", "OU REEL"), ("C - SURV", "C - SURVEILLANCE DE L’ENTREPOT PUBLIC OU REEL"), ("Article 148", "Article 148 :")],
    61: [("D1 LES", "Si les marchandises sont prohibées à l’importation, les entrepositaires sont tenus"), ("E - MARCH", "E - MARCHANDISES RESTANT EN ENTREPOT PUBLIC OU REEL A")],
    62: [("Seus Sertler", "Sous-section 4 - Entrepôt privé")],
    63: [("1 La création", "1. La création d’un entrepôt spécial est autorisée par arrêté du ministre chargé des finances")],
    64: [("B - SEJOUR", "B - SEJOUR DES MARCHANDISES EN ENTREPOT SPECIAL")],
    66: [("Article 1K6", "Article 166 :")],
    67: [("A nds", "Article 169 :"), ("4ARLL", None)],
    68: [("Des décrets", "Des décrets en conseil des ministres fixent la liste des produits admis en usine exercée et")],
    74: [("Les constatations", "Les constatations des laboratoires agréés concernant la composition des marchandises faisant"), ("I. L’exp", "1. L’exportation temporaire pour perfectionnement passif est un régime")],
    75: [("VULUI", "conditions, aux produits et marchandises de caractéristiques techniques")],
    77: [("I. On ent", "1. On entend par \"zone franche\" toute enclave territoriale instituée en vue de faire")],
    78: [("TITRE VIT", "TITRE VII : DEPOT DE DOUANE"), ("CHAPITRE I", "CHAPITRE I - CONSTITUTION DES MARCHANDISES EN DEPOT\nArticle 209 :"), ("a. les march", "a. les marchandises qui, à l’importation, n’ont pas été déclarées en détail"), ("b. les march", "b. les marchandises déclarées en détail et les bagages des voyageurs qui n’ont")],
    79: [("CHAPITRE JI", "CHAPITRE II - VENTE DES MARCHANDISES EN DEPOT")],
    80: [("raison de la deac", "raison de la destination qui leur est donnée.")],
    81: [("d. des doc", "d. des documents et matériel de propagande touristique visés dans la"), ("I. des envois", "l. des envois destinés aux ambassades, aux services diplomatiques et")],
    83: [("Article 222", "Article 222 :"), ("l'a |", None)],
    84: [("CHAPITRE I ", "CHAPITRE III - PROPRIETES LIMITROPHES")],
    89: [("1 Masse", "1. Dans la zone comprise entre la frontière terrestre du territoire douanier et une ligne"), ("as LA", None), ("provenant d’ab", "provenant d’abattage ou de mortalité doivent être déclarées avant l’enlèvement ou")],
    90: [("TERRESTRE DU", "TERRESTRE DU RAYON DES DOUANES")],
    91: [("CHAPITRE IIT", "CHAPITRE III : COOPERATION ET PARTENARIAT")],
    92: [("arenrde", "accords internationaux.")],
    93: [("TITRE XI]", "TITRE XI : TAXES DIVERSES PERCUES PAR L'ADMINISTRATION DES"), ("CHAPITRE I °", "CHAPITRE I - TAXE SUR LA VALEUR AJOUTEE, TAXE DE PROTECTION ET")],
    94: [("infractions douanières sont", "infractions douanières sont applicables aux infractions relatives à la TVA."), ("(TPD.", "(TPI).")],
    95: [("densrs", "dehors du territoire assujetti.")],
    98: [("I. Lorsque les", "1. Lorsque les agents des douanes découvrent dans un système informatique des")],
    99: [("€ -", "C - SAISIES SUR LES NAVIRES ET BATEAUX PONTES")],
    100: [("nénaacanira", "nécessaire à leur transport dans le rayon des douanes ;")],
    101: [("Artirle 981", "Article 281 :")],
    102: [("suppo", "supposant que les moyens de faux, s’ils étaient prouvés, détruisent l’existence de la")],
    105: [("Le 4 4", "a. la transaction ne peut intervenir qu’avant jugement définitif ;"), ("ds AU4", None)],
    106: [("UV, UUID", "droits, trois (3) ans après que lesdits droits auraient dû être payés."), ("C - CAS", "C - CAS OU LES PRESCRIPTIONS DE COURTE DUREE N’ONT PAS LIEU"), ("Les tribunaux civils", "Les tribunaux civils connaissent des contestations concernant le paiement ou le")],
    107: [("Article 307", "Article 307 :"), ("SULL", "sont portées devant le tribunal dans le ressort duquel est situé le bureau ou poste")],
    109: [("1. Les ruges", "1. Les juges ne peuvent, à peine d’en répondre en leur propre et privé nom, modérer ni"), ("passavanis", "passavants, réceptions ou décharge de soumissions, ni rendre aucun jugement pour tenir lieu")],
    110: [("ATLUCIE", "Article 322 :")],
    112: [("par jugement fines", "par jugement définitif ou stipulées dans les transactions ou soumissions contentieuses"), ("au profit desquels lesdils", "au profit desquels lesdits jugements ont été rendus n'aient donné bonne et suffisante caution")],
    113: [("verhal", "verbal d’apposition des scellés.")],
    114: [("npaei", "appel."), ("prononcer sur", "prononcer sur la saisie.")],
    115: [("T'ordonnance", "L'ordonnance du président du tribunal de première instance ou du juge d'instruction est"), ("Sous-Scction", "Sous-section 2 - Capitaines des navires, commandants d’aéronefs")],
    116: [("a. administre", "a. administre la preuve qu’il a rempli tous ses devoirs de surveillance ou si le")],
    117: [("aouarniers", "douaniers."), ("consommation familiale", "consommation familiale sont passibles des sanctions de délit de 1ère classe.")],
    118: [("Cnuse", "Sous-section 1 - Responsabilité de l’administration"), ("I but JU", None)],
    119: [("CUILI", "confiscation et des dépens."), ("C. toute", "c. toute infraction aux dispositions des articles 59, 67 alinéa 1er, 114 alinéa 2, 251")],
    121: [("4. Sont", "4. Sont également punies des peines contraventionnelles de la 2e classe, toutes infractions")],
    122: [("f t", None), ("de CELL", "de cent mille (100.000) à cinq cent mille (500.000) francs CFA ou de l’une de ces")],
    123: [("A4 œiur", "de six (6) mois à deux (2) ans les délits de contrebande commis par une réunion de"), ("DUT ONT", None), ("quadruple", "quadruple de la valeur des objets confisqués et d’un emprisonnement de un (1) à trois (3) ans :")],
    125: [("18 LUC", "la faire viser à un bureau de passage, elles ont dépassé ce bureau sans que ladite"), ("Î. Les", "1. Les marchandises visées à l’article 251 sont réputées avoir été importées en")],
    128: [("gr {", "[La page imprimée 128, qui suit, manque dans le document publié par l’administration : l’article 371 y continue peut-être.]\nArticle 372 :\n[Article non lu : la page imprimée 128 manque dans le document publié par l’administration.]\nArticle 373 :\n[Article non lu : la page imprimée 128 manque dans le document publié par l’administration.]")],
    131: [("CHAPITRE I *", "CHAPITRE I - DISPOSITIONS GENERALES\nArticle 386 :"), ("l'a |", None)],
    132: [("p Ê", "[Fin de l’article non lue : la page imprimée 133 manque dans le document publié par l’administration.]\nTITRE XIII : DROIT DE RECOURS ET REGLEMENT DES LITIGES DOUANIERS\n" + "".join(f"Article {n} :\n[Article non lu : la page imprimée 133 manque dans le document publié par l’administration.]\n" for n in (389, 390, 391)) + "Article 392 :\n[Début de l’article non lu : la page imprimée 133 manque dans le document publié par l’administration.]"), ("IT du titre", "II du titre XII du présent code.")],
    133: [("ur délai", "un délai pour l’accomplissement de cette mission."), ("1. Si l’admin", "1. Si l’administration des douanes succombe dans l’instance, la consignation ainsi que"), ("3. Sile", "3. Si le déclarant succombe dans l’instance, le montant des droits et taxes dus lorsqu'ils")],
    134: [("Sont abrogées", "Sont abrogées les dispositions de la loi n° 2014-003 du 28 avril 2014 portant code des douanes"), ("national", "national.")],
}
P[43], P[44] = P[44], P[43]
for a, b in ((43, 44),):  # les corrections suivent leur page
    LIGNES[a], LIGNES[b] = LIGNES.get(b, []), LIGNES.get(a, [])

texte = []
for i, lignes in P.items():
    lignes = [re.sub(r"\s*\|\s*$", "", l).strip() for l in lignes]
    lignes = [re.sub(r"^\|\s+(?=\w{4})", "", l) for l in lignes if l.strip("| ")]
    # Pied de page : numéro encadré et traits lus comme des signes.
    while len(lignes[-1]) <= 9 and not re.fullmatch(r"[a-zéè]{4,}[\.;,]", lignes[-1]):
        lignes.pop()
    for debut, remplace in LIGNES.get(i, []):
        k = [n for n, l in enumerate(lignes) if l.startswith(debut)]
        if not k and remplace is None:
            continue
        if len(k) != 1:
            sys.exit(f"page {i} : « {debut} » trouvé {len(k)} fois")
        lignes[k[0]:k[0] + 1] = remplace.splitlines() if remplace else []
    texte += lignes
t = "\n".join(texte)
if t.count("[Début de l’article") != 1:
    sys.exit("pages manquantes non signalées")
t = t[t.index("Acquit-à-caution\n"):t.index("\nFait à Lomé")]
t = t.replace("‘", "’").replace("’'", "’")

# Intitulés : « CHAPITRE I °" - », « Section 1*"° - » (exposants), « À - » pour « A - ».
t = re.sub(r"(?m)^(CHAPITRE|SECTION|Section|Sous-[Ss]ection) (I|1)(?![IVX\d])[^A-Za-zÀ-ÿ\n]*(?:è[^A-Za-zÀ-ÿ\n]+)?(?=[A-ZÀ-Ý])", lambda m: f"{m[1]} {m[2]} - ", t)
t = re.sub(r"(?m)^Sous-Section", "Sous-section", t)
t = re.sub(r"(?m)^((?:Section|Sous-section) \d) ?[-:—–] ?", r"\1 - ", t)
t = re.sub(r"(?m)^SECTION (\d) ?[-:] ", r"Section \1 - ", t)
t = re.sub(r"(?m)^(CHAPITRE [IVX]+) [:—–] ", r"\1 - ", t)
t = re.sub(r"(?m)^[ÀA] ?- ?(?=[A-Z]{3})", "¤ A - ", t)
t = re.sub(r"(?m)^([B-E]) ?- ?(?=[A-Z]{3})", r"¤ \1 - ", t)
t = re.sub(r"(?m)^Article 80:", "Article 80 :", t).replace("TITRE VIII OPERATIONS", "TITRE VIII : OPERATIONS")

# « alinéa 1er » : l'exposant est lu « % », « ° », « ® », « * »…
t = re.sub(r"\b(alinéas?|aliéna)(\s)1(?:[°%®*”\"'’]+|7(?= du présent article))", r"\1\g<2>1er", t)
t = t.replace("2° classe", "2e classe")
# Numéros et lettres d'énumération.
t = re.sub(r"(?m)^(\d{1,2}), (?=[A-ZÀ-Ý])", r"\1. ", t)
t = re.sub(r"(?m)^([a-z]\.|-)\s*_ ?", r"\1 ", t)
# Mots mal lus et espaces parasites.
for a, b in {
    "marchändises": "marchandises", "Ja fraude": "la fraude", "Ja catégorie": "la catégorie", "Ia\ndétention": "la\ndétention", "dans lesquels Îles": "dans lesquels les",
    "de Ja\n": "de la\n", "par Le service": "par le service", "indirects et Les chefs": "indirects et les chefs", "d’un Jugement": "d’un jugement", "d’une Somme": "d’une somme", "conimissaire": "commissaire", "titre XIIL": "titre XIII", "risque de détérioration :\nIl est": "risque de détérioration ;\nIl est", "se posér": "se poser",
    "accordé pat arrêté": "accordé par arrêté", "présent\ncoue": "présent\ncode", "souscrire äun": "souscrire à un", "garantie soït": "garantie soit", "à lPapplication": "à l’application",
    "\nlautorisation": "\nl’autorisation", "\nlapplication": "\nl’application", "concernant lexportation": "concernant l’exportation", "de Pétablissement": "de l’établissement", "provisions .de": "provisions de", "houilles. les": "houilles, les",
    "\nadministration des douanes en fait": "\nl’administration des douanes en fait", "CARLD), ": "CARLD, ", "CNCED), ": "CNCED, ", "( 100.000)": "(100.000)", "en- deçà": "en-deçà",
    "2,251": "2, 251", "«offshore": "« offshore", "«ne varietur": "« ne varietur", "(.… afin": "(… afin", "- à- caution": "-à-caution", "acquit- à": "acquit-à", "à- caution": "à-caution", "compte- ouvert": "compte-ouvert",
}.items():
    t = t.replace(a, b)
t = re.sub(r"\b(ci|[Pp]rocès)- (?=[a-z])", r"\1-", t)
t = re.sub(r"’ (?=[A-ZÀ-Ý][a-z])", "’", t)
t = re.sub(r"(?<=\w)(?=[;])", " ", t)
t = re.sub(r"(?<=[^\s\d.])(?=:(?:\s|$))", " ", t)
# Mots composés coupés en fin de ligne : le trait d'union est gardé.
t = re.sub(r"(?m)(\S*(?:\b[Aa]cquit|-à|quatre|ci|procès))-\n(\S+) ?", r"\1-\2\n", t)

# Énumérations : « : » ou « , » lus pour « ; » ou « . » en fin d'élément.
L = t.split("\n")
rang = lambda l: (m := re.match(r"(?:(\d{1,2})|([a-z]))\. ", l)) and (int(m[1]) if m[1] else ord(m[2]) - 96, bool(m[1]))
FIN = re.compile(r"Article |TITRE |CHAPITRE |Section |Sous-section |¤ ")
changes = []
for k in range(len(L) - 1):
    r = rang(L[k + 1])
    if L[k].endswith(":") and r and r[0] > 1:
        prec = next((x for l in reversed(L[:k + 1]) if (x := rang(l)) and x[1] == r[1]), None)
        if prec and prec[0] == r[0] - 1:
            changes.append(L[k]); L[k] = L[k][:-1].rstrip() + " ;"
    elif L[k].endswith(",") and (FIN.match(L[k + 1]) or r and r[1]):
        changes.append(L[k]); L[k] = L[k][:-1] + "."
print(len(changes), "fins d'éléments rétablies")
t = "\n".join(L)

# Lexique : chaque terme est souligné, seul sur sa ligne.
TERMES = """Acquit-à-caution|Acquit-à-caution de transit|Adhérent à la fraude|Admission en franchise|Admission temporaire|Ad valorem|Analyse de risque|Bon à enlèvement (BAE)|Brigade|Bureau de douane|Bureau de dédouanement|Cabotage|Charte-partie|Clause transitoire|Commissionnaire en douane agréé|Commission d'emploi|Connaissement|Conduite en douane|Contrôle douanier|Crédit d'enlèvement|Déclarant|Déclaration de marchandises|Dédouanement|Dépôt de douane|Destination douanière d’une marchandise|Dix tonneaux de jauge brute|Dock|Document|Drawback|Droit de recours|Ecor|Ecoutille|Effets personnels|Entrepôt|Entrepôt public ou réel|Entrepôt privé banal|Entrepôt privé particulier|Entrepôt spécial|Espèce tarifaire|Exportation|Exportation temporaire|Gestion du risque|Importation|Intéressé à la fraude|Législation et réglementation douanières|Liquidation des droits et taxes|Mainlevée|Marchandises|Mise à la consommation|Mise en douane|Navire sur lest|Opérateur Economique Agréé (OEA)|Pacage|Passavant|Perfectionnement actif|Perfectionnement passif|Plateau continental|Présentation en douane|Prohibition|Rayon des douanes|Réexportation|Régime douanier|Réimportation|Relâche forcée|Remise|Résident frontalier|Route légale|Système harmonisé|Tarif des douanes|Territoire douanier ou assujetti|Transit|Travailleur frontalier|Usines exercées|Visa « ne varietur » (… afin qu’il n’en soit rien changé)|Voyageur|Zone économique exclusive|Zone franche|Zone frontalière""".split("|")
fin = t.index("TITRE PREMIER")
lex = t[:fin].split("\n")
absents = [x for x in TERMES if x not in lex]
if absents:
    sys.exit(f"termes du lexique introuvables : {absents}")
lex = [f"▪ {l} :" if l in TERMES else l for l in lex]
t = "@@ANNEXE@@Lexique\n" + "\n".join(lex) + t[fin:]

n = [int(x) for x in re.findall(r"(?m)^Article (\d+) :$", t)]
if n != list(range(2, 402)):
    sys.exit(f"numéros inattendus : {[(x, y) for x, y in zip([1] + n, n) if y != x + 1]}")
open(sortie, "w", encoding="utf-8").write(t)
