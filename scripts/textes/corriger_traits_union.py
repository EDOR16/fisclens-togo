"""Rétablit dans les textes découpés les traits d'union pris pour des césures en fin de
ligne (« ci- / dessus » devenu « cidessus ») et retire les césures restées dans un mot
(« régle-mentation »). Liste relevée le 21/12/2026 en comparant chaque mot recollé à sa
forme avec trait d'union présente ailleurs dans les textes.

Usage : python3 -I corriger_traits_union.py ../../src/data/textes/*.json
"""
import re
import sys

COMPOSES = """
ci-dessus ci-dessous ci-après ci-avant ci-jointe celui-ci celle-ci ceux-ci celles-ci celles-là
procès-verbal procès-verbaux eux-mêmes elles-mêmes lui-même elle-même soi-même au-delà au-dessous au-dessus en-dessous
plus-value plus-values moins-value moins-values quote-part contre-expertise contre-analyse contre-valeur
semi-mécanisée semi-industrielle semi-finis semi-remorques semi-manufacturés nue-propriété nu-propriétaire
sous-traitant sous-traitants sous-traitance sous-traitantes sous-position sous-positions sous-préfecture sous-produits
sous-louent sous-location sous-amodiataires sous-bail sous-baux sous-bailleurs sous-compte sous-titre sous-section
sous-jacentes sous-alinéas sous-estimée ordonnance-loi crédit-bail crédit-bailleur commissaire-priseur commissaires-priseurs
expert-comptable experts-comptables huissier-commissaire importateur-exportateur inspecteurs-vérificateurs
trésorier-payeur secrétariat-greffe avocats-défenseurs directeur-général commis-voyageurs demi-grossistes demi-droit
non-valeur non-respect non-paiement non-résident non-résidente non-résidents non-résidentes non-redevance non-exigibilité
non-déductibilité non-règlement non-représentation non-professionnels non-négociabilité non-imposition non-décharge
non-réponse non-reversement non-recevabilité non-parentes non-infraction non-immatriculation non-fiscale non-déclaration
non-contravention non-assujettissement non-facturation non-fonctionnaires non-localisation
Etat-membre Etats-membres État-membre inter-états chef-lieu chefs-lieux station-service stations-services stations-trottoirs
savoir-faire saisie-arrêt saisie-attribution ayants-droit ayants-droits ayants-cause bien-fondé trop-perçu main-forte
recherche-développement timbre-quittance livre-journal livres-journaux laissez-passer coffre-fort compte-rendu
comptabilité-matières navires-usines haut-parleur haut-parleurs baby-foot music-hall pare-brise taxi-bus outre-mer
sages-femmes petites-nièces grands-tantes médico-chirurgicaux théophylline-éthylènediamine sud-africaine ouest-africaine
Nord-Kivu import-export de-cujus CME-régime agro-sylvo-pastorales
vingt-quatre vingt-cinq trente-cinq trente-huit soixante-cinq soixante-dix soixante-douze soixante-douzième quatre-vingt
""".split()
COUPES = """
sus-visés dis-tincte per-sonnes noti-fication si-gnature groupe-ments rému-nérations régle-mentation enre-gistrement
propor-tionnel dé-terminée importa-tion res-sources com-mis béné-fices pre-mier comp-tables ac-quis experti-ses
""".split()
FORMES = {m.replace("-", "").lower(): m for m in COMPOSES}
RE_COMPOSES = re.compile(r"(?<![\w-])(?:" + "|".join(sorted(map(re.escape, FORMES), key=len, reverse=True)) + r")(?![\w-])", re.I)
RE_COUPES = re.compile(r"(?<![\w-])(?:" + "|".join(COUPES) + r")(?![\w-])", re.I)


def retablir(m):
    """Remet les traits d'union de la forme connue en gardant les lettres du texte."""
    brut, lettres = m[0], iter(m[0])
    return "".join("-" if c == "-" else next(lettres) for c in FORMES[brut.lower()])


if __name__ == "__main__":
    for f in sys.argv[1:]:
        avant = open(f, encoding="utf-8").read()
        avant = re.sub(r"(?<=\d)(er)?(?=cidessus\b)", lambda m: (m[0] or "") + " ", avant)  # « 86cidessus »
        t, a = RE_COMPOSES.subn(retablir, avant)
        t, b = re.subn(r"\bc(['’])està-dire\b", r"c\1est-à-dire", t)
        t, c = re.subn(r"\b(maind)(?=['’]œuvre)", "main-d", t)
        t, d = re.subn(r"\bvisà-vis\b", "vis-à-vis", t)
        t, e = RE_COUPES.subn(lambda m: m[0].replace("-", ""), t)
        if t.replace("-", "") != avant.replace("-", ""):
            sys.exit(f"{f} : autre chose que des traits d'union a changé")
        if t != avant:
            open(f, "w", encoding="utf-8").write(t)
            print(f.rsplit("/", 1)[-1], a + b + c + d, "rétablis,", e, "césures retirées")
