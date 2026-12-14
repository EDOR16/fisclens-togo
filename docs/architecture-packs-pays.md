# FiscLens multi-pays : les packs pays

Objectif : chaque dossier suit les règles de **son** pays (comptabilité, fiscalité, social, douane, monnaie). Un cabinet ou un groupe peut suivre des dossiers de plusieurs pays avec un seul compte.

## 1. Les quatre couches de règles

| Couche | Contenu | Commun à |
|---|---|---|
| 1. OHADA | SYSCOHADA révisé (plan comptable, états financiers), AUDCIF, droit des sociétés | les 17 États OHADA |
| 2. Zone | directives fiscales (IS, TVA), code des douanes, monnaie | UEMOA (XOF) ou CEMAC (XAF) |
| 3. Pays | CGI, LPF, lois de finances, code du travail, sécurité sociale, formulaires, administration fiscale | un seul pays |
| 4. Secteur | référentiel propre au secteur | assurance (CIMA), banque, microfinance |

La couche 1 est déjà en place : le module comptable de FiscLens (SYSCOHADA révisé, système normal, SMT, SYCEBNL) vaut pour les 17 pays. Le travail porte sur les couches 2, 3 et 4.

## 2. Règles de conception

1. **Le pays appartient au dossier (tenant), pas à l'utilisateur.** Il est choisi à la création du dossier, avec le secteur réglementaire et le régime fiscal. Un utilisateur peut avoir accès à des dossiers de pays différents.
2. **Trois niveaux de pack**, affichés à l'utilisateur :
   - `CALCULS` : comptabilité, calculs et déclarations actifs. Paramètres validés par un professionnel du pays.
   - `COMPTABILITE` : comptabilité SYSCOHADA active. Fiscalité affichée « à vérifier », sans aucun calcul.
   - `BIBLIOTHEQUE` : textes et comparaisons seulement.
   
   **Règle de sécurité :** tant que les paramètres d'un pays n'ont pas été validés, FiscLens ne calcule rien pour ce pays.
3. **Paramètres datés, jamais écrasés.** Chaque taux ou seuil a une date d'effet, une date de fin éventuelle, sa référence légale et le nom de son validateur. Une loi de finances ajoute une ligne et ferme l'ancienne. Une déclaration passée se recalcule donc à l'identique.
4. **Aucune valeur inventée.** Un pays dont les paramètres ne sont pas renseignés n'a aucun paramètre, et les calculs le refusent (`ParametreIndisponible`).

## 3. Ce qui existe après cette étape (phase 0)

- `src/lib/pays/registre.ts` contient :
  - les 3 zones : UEMOA, CEMAC, hors zone ;
  - les 17 États OHADA, avec leur zone, leur monnaie ISO et leur niveau de pack ;
  - le Togo seul au niveau `CALCULS`, les autres au niveau `BIBLIOTHEQUE`.
- `src/lib/pays/parametres.ts` contient :
  - les paramètres datés du Togo (TVA, IS, MFP, CNSS, AMU), **repris à l'identique** du moteur actuel, avec `validePar` vide (à faire valider) ;
  - `parametre(pays, clé, date)`, qui renvoie la valeur en vigueur ;
  - `controlerParametres()`, qui détecte les dates invalides, les taux hors de 0–1 et les chevauchements de périodes.
- `src/tests/packs-pays.test.ts` vérifie le registre et que les paramètres Togo donnent les mêmes résultats que le moteur actuel.

Rien ne change encore pour les utilisateurs : ces modules ne sont branchés nulle part.

**Choix provisoire :** les paramètres sont dans le code, pas en base. Chaque changement passe donc par une pull request relue et testée. Le passage en base, avec saisie dans l'administration, est la phase 3.

### Phase 1 (fait)

- `Tenant.pays` (défaut `TG`) et `Tenant.secteurReglementaire` (défaut `GENERAL`), migration `20261214100000_add_pays_dossier`. Les dossiers existants sont au Togo.
- Les 13 autres pays UEMOA et CEMAC passent au niveau `COMPTABILITE` : le SYSCOHADA est le même partout, mais aucun calcul fiscal n'est fait. Comores, Guinée et RDC restent au niveau `BIBLIOTHEQUE` tant que leur monnaie n'est pas gérée.
- Le pays se choisit à l'inscription (formulaire et Google), à la création d'un dossier client par un cabinet et dans la fiche entreprise. Le centre des impôts OTR n'est proposé qu'au Togo.
- Hors Togo :
  - le menu Fiscal et le Calendrier sont masqués ;
  - les routes `/api/v1/fiscal/*` répondent `403 PAYS_SANS_CALCULS` (option `calculsFiscaux` de `withGuard`) ;
  - aucun calendrier fiscal togolais n'est créé.
- Monnaie : tous les pays proposés sont en franc CFA (XOF ou XAF), sans décimales, comme le reste de FiscLens. L'affichage « F CFA » reste donc juste.
- Le secteur réglementaire est enregistré, mais pas encore proposé à l'écran : seul `GENERAL` est disponible.

### Phase 2 (fait, première partie)

- Le moteur du Togo (`src/lib/fiscal/togo-rules.ts`) lit ses taux dans les paramètres datés : TVA normale, IS, MFP (taux et minimum), CNSS et AMU (parts salariale et patronale). Le rapport mensuel de TVA (`tva-report.ts`) fait de même.
- `calculateTogoTva`, `calculateTogoIS` et `calculateTogoPayroll` acceptent un `dateEffet` (AAAA-MM-JJ, défaut : aujourd'hui).
- Une date sans paramètre est refusée (`ParametreIndisponible`) : FiscLens n'applique jamais un taux au hasard.
- Contrôles :
  - tests sur des valeurs écrites à la main ;
  - comparaison de l'ancien et du nouveau moteur sur 2 000 cas tirés au hasard : résultats identiques.

### Phase 2 (fait, deuxième partie)

- Les paramètres datés acceptent des **barèmes à tranches** (`BAREME_TAUX`, `BAREME_MONTANT`), contrôlés par `controlerBareme`.
- Lus désormais dans les paramètres :
  - IRPP : barème annuel en 8 tranches, abattement de 28 % et son plafond, réduction pour charges de famille et nombre maximal de charges ;
  - TPU : seuil du forfait, barème forfaitaire, taux commerce/production et services, minimum ;
  - patente : taux par tranche de chiffre d'affaires, réduction pour les revendeurs de tissus ;
  - retenues à la source : RSR (3 taux), RSNR, retenue sur loyers et sa part TFPB, prélèvement BIC (3 taux).
- Contrôle : comparaison de l'ancien et du nouveau moteur sur 3 000 cas, y compris les bornes des tranches. Tous les montants sont identiques. Seul l'affichage du taux moyen de patente perd ses imprécisions de calcul (0,7000000000000001 devient 0,7).

**Encore en dur** (à traiter avant d'ouvrir un deuxième pays aux calculs) :
- taxes foncières, taxe d'habitation, TPV, TAF, TCA, TVM, accises, petites taxes, précompte TVA de 50 %, pénalités ;
- répartition des recettes entre l'État, les collectivités et l'OTR (patente, TPU) ;
- calendrier fiscal ;
- mentions « OTR » dans les pages et les exports.

**À vérifier :** `BAREME_PATENTE_TOGO` (affichage) indique des fourchettes de taux (0,55 % à 0,85 %, etc.). Le moteur applique 0,70 %, 0,80 %, 0,90 % et 1,00 %, qui ne sont pas toujours le milieu de ces fourchettes. Le comportement n'a pas été changé : le taux à retenir reste à confirmer.

**Dates :** les routes ne passent pas encore la date de l'exercice. Les paramètres ne commencent qu'au 1er janvier 2024 : il faut d'abord saisir les taux des années antérieures, faute de quoi le calcul d'un exercice 2023 serait refusé.

## 4. Ce qui est « Togo en dur » aujourd'hui (relevé du 13/12/2026)

| Élément | Où | Fichiers concernés (hors tests) |
|---|---|---|
| Moteur fiscal et social | `src/lib/fiscal/togo-rules.ts` (`calculateTogo*`, barème IRPP, CNSS/AMU, patente, TPU, TVA 0,18, IS 0,27, MFP 1 %) | 12 l'importent |
| Loi de finances 2026 Togo | `src/lib/fiscal/loi-finances-2026.ts` | — |
| Calendrier fiscal et social | `src/lib/server/calendar-rules.ts` (TVA, IRPP, CNSS au 15, patente au 31 mars…) | 2 |
| Mentions « OTR » | pages fiscales, exports PDF et Excel | 41 |
| Montants affichés « F CFA / FCFA » | partout | 71 |
| Mentions CNSS / INAM / AMU | paie, déclarations | 25 |
| Valeurs par défaut « Lomé » / « DPME Lomé » | fiche entreprise, création de dossier | 24 |
| Page « Paramètres fiscaux » | `src/app/(app)/parametres/parametres-fiscaux/page.tsx` : valeurs figées, non branchées | 1 |

## 5. Plan de migration

| Phase | Contenu | Base de données | Changement visible |
|---|---|---|---|
| 0 (cette PR) | Registre des pays, paramètres datés Togo, tests | non | aucun |
| 1 (fait) | `Tenant.pays` (défaut `TG`) et `Tenant.secteurReglementaire` (défaut `GENERAL`). Choix du pays à la création du dossier et dans la fiche entreprise. Format des montants selon la monnaie du dossier. | migration à appliquer avant la fusion | choix du pays ; dossiers existants = Togo |
| 2 (en cours) | Brancher le moteur Togo sur `parametre()` à la place des valeurs écrites en dur. Menus fiscaux, calendrier et noms d'administration lus depuis le pack. Menus fiscaux masqués si le pays n'a pas `CALCULS`. | non | aucun pour le Togo ; les autres pays voient « Comptabilité seulement » |
| 3 | Paramètres en base (`parametres_pays`), saisie et validation dans l'administration. La page « Paramètres fiscaux » devient réelle. | migration | l'administrateur met les taux à jour sans déploiement |
| 4 | Premier pays UEMOA de plus (Bénin, Sénégal, Côte d'Ivoire ou Burkina Faso), avec un professionnel de ce pays qui valide les paramètres | non (paramètres) | nouveau pays au niveau `CALCULS` |
| 5 | Zone CEMAC (Cameroun, Gabon…) : directives, XAF, douane | selon besoin | — |
| 6 | Secteur assurance (CIMA) : plan comptable et états propres | migration | dossiers d'assurance |
| — | Bibliothèque comparative : alimentée par les mêmes tables (pays, zones, paramètres datés, références légales) | avec la phase 3 | comparaisons entre pays |

## 6. Points à faire valider

- Les paramètres du Togo (`validePar` vide) : TVA 18 %, IS 27 %, MFP 1 % avec un minimum de 20 000, CNSS 4 % et 17,5 %, AMU 5 % et 5 %.
- Qui valide chaque nouveau pays, et sous quelle forme : nom, qualité, date. Cette trace est enregistrée avec chaque paramètre.
- Les monnaies à décimales (le franc congolais, CDF) : les montants sont aujourd'hui des entiers en F CFA. À traiter avant d'ouvrir la RDC.
