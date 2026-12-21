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

### Phase 2 (fait, troisième partie) : l'interface `MoteurFiscal`

Changer les taux ne suffit pas pour ouvrir un deuxième pays : la structure des impôts change aussi. Par exemple, le Cameroun a des centimes additionnels communaux et la Côte d'Ivoire calcule l'ITS autrement que l'IRPP togolais. Chaque pays a donc son propre moteur, derrière une interface commune.

- `src/lib/fiscal/moteur.ts` :
  - l'interface `MoteurFiscal` : `tva`, `impotSocietes`, `paie`, `cotisationsSociales`, l'administration fiscale et la liste des impôts calculés ;
  - le registre `MOTEURS` et `moteurFiscal(pays)`, qui lève `MoteurIndisponible` si le pays n'est pas au niveau `CALCULS` ou n'a pas de moteur.
- Chaque résultat a deux parties :
  - `synthese` : des champs communs à tous les pays. Par exemple, l'impôt minimum s'appelle `minimum` partout (MFP au Togo, IMF ou minimum de perception ailleurs), les acomptes forment une liste de longueur variable, et les cotisations sont des lignes ;
  - `detail` : le résultat propre au pays, que ses écrans et ses exports affichent.
- `src/lib/fiscal/moteurs/togo.ts` : le moteur du Togo. Il appelle `togo-rules.ts` sans rien changer aux calculs.
- Les routes `/api/v1/fiscal/tva`, `/is` et `/irpp` appellent le moteur du pays du dossier :
  - leur réponse garde la même forme, avec un champ `synthese` en plus ;
  - les taux de 4 % et 9 % que la route IRPP avait en dur viennent maintenant du moteur.
- `src/tests/moteur-fiscal.test.ts` vérifie que les pays au niveau `CALCULS` et les moteurs se correspondent, et que le moteur du Togo donne les mêmes montants que les fonctions d'origine sur 1 500 cas.

**Ajouter un pays aux calculs :**
1. Saisir ses paramètres datés dans `parametres.ts`, validés par un professionnel du pays.
2. Écrire `moteurs/<pays>.ts`, qui implémente `MoteurFiscal`.
3. L'inscrire dans `MOTEURS`.
4. Passer le pays au niveau `CALCULS` dans le registre. Le test refuse un pays au niveau `CALCULS` sans moteur, et un moteur dont le pays n'est pas à ce niveau.

**Pas encore passé par le moteur :**
- les pages de simulation (`/fiscal/*`), qui appellent encore `calculateTogo*` dans le navigateur ;
- les exports PDF et Excel, qui utilisent les types du Togo.

Ces écrans sont masqués hors du Togo, mais il faudra les faire passer par `synthese` avant d'ouvrir un deuxième pays.

**Encore en dur** (à traiter avant d'ouvrir un deuxième pays aux calculs) :
- taxes foncières, taxe d'habitation, TPV, TAF, TCA, TVM, accises, petites taxes, précompte TVA de 50 %, pénalités ;
- répartition des recettes entre l'État, les collectivités et l'OTR (patente, TPU) ;
- calendrier fiscal ;
- mentions « OTR » dans les pages et les exports.

**À vérifier :** `BAREME_PATENTE_TOGO` (affichage) indique des fourchettes de taux (0,55 % à 0,85 %, etc.). Le moteur applique 0,70 %, 0,80 %, 0,90 % et 1,00 %, qui ne sont pas toujours le milieu de ces fourchettes. Le comportement n'a pas été changé : le taux à retenir reste à confirmer.

**Dates :** les routes ne passent pas encore la date de l'exercice. Les paramètres ne commencent qu'au 1er janvier 2024 : il faut d'abord saisir les taux des années antérieures, faute de quoi le calcul d'un exercice 2023 serait refusé.

### Phase 4 (en préparation) : Bénin

Le Bénin reste au niveau `COMPTABILITE` : ses utilisateurs ne voient aucun calcul. Son moteur est écrit et testé, mais il ne sera servi qu'une fois ses paramètres validés.

**Sources lues :**
- le CGI du Bénin (loi n° 2021-15, à jour de la loi n° 2025-22, loi de finances 2026), texte consolidé de 2026 ;
- la page « Procédure de recouvrement des cotisations » de cnss.bj, non datée.

Seul le texte de 2026 a été lu : les paramètres commencent au 1er janvier 2026, et un exercice 2025 est refusé.

**Ce qui est en place :**
- `parametres.ts` : 18 paramètres `BJ`, tous avec `validePar` vide :
  - TVA 18 % (art. 241) ;
  - IS 30 %, ou 25 % pour l'industrie hors extraction et l'enseignement privé (art. 46) ;
  - minimum de perception : 1 %, 3 % pour le BTP, 10 % pour les sociétés immobilières, plancher de 250 000 (art. 47) ;
  - redevance ORTB de 4 000 sur l'IS ;
  - barème mensuel de l'ITS en 5 tranches (art. 125) et redevance ORTB de 1 000 en mars et 3 000 en juin ;
  - VPS 4 %, ou 2 % pour l'enseignement privé (art. 194) ;
  - CNSS : pension 3,6 % salarié et 6,4 % employeur, prestations familiales 9 %, risques professionnels de 1 à 4 %.
- `lecteurParametres(pays, { preparation: true })` lit les paramètres d'un pays qui n'est pas encore au niveau `CALCULS`. `parametre()` les refuse toujours.
- `moteurs/benin.ts`, rangé dans `MOTEURS_EN_PREPARATION`. `moteurFiscal("BJ")` lève toujours `MoteurIndisponible`.
- Arrondis (art. 514) : la base est arrondie au millier inférieur et le montant à la dizaine la plus proche pour l'IS, l'ITS et la VPS. Le prorata de TVA est arrondi à l'unité supérieure.
- `src/lib/fiscal/produits-encaissables.ts` calcule la base du minimum à partir des écritures. La route IS la calcule déjà, ce qui ne change rien pour le Togo.
- `src/tests/moteur-benin.test.ts` contient 14 cas calculés à la main.

**L'interface a été étendue pour le Bénin.** Le Togo ne change pas :
- entrée de l'IS : `produitsEncaissables`, `activite` ;
- entrée de la paie : `activite`, `tauxRisquesProfessionnels`, `exonereTaxePatronale` ;
- synthèse de l'IS : `accessoires` ;
- synthèse de la paie : `impotsEmployeur`, `totalImpotsEmployeur`.

**Points à faire valider par un professionnel béninois :**
1. **Minimum d'IS.** Des cabinets et une fiche pays 2026 annoncent 1,5 % avec un plancher de 500 000, en citant l'« art. 55 ». Le CGI 2026 consolidé donne 1 % des produits encaissables et 250 000 (art. 47), et son art. 55 porte sur l'IBA. FiscLens retient le texte du CGI.
2. **Base de l'ITS.** Le CGI ne prévoit aucune déduction de la cotisation CNSS salariale (art. 120, 122 et 124), contrairement à certains simulateurs. FiscLens l'applique au brut, avantages en nature compris.
3. **Redevance ORTB de mars** (1 000) : le texte n'exonère que celle de juin pour les revenus de la première tranche. FiscLens prélève donc celle de mars sur tous les salaires.
4. **Correspondance SYSCOHADA des produits encaissables** : comptes retenus et exclus, listés dans `produits-encaissables.ts`.
5. **Taux CNSS** : la page de la CNSS n'est pas datée. Il faut aussi confirmer l'absence de plafond.
6. **Pas traité :** le minimum des stations-service (0,60 F par litre), le régime des véhicules d'occasion, la TPS, l'IBA, l'AIB, la patente et l'atténuation des rémunérations exceptionnelles (art. 126).

**Ouvrir le Bénin, une fois les paramètres validés :**
1. Renseigner `validePar` sur chaque paramètre.
2. Déplacer le moteur dans `MOTEURS` avec `lecteurParametres("BJ")`.
3. Passer le Bénin au niveau `CALCULS`.
4. Faire passer les écrans `/fiscal/*` et les exports par `synthese`.
5. Fournir aux routes le taux de risques professionnels et l'activité du dossier, qui ne sont pas encore enregistrés.
6. Tenir le calendrier béninois : acomptes d'IS les 10 mars, juin, septembre et décembre.

**À noter dans le plan comptable de FiscLens :** `prisma/seed/syscohadaRef.ts` nomme 78 « Reprises » et 79 « Transferts de charges ». C'est l'inverse du SYSCOHADA révisé. Sans effet ici, car les deux sont exclus des produits encaissables, mais c'est à corriger.

### Phase 4 (en préparation) : Côte d'Ivoire

Même principe que le Bénin : tout est en place, mais rien n'est servi. Le moteur `src/lib/fiscal/moteurs/cote-divoire.ts` est dans `MOTEURS_EN_PREPARATION`. Ses 26 paramètres commencent le 01/01/2026, avec `validePar: null`. La Côte d'Ivoire reste au niveau `COMPTABILITE`. Il y a 27 cas calculés à la main dans `src/tests/moteur-cote-divoire.test.ts`.

**Sources :**
- CGI 2026 consolidé (dgi.cgici.com, édition à jour au 03/01/2026, lien donné par dgi.gouv.ci) : art. 39 (IMF), 51 (BIC), 52 (paiement), 118 à 120 bis (ITS), 134 à 146 (contribution des employeurs), 359 (TVA).
- Annexe fiscale 2026 (loi n° 2025-987 du 19/12/2025, dgbf.ci) : elle ne change aucun de ces taux.
- Brochure DGI « Impôts et taxes en Côte d'Ivoire » (juin 2025).
- CNPS : document « Recouvrement » de cnps.ci (avril 2021).

**Ce que fait le moteur :**
- **TVA.** 18 %, et 9 % sur les ventes déclarées en `ventesTauxReduitHt`. Le Togo et le Bénin refusent désormais ce champ au lieu de l'ignorer.
- **BIC.** 25 %, ou 30 % pour les télécoms, les TIC et les jeux de hasard. Le bénéfice est arrondi à la centaine inférieure.
- **IMF.** Il s'applique au réel normal : 0,5 % du chiffre d'affaires TTC, avec un minimum de 3 M (500 000 pour les stations-service et le gaz butane) et un maximum de 35 M. Les taux sont de 0,10 % pour le pétrole, l'eau et l'électricité, et de 0,15 % pour les banques et assurances. Paiement en trois fractions égales.
- **ITS.**
  - Barème mensuel de l'art. 119 bis sur la rémunération brute, avantages en nature compris, sans déduction de la CNPS.
  - On retire ensuite la RICF : 5 500 par demi-part au-delà d'une part.
  - `partsCoteDIvoire()` calcule le nombre de parts (art. 120-2) ; il y en a 5 au plus.
- **Contribution des employeurs** (même base que l'ITS) :
  - contribution nationale 1,2 %, sauf exonération (premier emploi, stagiaire) ;
  - taxe d'apprentissage 0,4 % ;
  - formation continue 1,2 % ;
  - contribution employeur de 9,2 %, pour le personnel expatrié seulement.
- **CNPS.**
  - Retraite 6,3 % (salarié) et 7,7 % (employeur), plafonnée à 3 375 000 par mois.
  - Prestations familiales 5 %, maternité 0,75 % et accident du travail (2 à 5 %, à fournir) : plafond de 70 000.
  - Plancher : le SMIG (75 000).

**Ce que l'interface a gagné** (champs facultatifs ; le Togo et le Bénin sont inchangés) :
- TVA : `ventesTauxReduitHt`.
- IS : `chiffreAffairesTtc`.
- Paie : `nombreParts` et `personnelExpatrie`.
- Activités : `TELECOMS_TIC`, `JEUX_HASARD`, `PETROLE_EAU_ELECTRICITE`, `STATION_SERVICE_GAZ` et `BANQUE_ASSURANCE`.

**Points à faire valider par un professionnel ivoirien :**
1. **Plafonds CNPS.** Le document de la CNPS (2021) donne 2 700 000 pour la retraite et 70 000 pour les autres branches. 3 375 000 correspond à 45 × le SMIG de 75 000, le chiffre repris par les simulateurs. Le plafond de 70 000 a-t-il été relevé avec le SMIG ? La CMU n'est pas traitée.
2. **Base de l'ITS.** L'art. 119 retient le total des rémunérations, sans déduire la CNPS salariale ni appliquer d'abattement. FiscLens fait de même.
3. **Arrondis.** Le CGI n'en prévoit que pour le bénéfice. FiscLens arrondit les autres montants au franc.
4. **IMF.** Le moteur ne traite que le réel normal et le cas a) de l'art. 39 ; la majoration du cas b) n'est pas traitée. Les entreprises nouvelles (art. 40) en sont exonérées la première année, ce que le moteur ne sait pas encore.
5. **Pas traité :** le réel simplifié (art. 53), l'impôt des microentreprises, les retraités de plus de 70 ans (abattement de 75 %), les dockers (1,5 %), les exonérations de l'art. 116 et les zones ou secteurs exonérés de la contribution nationale.

**Ouvrir la Côte d'Ivoire** se fait comme pour le Bénin. Les routes doivent aussi fournir le chiffre d'affaires TTC, le nombre de parts et le statut expatrié de chaque salarié, qui ne sont pas encore enregistrés.

### Phase 4 (en préparation) : Sénégal

Même principe que le Bénin et la Côte d'Ivoire. Le moteur `src/lib/fiscal/moteurs/senegal.ts` est dans `MOTEURS_EN_PREPARATION`. Ses 31 paramètres ont `validePar: null` ; le Sénégal reste au niveau `COMPTABILITE`. Il y a 24 cas calculés à la main dans `src/tests/moteur-senegal.test.ts`.

**Sources :**
- CGI (loi n° 2012-31) annoté à jour d'octobre 2025, loi n° 2025-17 comprise (copie publiée par coinrh.sn). Le CGI à jour de janvier 2025 publié par la DGID ([dgid.sn](https://www.dgid.sn/storage/docs/CGI-2025.pdf)) donne les mêmes articles.
- LFR 2026, art. 28 (IMF) : projet de loi n° 40/2026, mis en vigueur par le décret n° 2026-2416 du 19/11/2026.
- IPRES et CSS : tableau du CLEISS au 01/01/2026. Aucune page officielle de l'IPRES ou de la CSS n'a pu être lue.

**Le droit change :** un nouveau CGI a été adopté en Conseil des ministres le 10/12/2026. Il n'est pas encore voté. Quand il entrera en vigueur, ses valeurs seront ajoutées comme nouvelles périodes, sans écraser celles-ci.

**Ce que fait le moteur :**
- **TVA.** 18 %, et 10 % pour l'hébergement touristique agréé (`ventesTauxReduitHt`). Le prorata est arrondi à l'excès à la deuxième décimale.
- **IS.** 30 % du bénéfice, arrondi au millier inférieur.
- **IMF.** 0,5 % du chiffre d'affaires HT. L'impôt dû est le plus élevé de l'IS et de l'IMF.
  - Jusqu'au 18/11/2026 : maximum de 5 M, sans minimum.
  - Depuis le 19/11/2026 : bornes selon le service de rattachement (`serviceFiscal`). Grandes entreprises : 1 M à 10 M ; moyennes : 500 000 à 5 M ; autres : 250 000 à 5 M.
  - Acomptes de l'année suivante : deux fois le tiers de l'impôt, arrondis à la centaine inférieure.
- **IR sur salaires.** Calculé sur l'année puis divisé par 12 :
  - abattement de 30 %, plafonné à 900 000 par an ;
  - revenu arrondi au millier inférieur ;
  - barème de l'art. 173 ;
  - réduction pour charges de famille (taux, minimum et maximum selon les parts), qui ne peut pas dépasser l'impôt ;
  - impôt plafonné à 43 % du revenu imposable.
  - `partsSenegal()` calcule le nombre de parts (art. 174).
- **TRIMF.** Tarif annuel selon le brut annuel, divisé par 12, et doublé si le conjoint n'a pas de revenus (`conjointSansRevenu`).
- **CFCE.** 3 % du brut, sauf exonération (`exonereTaxePatronale`).
- **IPRES.**
  - Régime général : 5,6 % (salarié) et 8,4 % (employeur), plafond de 432 000.
  - Cadres (`regimeCadre`) : 2,4 % et 3,6 % sur la part du salaire comprise entre 432 000 et 1 296 000.
- **CSS.** Prestations familiales 7 % et accidents du travail 1 à 5 %, plafond de 63 000.

**Ce que l'interface a gagné** (champs facultatifs) :
- IS : `serviceFiscal`.
- Paie : `regimeCadre` et `conjointSansRevenu`.

**Points à faire valider par un professionnel sénégalais :**
1. **IMF de la LFR 2026.** Le texte a été rejeté par l'Assemblée nationale puis mis en vigueur par décret. Ses bornes s'appliquent-elles, et à partir de quel exercice ?
2. **Assiette IPRES cadres.** Est-ce seulement la tranche de 432 000 à 1 296 000, ou tout le salaire jusqu'à 1 296 000 ?
3. **Calcul mensuel de l'IR et de la TRIMF.** Calcul annuel divisé par 12, arrondi au franc. Quelle méthode les logiciels de paie agréés appliquent-ils ?
4. **TRIMF du conjoint** (art. 276) : faut-il bien la doubler ?
5. **Plafonds CSS et IPRES** de 2026, plancher au SMIG ; taux AT limités à 1, 3 ou 5 % ?
6. **Pas traité :** l'IPM (maladie, taux propre à chaque institution), la CGU et le réel simplifié, les exonérations de CFCE et d'IMF des entreprises nouvelles, les non-résidents (1,5 part au plus) et les pensions.

**Ouvrir le Sénégal** se fait comme pour le Bénin. Les routes doivent aussi fournir le service de rattachement de l'entreprise, ainsi que le statut cadre et la situation du conjoint de chaque salarié, qui ne sont pas encore enregistrés.

### Phase 4 (en préparation) : Burkina Faso

Même principe que les trois pays précédents. Le moteur `src/lib/fiscal/moteurs/burkina.ts` est dans `MOTEURS_EN_PREPARATION`. Ses 24 paramètres ont `validePar: null` ; le Burkina Faso reste au niveau `COMPTABILITE`. Il y a 14 tests, avec des montants calculés à la main, dans `src/tests/moteur-burkina.test.ts`.

**Sources :**
- CGI (loi n° 058-2017/AN), version 2024 publiée par la DGI ([dgi.bf/verification/CGI](https://dgi.bf/verification/CGI)), qui intègre les lois n° 042-2023/ALT et 038-2023/ALT.
- Exposés des motifs de la LF 2025, de la LFR 2025 et de la LF 2026 (dgi.bf). Aucun ne touche aux taux repris ici ; ils étendent seulement le taux réduit de TVA de 10 % au transport.
- CNSS : page « Cotisations sociales » de [cnssbf.org](https://cnssbf.org/cotisations-sociales/) (décret n° 2023-0129 pour les taux, arrêté n° 2022-067 pour le plafond).

**Ce que fait le moteur :**
- **TVA (art. 317).** 18 %, et 10 % pour l'hébergement et la restauration agréés (`ventesTauxReduitHt`). Les fractions de franc sont arrondies au franc inférieur.
- **IS (art. 87).** 27,5 % du bénéfice, arrondi au millier inférieur.
- **Minimum forfaitaire de perception (art. 88 à 90).**
  - 0,5 % du chiffre d'affaires HT, arrondi aux 100 000 inférieurs.
  - Minimum de 1 000 000 au réel normal et de 300 000 au réel simplifié (`regimeImposition`).
  - Les stations-service paient le minimum seul.
  - L'impôt dû est le plus élevé de l'IS et du minimum.
- **Acomptes (art. 91).** Trois acomptes égaux l'exercice suivant, sur 75 % de l'impôt.
- **IUTS (art. 105 à 113).**
  - Revenu imposable = rémunération − cotisation retraite (au plus 8 % du salaire de base) − abattement de 25 % du salaire de base (20 % pour les catégories supérieures, `categorieSuperieure`) − indemnités exonérées (logement, fonction, transport, chacune limitée en pourcentage du brut et en montant).
  - Le revenu est arrondi à la centaine inférieure, puis le barème mensuel est appliqué.
  - Réduction pour charges de famille de 8, 10, 12 ou 14 % de l'impôt.
- **TPA (art. 229).** 3 % des rémunérations, sauf exonération (`exonereTaxePatronale`).
- **CNSS.**
  - Assurance vieillesse : 5,5 % (salarié) et 8,5 % (employeur).
  - Prestations familiales : 6 %. Risques professionnels : 1,5 %, taux unique.
  - Plafond de 800 000 par mois.

**Ce que l'interface a gagné** (champs facultatifs) :
- IS : `regimeImposition`.
- Paie : `salaireBase`, `indemniteLogement`, `indemniteFonction`, `indemniteTransport` et `categorieSuperieure`.
- La paie refuse de calculer sans salaire de base, car les abattements de l'IUTS en dépendent.

**Points à faire valider par un professionnel burkinabè :**
1. **Barème de l'IUTS.** Les tranches sont publiées de 100 en 100 (« 30 100 à 50 000 »). Le moteur arrondit le revenu à la centaine inférieure et applique 12,1 % au-delà de 30 000. Est-ce la pratique ?
2. **Base des indemnités exonérées.** Le moteur prend le brut diminué des cotisations salariales, comme le dit l'art. 106. Est-ce bien ce que font les employeurs ?
3. **Charges de famille.** Le conjoint compte-t-il comme une charge, et au-delà de 4 charges la réduction reste-t-elle à 14 % ?
4. **Acomptes.** Sur 75 % de l'IS ou du minimum de l'exercice précédent : pour un exercice clos en 2026, les acomptes de 2027 sont-ils bien calculés ainsi ?
5. **CNSS.** Les taux de 2023 et le plafond de 800 000 sont-ils toujours en vigueur en 2026 ? Faut-il appliquer le plancher du SMIG ?
6. **Pas traité :** l'assurance maladie universelle (RAMU), les centres de gestion agréés (minimum réduit de 50 %, TPA réduite de 20 %), la contribution des micro-entreprises, l'exonération du minimum la première année et les mesures PME de la LFR 2026.

**Ouvrir le Burkina Faso** se fait comme pour le Bénin. Les routes doivent aussi fournir le régime d'imposition de l'entreprise, ainsi que le salaire de base, les indemnités et la catégorie de chaque salarié, qui ne sont pas encore enregistrés.

### Phase 4 (en préparation) : Mali

Même principe que les pays précédents. Le moteur `src/lib/fiscal/moteurs/mali.ts` est dans `MOTEURS_EN_PREPARATION`. Ses 23 paramètres ont `validePar: null` ; le Mali reste au niveau `COMPTABILITE`. Il y a 12 tests, avec des montants calculés à la main, dans `src/tests/moteur-mali.test.ts`.

**Sources, et leur limite :**
- CGI (loi n° 06-067) dans la version publiée par la DGI ([dgi.gouv.ml/CGI](https://www.dgi.gouv.ml/CGI/)), **à jour du 02/08/2017 seulement**. La DGI ne publie pas de version plus récente. Ses rapports d'activité 2024 et 2025 sont des scans sans texte, et le Journal officiel ne donne que les lois de ratification des ordonnances de 2025, pas leur contenu.
- INPS et AMO : tableau du CLEISS au 01/01/2025. Le site de l'INPS n'a pas pu être lu.
- Un simulateur commercial (AfroTools) publie un autre barème de l'ITS pour 2026 (5 tranches, de 0 à 40 %), sans citer de texte. Il n'a pas été retenu ; c'est la première question pour l'expert.

**Ce que fait le moteur :**
- **TVA (art. 229).** 18 %, et 5 % pour les produits de la liste D (`ventesTauxReduitHt`).
- **IS (art. 85).** 30 % du bénéfice, arrondi au millier inférieur.
- **Minimum (art. 86).**
  - 1 % du chiffre d'affaires HT, arrondi au millier inférieur, dû même en cas de déficit.
  - L'impôt dû est le plus élevé de l'IS et du minimum.
- **Acomptes (LPF art. 278 et 280).** Trois acomptes l'année suivante (mars, juillet, novembre), chacun du quart de l'impôt.
- **ITS (art. 1 à 12-B).** Calcul annuel, retenu par douzième :
  - avantages en nature retenus pour moitié ;
  - cotisation retraite déduite dans la limite de 4 % du brut ;
  - barème annuel de la loi n° 2016-10 ;
  - réduction de 10 % si le salarié est marié (`marie`), plus 2,5 % par enfant, dix enfants au plus ;
  - le taux réel (impôt sur revenu) est ensuite diminué de deux points (art. 12-A et 12-B).
- **Taxes sur les salaires.** Contribution forfaitaire 3,5 %, formation professionnelle 2 % et emploi jeunes 2 %, sur la base arrondie au millier inférieur. Taxe logement 1 %. Toutes sont supprimées si `exonereTaxePatronale`.
- **INPS** (sans plafond) :
  - vieillesse, invalidité et décès : 3,6 % (salarié) et 5,4 % (employeur) ;
  - AMO : 3,06 % (salarié) et 3,5 % (employeur) ;
  - prestations familiales : 8 % ;
  - accidents du travail : 1 à 4 %, taux obligatoire (`tauxRisquesProfessionnels`).

**Ce que l'interface a gagné** (champ facultatif) : paie, `marie`.

**Points à faire valider par un professionnel malien :**
1. **Barème de l'ITS.** Celui de la loi n° 2016-10 est-il toujours en vigueur en 2026, ou a-t-il été remplacé ?
2. **Les deux points des art. 12-A et 12-B.** Le moteur retient impôt = revenu × (taux réel − 2 points). Est-ce la lecture pratiquée ?
3. **Déductions de l'ITS.** L'AMO salariale est-elle déductible, comme la retraite ?
4. **Lois de finances 2018 à 2026 et ordonnances de 2025.** Ont-elles changé l'IS, le minimum de 1 %, la TVA ou les taxes sur les salaires ?
5. **INPS.** Les taux du CLEISS sont-ils ceux de 2026 ? N'y a-t-il vraiment aucun plafond ? La « taxe ANPE » de 1 % citée par le CLEISS fait-elle partie de la contribution forfaitaire de 3,5 %, ou s'y ajoute-t-elle ?
6. **Pas traité :** l'impôt synthétique et le réel simplifié, les indemnités exonérées (transport, caisse, représentation…), l'indemnité de dépaysement des expatriés, les enfants majeurs infirmes, et les exonérations temporaires de contribution forfaitaire.

**Ouvrir le Mali** se fait comme pour le Bénin. Les routes doivent aussi fournir la situation matrimoniale de chaque salarié et le taux d'accident du travail de l'entreprise, qui ne sont pas encore enregistrés.

### Phase 4 (en préparation) : Niger

Même principe que les pays précédents. Le moteur `src/lib/fiscal/moteurs/niger.ts` est dans `MOTEURS_EN_PREPARATION`. Ses 18 paramètres ont `validePar: null` ; le Niger reste au niveau `COMPTABILITE`. Il y a 14 tests, avec des montants calculés à la main, dans `src/tests/moteur-niger.test.ts`.

**Sources :**
- CGI 2026 publié par la DGI ([impots.ne](https://www.impots.ne/#/cgis)), à jour de l'ordonnance n° 2025-44 du 31/12/2025 portant loi de finances pour 2026. Elle a changé le barème de l'ITS (art. 150).
- CNSS : tableau du CLEISS au 01/01/2024. La page « cotisations » de la CNSS ne donne pas les taux.

**Ce que fait le moteur :**
- **TVA (art. 336).** 19 %, et 10 % pour le transport terrestre, l'hébergement et la restauration (`ventesTauxReduitHt`). Le taux de 5 % (sucre, huile, lait, farines, aliments du bétail) n'est pas traité.
- **IS (art. 58).** 30 % du bénéfice, arrondi au millier inférieur. 26 % pour l'industrie manufacturière et l'enseignement (`activite`).
- **Impôt minimum forfaitaire (art. 59 à 62).**
  - 1,75 % du chiffre d'affaires HT ; 0,75 % pour l'industrie ; l'enseignement est exonéré.
  - Il n'y a pas de montant minimum.
  - L'impôt dû est le plus élevé de l'IS et de l'IMF.
- **Acomptes (art. 67).** Trois acomptes l'exercice suivant, chacun de 20 % de l'impôt.
- **ITS (art. 143 à 150).** Calcul mensuel :
  - cotisation retraite déduite, au plus 6 % du salaire de base (`salaireBase`, par défaut le brut) ;
  - abattement de 13 % pour frais professionnels ;
  - abattement pour charges de famille, de 7 % (1 charge) à 30 % (7 charges) ;
  - revenu arrondi au millier inférieur, puis barème mensuel de la LF 2026 (de 1 % à 35 %).
- **Taxe d'apprentissage (art. 238 à 242).** 3 % des rémunérations. Sont exonérés l'enseignement et la première année d'un salarié nigérien (`exonereTaxePatronale`).
- **CNSS**, plafond de 500 000 par mois :
  - pension : 5,25 % (salarié) et 6,25 % (employeur) ;
  - prestations familiales : 8,4 % ;
  - accidents du travail : 1,75 % ;
  - ANPE : 1 %.

**Ce que l'interface a gagné :** rien de nouveau. Le moteur réutilise `salaireBase` et `activite`.

**Points à faire valider par un professionnel nigérien :**
1. **Charges de famille.** L'art. 148 parle d'un abattement « pour la détermination du revenu net imposable ». Le moteur l'applique au revenu, pas à l'impôt. Est-ce la pratique ?
2. **Ordre des abattements.** Le moteur déduit d'abord la retraite, puis 13 %, puis les charges de famille. Le barème commence à 1 % dès le premier franc : est-ce bien le cas ?
3. **IS à 26 % et IMF à 0,75 %.** La même notion d'« industrie » vaut-elle pour les deux articles ?
4. **CNSS.** Les taux et le plafond du CLEISS (2024) sont-ils ceux de 2026 ? La contribution ANPE est-elle bien versée à la CNSS ?
5. **Taux de 5 % de TVA** et minimum sur la marge brute : sont-ils prioritaires ?
6. **Pas traité :** abattement de 17 % des expatriés, primes d'assurance, forfaits d'avantages en nature, déductions de la base de la taxe d'apprentissage, centres de gestion agréés, entreprises nouvelles (exonérées d'IMF deux ans), santé.

**Ouvrir le Niger** se fait comme pour le Bénin. Les routes doivent aussi fournir l'activité de l'entreprise, ainsi que le salaire de base et les charges de famille de chaque salarié, qui ne sont pas encore enregistrés.

### Phase 4 (en préparation) : Guinée-Bissau

Dernier pays de l'UEMOA. Le moteur `src/lib/fiscal/moteurs/guinee-bissau.ts` est dans `MOTEURS_EN_PREPARATION`. Ses 10 paramètres ont `validePar: null` ; la Guinée-Bissau reste au niveau `COMPTABILITE`. Il y a 10 tests, avec des montants calculés à la main, dans `src/tests/moteur-guinee-bissau.test.ts`.

**Sources :** les codes publiés en texte par la DGCI sur [kontaktu.mef.gw](https://kontaktu.mef.gw/legislation) (rubrique Legislação) :
- Código da Contribuição Industrial, à jour de la Lei nº 1/2022 ;
- Código do Imposto Profissional, avec le barème de la Lei nº 1/2021 ;
- Código do IVA (Lei nº 4/2022), appliqué depuis le 01/01/2025 ;
- les instructions de la DECIRF (déclaration mensuelle des retenues).

Le site n'a pas de version consolidée plus récente que 2022. La part patronale de l'INSS (14 %) vient de l'OIT et du FMI, pas d'un texte de l'INSS.

**Ce que fait le moteur :**
- **TVA (art. 18).** 19 %, et 10 % pour l'annexe I (`ventesTauxReduitHt`).
- **Contribution industrielle (art. 49 à 51).**
  - 25 % du bénéfice ; au moins 1 % du volume d'affaires annuel.
  - Derrama municipale de 2 % du bénéfice imposable, en accessoire.
  - Quatre paiements par conta de 25 % (mars, juin, septembre, décembre).
- **Imposto Profissional (art. 27).** Barème mensuel de 1 % à 20 %, appliqué au revenu entier, moins la parcelle à abattre. La base est le brut payé, avantages en nature compris, sans déduction de l'INSS (formule de la DECIRF). Il n'y a pas d'abattement pour charges de famille.
- **INSS.** 8 % salarié, 14 % employeur, sans plafond connu.

**Ce que l'interface a gagné :** rien.

**Points à faire valider par un professionnel bissau-guinéen :**
1. **Barème de l'IP.** Avec la parcelle de 37 947 publiée pour la tranche à 14 %, un salaire de 400 600 paie 18 137 d'impôt alors qu'un salaire de 400 500 en paie 34 143. La valeur continue serait 21 927. La valeur publiée est-elle une erreur ?
2. **Base de l'IP.** Est-ce le brut payé (DECIRF), sans déduction de la cotisation INSS ?
3. **INSS.** Les taux de 14 % et 8 %, l'absence de plafond, l'assurance accidents du travail (2 à 10 % selon le FMI).
4. **Impôt de démocratie (Lei nº 1/2021 art. 14) et timbre de 0,3 % sur les reçus de salaires.** Montants et charge à confirmer ; ils ne sont pas calculés.
5. **Lois de finances 2023 à 2026.** Ont-elles modifié ces taux ?
6. **Pas traité :** pagamento especial por conta (art. 51-A), imposition autonome de 30 % des dépenses non justifiées, ACI, régimes simplifiés.

**Ouvrir la Guinée-Bissau** se fait comme pour le Bénin.

### Phase 5 (en préparation) : Cameroun

Premier pays de la CEMAC. Le moteur `src/lib/fiscal/moteurs/cameroun.ts` est dans `MOTEURS_EN_PREPARATION`. Ses 26 paramètres ont `validePar: null` ; le Cameroun reste au niveau `COMPTABILITE`. Il y a 13 tests, avec des montants calculés à la main, dans `src/tests/moteur-cameroun.test.ts`. Les montants sont en francs CFA (XAF).

**Sources :**
- CGI 2026 publié par la DGI ([impots.cm](https://www.impots.cm/fr/publications/49)), à jour de la loi n° 2025/012 du 17/12/2025 portant loi de finances pour 2026. Il reproduit aussi la loi n° 77/10 modifiée (Crédit Foncier et FNE) et la loi sur la redevance audiovisuelle.
- CNPS : tableau du CLEISS au 01/01/2024.

**Ce que fait le moteur :**
- **Centimes additionnels communaux (art. C 83).** 10 % du principal de l'IS, de l'IRPP et de la TVA.
- **TVA (art. 142).** 17,5 % plus 10 %, soit 19,25 % ; taux réduit de 10 % plus 10 %.
- **IS (art. 17 à 23).**
  - 30 %, ou 25 % si le chiffre d'affaires ne dépasse pas 3 milliards ; bénéfice arrondi au millier.
  - Minimum de perception de 2 % du chiffre d'affaires (5 % au régime simplifié).
  - Les centimes additionnels sont rendus en accessoire. Les acomptes mensuels ne sont pas répartis.
- **IRPP sur salaires (art. 29, 34, 69, 71, 81).** Calcul mensuel :
  - 30 % de frais professionnels (400 000 par mois au plus) et la pension CNPS sont déduits ;
  - le revenu est annualisé, diminué de 500 000, puis soumis au barème annuel (10 % à 35 %) et divisé par 12 ;
  - pas de retenue sous 62 000 de brut ; 10 % de centimes additionnels en plus.
- **Autres retenues sur le salarié :** Crédit Foncier 1 %, redevance audiovisuelle (barème mensuel) et taxe de développement local (barème annuel selon le salaire de base, divisé par 12).
- **Taxes patronales :** Crédit Foncier 1,5 % et FNE 1 %. L'enseignement privé en est exonéré, ainsi que les employeurs marqués `exonereTaxePatronale`.
- **CNPS :**
  - pension 4,2 % + 4,2 % et prestations familiales 7 % (3,7 % dans l'enseignement privé), plafonnées à 750 000 ;
  - accidents du travail de 1,75 %, 2,5 % ou 5 % (`tauxRisquesProfessionnels`, obligatoire) sur la totalité du salaire.

**Ce que l'interface a gagné :** rien.

**Points à faire valider par un professionnel camerounais :**
1. **Pension déduite de l'IRPP.** L'algorithme indicatif de la DGI, en annexe du CGI, déduit 2,8 % du brut. Le moteur déduit la cotisation réelle (4,2 % dans la limite de 750 000), comme le dit l'art. 34. Laquelle appliquez-vous ?
2. **Plafond des frais professionnels.** L'algorithme de la DGI ne plafonne pas les 30 % ; l'art. 34 les plafonne à 4 800 000 par an.
3. **Centimes additionnels sur le taux réduit de TVA** (11 % ?).
4. **Minimum de perception.** Le moteur le calcule sur le chiffre d'affaires de l'exercice, alors que l'art. 23 vise celui de l'exercice précédent.
5. **CNPS.** Les taux de 2024 sont-ils ceux de 2026 ? Les accidents du travail sont-ils bien calculés sans plafond ?
6. **Bases des taxes sur salaires.** Redevance audiovisuelle sur le brut, taxe de développement local sur le salaire de base.

**Ouvrir le Cameroun** demande en plus la gestion du franc CFA d'Afrique centrale (XAF) dans les écrans et les exports.

### Phase 5 (en préparation) : Gabon

Même principe que le Cameroun. Le moteur `src/lib/fiscal/moteurs/gabon.ts` est dans `MOTEURS_EN_PREPARATION`. Ses 23 paramètres ont `validePar: null` ; le Gabon reste au niveau `COMPTABILITE`. Il y a 12 tests, avec des montants calculés à la main, dans `src/tests/moteur-gabon.test.ts`.

**Sources :**
- CGI 2025 publié par la DGI ([dgi.ga](https://dgi.ga/document/code-general-des-impots-2025/)). Aucune édition 2026 n'est publiée. Il a été vérifié contre la loi de finances 2026 (JO n° 96 quater du 30/12/2025) et la loi n° 002/2026 du 17/07/2026 portant LFR 2026.
- Cotisations : tableau du CLEISS au 01/01/2026.

**Ce que fait le moteur :**
- **TVA (art. 221).** 18 % et 10 %. La LFR 2026 a réduit la liste du taux de 10 % et créé un taux de 3 % ; les taux de 5 % et 3 % ne sont pas traités.
- **IS (art. 16 à 26).**
  - 30 % du bénéfice arrondi au millier.
  - Impôt minimum de 1 % du chiffre d'affaires global, et au moins 500 000.
  - Deux acomptes l'année suivante, le quart puis le tiers de l'impôt.
- **IRPP sur salaires (art. 92 à 94, 168 à 174).** Calcul mensuel :
  - cotisations CNSS et CNAMGS déduites, puis taxe complémentaire, puis 20 % de frais professionnels (10 000 000 par an au plus) ;
  - revenu annualisé, arrondi au millier, divisé par le nombre de parts, barème annuel de 0 à 35 %.
  - Les parts suivent l'art. 170 (`marie`, `nombreChargesFamille`) ou sont saisies (`nombreParts`).
- **Taxe complémentaire sur salaires (art. 346 à 351).** 5 % du revenu net au-delà de 150 000 par mois.
- **Fonds national de l'habitat (art. 401 à 403).** Employeur, dans la limite du plafond CNSS. 2 % jusqu'au 16/07/2026, 3 % ensuite (LFR 2026) : c'est le premier paramètre à deux périodes datées.
- **Cotisations sociales :**
  - CNSS : pension 5 % salarié et 11 % employeur, prestations familiales 5 %, accidents du travail 2 %, plafond de 1 500 000 ;
  - CNAMGS : 2 % salarié et 4,1 % employeur, plafond de 2 500 000.

**Ce que l'interface a gagné :** rien.

**Points à faire valider par un professionnel gabonais :**
1. **Date d'effet de la LFR 2026** pour le FNH à 3 % : le moteur retient le 17/07/2026.
2. **Ordre des déductions de l'IRPP** : cotisations, puis TCS, puis 20 %.
3. **Calcul mensuel de la retenue** par annualisation et quotient familial.
4. **Cotisations 2026.** La part salariale de pension est passée à 5 % (2,5 % auparavant) : à confirmer, ainsi que les plafonds.
5. **Pas traité :** IS à 35 % du pétrole et des mines, contribution spéciale de solidarité, avantages en nature (art. 93), déduction pour la résidence principale, exonération des primes de la TCS.

**Ouvrir le Gabon** demande aussi la gestion du XAF.

### Phase 5 (en préparation) : Congo

Même principe que le Gabon. Le moteur `src/lib/fiscal/moteurs/congo.ts` est dans `MOTEURS_EN_PREPARATION`. Ses 22 paramètres ont `validePar: null` ; le Congo reste au niveau `COMPTABILITE`. Il y a 13 tests, avec des montants calculés à la main, dans `src/tests/moteur-congo.test.ts`.

**Sources :**
- **Loi n° 42-2025 du 31/12/2025 portant loi de finances 2026** (JO spécial n° 3-2026). Elle transpose la directive CEMAC n° 0119/25 : l'IRPP disparaît, remplacé notamment par l'impôt sur les traitements et salaires (ITS), et le chapitre de l'IS est réécrit.
- **CGI tome 1 (finances.gouv.cg, 2021)** pour la TVA.
- **Taxe unique sur les salaires (TUS)** : seule une source secondaire est disponible (PwC, revu le 07/08/2026).
- **Cotisations** : seul le tableau du CLEISS au 01/01/2023 a été trouvé.

**Ce que fait le moteur :**
- **TVA.** 18 % plus 5 % de centimes additionnels, soit 18,9 %. Le taux réduit est refusé : sa valeur n'a pas été trouvée.
- **IS (art. 86 A à 86 G).**
  - 28 % du bénéfice arrondi au millier ; 25 % pour l'enseignement privé.
  - Minimum de perception de 1 % des produits, payé en quatre acomptes dans l'année.
- **ITS (art. 114 à 116 G).**
  - On retire du brut la retraite salariale, puis 20 %. Le revenu est annualisé, arrondi au millier, puis divisé par le nombre de parts (6,5 au plus).
  - Barème par part : forfait de 1 200 jusqu'à 615 000, puis 10 %, 15 %, 20 % et 30 %.
  - Sous le SMIG, l'impôt est de 1 200 par an.
- **TUS.** 7,5 % du brut, à la charge de l'employeur.
- **Cotisations :**
  - CNSS : pension 4 % salarié et 8 % employeur (plafond de 1 200 000) ; prestations familiales 10,03 % et accidents du travail 2,25 % (plafond de 600 000) ;
  - CAMU : 2,27 % salarié et 4,55 % employeur (plafond de 600 000).

**Ce que l'interface a gagné :** rien.

**Points à faire valider par un professionnel congolais :**
1. **Forfait de 1 200 sur la première tranche** : il est appliqué par part.
2. **Méthode 2026.** L'art. 116 I dit que l'ITS 2026 se calcule « comme en matière d'IRPP ». Le moteur annualise le salaire du mois.
3. **Taux de la TUS et barème des cotisations 2026.** Le CLEISS 2023 cite aussi le Fonds national de construction (2 %) et l'ACPE (0,5 %), que la TUS a remplacés : ils sont omis.
4. **Taux réduit de TVA et SMIG** (50 400 selon le décret de 2008).
5. **Base du minimum de perception** : le moteur prend le total des produits.

**Ouvrir le Congo** demande aussi la gestion du XAF.

### Phase 5 (en préparation) : Tchad

Même principe que le Congo. Le moteur `src/lib/fiscal/moteurs/tchad.ts` est dans `MOTEURS_EN_PREPARATION`. Ses 14 paramètres ont `validePar: null` ; le Tchad reste au niveau `COMPTABILITE`. Il y a 11 tests, avec des montants calculés à la main, dans `src/tests/moteur-tchad.test.ts`.

**Sources :**
- **CGI édition 2026 de la DGI**, fourni par l'utilisateur. Il intègre la loi n° 008/AN/SENAT/2025 portant loi de finances 2026, dont le texte scanné (ecofinances.gouv.td) a servi à recouper le barème.
- **Cotisations CNPS** : seule une source secondaire est disponible (africarrieres.com, qui cite les décrets de 2007 et 2009).
- **Loi n° 016/AN-SENAT/2026 portant LF 2027** : lue en partie (début), applicable au 01/01/2027, non intégrée.

**Ce que fait le moteur :**
- **TVA (art. 238).** 17,5 % et 9 %, plus 10 % de centimes additionnels, soit 19,25 % et 9,9 %.
- **IS (art. 143, 144, 149 à 152).**
  - 30 % du bénéfice, la fraction inférieure à 20 000 F étant négligée ; 25 % pour l'industrie.
  - Minimum fiscal de 2 % du chiffre d'affaires, payé chaque mois et imputé sur l'IS.
- **IRPP sur salaires (art. 1, 46, 47).** Rémunération et avantages, moins la cotisation CNPS salariale ; barème annuel de 0 % à 30 %, sans abattement ni quotient familial.
- **Taxes patronales.** Taxe forfaitaire de 7,5 % (art. 190) et taxe d'apprentissage de 1,2 %, arrondie à la dizaine (art. 177 et 178).
- **Cotisations CNPS.** 3,5 % salarié et 16,5 % employeur, plafond de 500 000 par mois.

**Ce que l'interface a gagné :** rien.

**Points à faire valider par un professionnel tchadien :**
1. **Barème mensuel de l'administration (art. 847).** Le moteur annualise le salaire du mois et applique le barème de l'art. 1.
2. **Quotient familial.** L'index du CGI le mentionne, mais aucun article ne le prévoit : le moteur n'en applique pas.
3. **Cotisations CNPS 2026** : taux, plafond et répartition par branche.
4. **Arrondi de l'IS** : le moteur arrondit le bénéfice au multiple de 20 000 inférieur.
5. **Minimum fiscal** : le moteur prend le total des produits et le répartit en douze versements égaux.

**Ouvrir le Tchad** demande aussi la gestion du XAF.

### Phase 5 (en préparation) : Centrafrique

Même principe que le Tchad. Le moteur `src/lib/fiscal/moteurs/centrafrique.ts` est dans `MOTEURS_EN_PREPARATION`. Ses 13 paramètres ont `validePar: null` ; la Centrafrique reste au niveau `COMPTABILITE`. Il y a 9 tests, avec des montants calculés à la main, dans `src/tests/moteur-centrafrique.test.ts`.

**Sources (toutes sur finances.gouv.cf, sauf la CNSS) :**
- **CGI 2017 mis à jour en 2023** (DGID).
- **LF 2024**, qui réécrit le chapitre de la TVA (art. 246 à 288). Seules ses 50 premières pages ont été lues : TVA et Livre des procédures fiscales.
- **LF 2025, LF rectificative 2025 et LF 2026** : lues dans leur partie fiscale. Aucune ne change de taux.
- **Cotisations** : page officielle de la CNSS (cnssrca.org), sans plafond.

**Ce que fait le moteur :**
- **TVA (art. 257).** 19 % et 5 %, sans centimes additionnels.
- **IS (art. 133, 133 bis, 140).**
  - 30 % du bénéfice.
  - Minimum de 1,85 % du chiffre d'affaires et des produits, arrondis au millier, avec un plancher de 1 850 000.
  - Trois acomptes du tiers.
- **IRPP sur salaires (art. 38, 39, 80, 86).** Rémunération moins la cotisation CNSS, puis 30 % de frais professionnels. Le revenu est annualisé et arrondi au millier inférieur. Barème de 0 % à 40 %, sans quotient familial.
- **Contribution de développement social (art. 243).** 10 % des rétributions, à la charge de l'employeur.
- **Cotisations CNSS.** 3 % salarié (pensions) et 19 % employeur (pensions 4 %, prestations familiales et maternité 12 %, risques professionnels 3 %), sans plafond.

**Correction transversale.** Les arrondis au millier ou à la centaine inférieurs absorbent désormais les erreurs des flottants (`+ 1e-6`). Sans cela, 1 455 000 × 0,7 × 12 donnait 12 221 999,99… et la base tombait à 12 221 000. Moteurs concernés : Cameroun, Centrafrique, Congo, Gabon, Mali, Niger, Burkina Faso et Sénégal.

**Ce que l'interface a gagné :** rien.

**Points à faire valider par un professionnel centrafricain :**
1. **Ordre des déductions de l'IRPP.** Le moteur retire la cotisation CNSS avant les 30 %.
2. **Plafond des cotisations CNSS** : aucun n'a été trouvé.
3. **Lois de finances 2024 à 2026** : confirmer qu'aucune ne modifie l'IS, l'IRPP ou la CDS.
4. **Taux agricoles** (IS de 20 %, minimum de 0,3 %) : non traités, faute d'activité « agriculture » dans l'interface.
5. **Plancher du SMIG pour la base de l'IRPP (art. 36)** : non appliqué.

**Ouvrir la Centrafrique** demande aussi la gestion du XAF.

### Phase 5 (en préparation) : Guinée équatoriale

Même principe que la Centrafrique. Le moteur `src/lib/fiscal/moteurs/guinee-equatoriale.ts` est dans `MOTEURS_EN_PREPARATION`. Ses 10 paramètres ont `validePar: null` ; la Guinée équatoriale reste au niveau `COMPTABILITE`. Il y a 9 tests dans `src/tests/moteur-guinee-equatoriale.test.ts`.

**Sources :**
- **Ley n° 1/2024, de 19 de noviembre, General Tributaria** (Boletín Oficial del Estado). Elle abroge la loi 4/2004. C'est un scan de 268 pages sans couche texte : les articles 75, 80, 128 à 133 et 155 ont été lus en image.
- **Formulaires officiels du ministère des Finances** (minhacienda-gob.com), qui confirment la loi 1/2024 et les taux de TVA de 15, 5 et 0 %.
- **INSESO et Fondo de Protección al Trabajador** : PwC Worldwide Tax Summaries, source secondaire. Aucun texte officiel n'a été trouvé.

**Ce que fait le moteur :**
- **TVA (art. 155).** 15 % et 5 %, sans centimes additionnels.
- **IS (art. 75 et 80).**
  - 25 % du bénéfice arrondi au millier inférieur.
  - Cuota Mínima Fiscal de 1,5 % des recettes, sans plancher, versée en deux fois (15 juillet et 15 janvier).
- **Impuesto sobre Sueldos y Salarios (art. 128 à 130).** Rémunération moins les cotisations salariales INSESO et FPT, annualisée. Barème de 0 à 25 % (exonération jusqu'à 1 400 000 par an), sans abattement forfaitaire ni quotient familial.
- **Cotisations.**
  - INSESO : 4,5 % salarié, 21,5 % employeur.
  - FPT : 0,5 % salarié, 1 % employeur.
  - Pas de plafond.

**Ce que l'interface a gagné :** rien.

**Points à faire valider par un professionnel équato-guinéen :**
1. **Taux INSESO et FPT**, leur plafond, et l'assiette du FPT salarial (brut ou net ?).
2. **Arrondi de la base de TVA (art. 155-1).**
3. **Dispense de Cuota Mínima Fiscal des sociétés nouvelles (art. 75-4)** : non traitée.
4. **Bonifications de l'art. 77** : non traitées.

**Ouvrir la Guinée équatoriale** demande aussi la gestion du XAF et des libellés en espagnol.

### Règles fiscales consultables (18/12/2026)

Les 13 pays préparés (niveau COMPTABILITE) ont maintenant leurs règles enregistrées et visibles, sans aucun calcul :

- `src/lib/pays/registre.ts` : administration fiscale renseignée pour chaque pays ; `reglesFiscalesConsultables(code)` est vrai aux niveaux COMPTABILITE et CALCULS.
- `src/lib/pays/regles-pays.ts` : `reglesDuPays(code, date)` met en forme les paramètres datés (taux, montants, barèmes, références, statut « à valider ») par catégorie. Il ne calcule rien.
- Route `GET /api/v1/fiscal/regles` et page « Fiscal → Règles fiscales du pays » (`/fiscal/regles`).
- Menu : la section Fiscal s'affiche pour les 13 pays avec cette seule page ; TVA, IS, IRPP, patente, déclarations, simulateur et calendrier restent réservés au niveau CALCULS (Togo).

La comptabilité SYSCOHADA et l'analyse ne dépendent pas du pays et fonctionnent déjà pour les 13 pays.

### Bibliothèque fiscale et douanière (18/12/2026, première étape)

Espace public `/bibliotheque` pour les acteurs internationaux : comprendre les similitudes et divergences entre États.

- **Ouvert à tous :** liste des 17 États ; fiche « en bref » par pays (administration, TVA, IS, impôts suivis, textes de référence) ; comparateur sur la TVA normale et l'IS.
- **Abonnés** (un dossier avec `abonnementFin` non échue) : autres thèmes du comparateur (TVA réduite, impôt minimum, barème des salaires, cotisations) et détail de toutes les règles d'un pays.
- `src/lib/bibliotheque/sources.ts` : catalogue des textes réellement lus (statut, source officielle ou secondaire, adresse vérifiée seulement). Les codes des douanes UEMOA et CEMAC sont « à collecter ».
- `src/lib/bibliotheque/comparateur.ts` : thèmes, valeur la plus courante par zone (égalités gérées), fourchettes communautaires UEMOA (TVA 15–20 %, directive 02/2009 ; IS 25–30 %, directive 08/2008), centimes additionnels signalés.
- Routes `GET /api/v1/bibliotheque/comparer` (gratuit ou abonnés selon le thème) et `GET /api/v1/bibliotheque/pays/[code]/regles` (abonnés, 402 sinon).

Étapes suivantes : textes article par article et recherche, codes des douanes et tarif extérieur commun, synthèses en anglais, forfait dédié aux lecteurs de la bibliothèque.

### Bibliothèque : douane UEMOA et CEMAC (18/12/2026)

Page `/bibliotheque/douane` et module `src/lib/bibliotheque/douane.ts`.

- **UEMOA** : tarif extérieur commun 2022, version 4 (e-docucenter.uemoa.int). 6 354 lignes sur 6 381 extraites dans `src/data/douane/tec-uemoa-2022.json` (code, désignation, droit). Cinq taux de droit : 0, 5, 10, 20 et 35 %. Sur toutes les lignes : RS 1 %, PCS 0,8 %, prélèvement CEDEAO 0,5 %. Code des douanes : Règlement n° 09/2001/CM/UEMOA, en vigueur le 01/01/2003 (référence vérifiée sur WIPO Lex, texte non lu : le PDF refuse le téléchargement automatique).
- **CEMAC** : code révisé par le Règlement n° 05/19-UEAC-010 A-CM-33 du 08/04/2019 (scan lu sur sgg.cg : 13 titres, 492 articles, effet à la signature). Le tarif CEEAC-CEMAC appliqué depuis le 01/01/2026 n'a été trouvé que dans la presse (0 à 40 %) : aucun taux repris, texte officiel à collecter, ainsi que les taux de la TCI et de la CCI (les sources secondaires se contredisent : 1 % ou 0,4 %).
- Recherche dans le TEC par code ou par mots : 5 lignes sans abonnement, toutes pour les abonnés (`GET /api/v1/bibliotheque/douane/tarif`).

### Bibliothèque : 17 États et synthèses en anglais (18/12/2026)

- Guinée, RDC et Comores ont désormais une fiche. Leurs règles sont dans `src/lib/bibliotheque/regles-hors-zone.ts` (lues par la bibliothèque seule, aucun moteur) :
  - Guinée, CGI L/2021/032/AN (dgi.gov.gn) : TVA 18 % (art. 373), IS 25 % de droit commun (30 % mines, 35 % téléphonie, banques, assurances, pétrole ; art. 229), IMF 0,5 % du chiffre d'affaires, plancher 10 M GNF (moyennes) ou 40 M GNF (grandes) (art. 244). Lois de finances postérieures non lues.
  - RDC, textes de la DGI (dgi.gouv.cd) : TVA 16 %, taux réduit 8 % ; IS 30 % et minimum 1 % du chiffre d'affaires (loi n° 23/053, en vigueur au 01/01/2026).
  - Comores : aucun texte officiel accessible, aucune valeur.
- Le comparateur couvre les 17 États ; ceux hors union sont marqués `HORS_UNION` (pas de valeur de zone).
- `src/lib/bibliotheque/synthese.ts` rédige la synthèse d'une fiche, en français ou en anglais, à partir des seules données enregistrées. Pages anglaises : `/library` et `/library/[country]`.

### Bibliothèque : codes article par article (18/12/2026)

- `scripts/textes/decouper_articles.py` découpe le texte d'un code (extrait par `pdftotext`, sans `-layout`) en articles, avec le chemin livre › titre › chapitre › section. Les en-têtes et pieds de page répétés sont retirés ; les annexes, circulaires et tables ne sont pas reprises. Le texte n'est pas réécrit.
- Codes découpés (`src/data/textes/*.json`, 8,3 Mo, lus sur disque côté serveur) : Cameroun CGI 2026, Gabon CGI 2025, Centrafrique CGI 2023, Tchad CGI 2026, Congo CGI tomes 1 et 2, Guinée CGI 2022, RDC Code des impôts 2023. À venir : UEMOA (textes non conservés localement), Guinée équatoriale (scan), Comores (pas de texte).
- `src/lib/bibliotheque/textes-articles.ts` : sommaire, article, recherche (numéro « article 229 » ou mots, sans accents). Sommaire et lecture libres ; recherche : 5 résultats sans abonnement, 100 pour les abonnés (`GET /api/v1/bibliotheque/textes/recherche`).
- Pages : `/bibliotheque/textes` et `/library/texts` (interface en anglais, textes dans leur langue officielle).
- 18/12/2026 : 14 codes (13 États). Ajout Togo (mise à jour 2023, OTR, copie archive.org : la mise à jour 2025 n'a pas pu être récupérée), Bénin 2023 (remplacé par le CGI 2026 le même jour), Burkina 2023 (remplacé par l'édition 2026 le 19/12/2026), Sénégal 2025 (annoté), Niger 2026, Mali 2017. Option `--annote` du découpage : textes d'application insérés rattachés à leur article ; textes reproduits après le code signalés comme tels. Non repris : Côte d'Ivoire (CGI 2026 consultable seulement sur cgici.com, éditeur privé indiqué par la DGI), Guinée-Bissau (codes séparés en portugais), Guinée équatoriale (scan), Comores.
- Inventaire des impôts : `scripts/textes/inventaire_impots.py` → `src/data/impots-codes.json` (intitulés du code, plages d'articles, famille attribuée par mots-clés). Affiché dans chaque fiche pays (« Tous les impôts, taxes et droits du code ») et dans `/bibliotheque/impots` / `/library/taxes` (familles × États). Les taux de ces impôts ne sont pas extraits : seuls ceux des paramètres datés (validés ou à valider) sont affichés.
- Taux de tous les impôts, Togo (18/12/2026) : `src/lib/bibliotheque/taux-impots.ts` (53 valeurs, 20 impôts), lues dans le CGI 2023, la LF 2025 (loi n° 2024-007, JO du 30/12/2024) et la LF 2026 (loi n° 2025-002, scan lu page par page). Une valeur changée par une loi de finances garde l'ancienne dans `remplace`. Toutes « à valider » (`validePar: null`) ; fiche de validation dans Claude Docs. Affichage abonnés : `/api/v1/bibliotheque/pays/[code]/taux`. Non lus : LF 2024 (n° 2023-017), CGI mis à jour 2025. Les tarifs ne sont pas des paramètres de calcul (`parametres.ts`) tant qu'ils ne sont pas validés.
- Taux de tous les impôts, Bénin (18/12/2026) : 54 valeurs, 29 impôts, lues dans le CGI 2026 de la DGI (loi n° 2021-15 mise à jour de la LF 2026, loi n° 2025-22). Le code consolidé indique la loi de finances qui a fixé chaque article modifié (`modifiePar`) ; `remplace` compare avec le CGI 2023. Le texte `bj-cgi` de la bibliothèque passe au CGI 2026 (659 articles, mêmes numéros qu'en 2023). Non intégrée : LFR 2026 (adoptée le 19/06/2026). Fiche de validation dans Claude Docs.
- Taux de tous les impôts, Niger (18/12/2026) : 70 valeurs lues dans le CGI 2026 (ordonnance n° 2025-44). `modifiePar` n'est posé que si la mention figure sous l'article cité.
- Codes sur deux colonnes : `scripts/textes/extraire_colonnes.py` remplace `pdftotext` (colonnes lues dans l'ordre, tableaux rendus « ▪ cellule | cellule »). Appliqué au Niger : `pdftotext` mélangeait des alinéas (art. 336, 419…), aucun pourcentage perdu. À examiner pour le même symptôme (articles hors de l'ordre) : RDC (64), Cameroun (52), Guinée (32), Congo tome 1 (20).
- Taux de tous les impôts, Tchad (19/12/2026) : 105 valeurs lues dans le CGI 2026 de la DGI et dans les lois de finances reproduites en annexe (accises, transferts d'argent, centimes…). « 44 LF 2026 » = article 44 de la LF 2026 ; l'édition omet les titres des LF 2017 et 2019, leurs articles sont rattachés d'après leur date d'effet. Texte réextrait (`extraire_colonnes.py … --corps=25,562,27,392`, découpage sans `--annote`) : 82 articles du code retrouvés, art. 769 absent du PDF. LF 2027 (loi n° 016/AN-SENAT/2026, document numérisé sans texte, lu à l'image) : 30 lignes `td-lf-2027` applicables au 01/01/2027 ; les 9 valeurs de 2026 qu'elles remplacent portent `jusquau: "2026-12-31"`. Aucun paramètre de calcul du pack (TVA, IS, IRPP, taxes sur salaires) ne change en 2027 ; seule l'assiette change pour les indemnités de départ à la retraite (30 % imposables), non traitées par le moteur.
- Taux de tous les impôts, Cameroun (19/12/2026) : 127 valeurs lues dans le CGI 2026 de la DGI (loi n° 2025/012), y compris le livre III de fiscalité locale (« C 83 »), le livre des procédures (« L 96 ») et les textes en annexe (« 6 loi n° 90/050 » : Crédit foncier et FNE ; « 3 ordonnance n° 89/004 » : redevance audiovisuelle ; « 2 décret n° 2016/072 » : CNPS). Taux donnés hors centimes additionnels. Chaque chiffre a été recherché dans l'article cité. Taux miniers absents du CGI (art. 239 bis renvoie au Code minier). Texte réextrait du PDF officiel : `extraire_colonnes.py … 1 --corps=34,640,44,292 --gouttiere`, puis `decouper_articles.py … --debut=24 --annexes=347` ; l'ancien découpage prenait les lignes à points de conduite pour une table des matières et perdait des barèmes (art. 69, 142), mélangeait au code les lois et décrets en annexe, et fondait les articles « C n » dans les voisins. Même risque, non vérifié, pour les codes découpés sans `--debut` (RDC, Congo…).
- Taux de tous les impôts, Guinée (19/12/2026) : 101 valeurs lues dans le CGI 2022 (loi L/2021/032/AN), PDF du ministère du Budget intitulé « projet, version finale », comparé au texte promulgué en ligne. Seul chiffre différent : art. 300 bis, 5e classe (800 millions dans le PDF, 1 milliard dans la loi promulguée, valeur retenue). L'ancien découpage mélangeait des colonnes et avalait une centaine d'articles bis et ter : 716 articles avant, 823 après. Extraction : `extraire_page_simple.py … tableaux-gn.txt` (25 tableaux saisis et vérifiés mot pour mot contre la page), puis `decouper_articles.py … gn-cgi --debut=14`. L'article 695 figure deux fois dans le PDF (le second est le 696 de la loi promulguée). Non lues : lois de finances 2022 à 2026 (la LF 2025 est un scan). Absents du CGI : cotisations sociales, accises à l'importation, tarif des armes.
- Taux de tous les impôts, Gabon (19/12/2026) : 147 valeurs, soit 106 du CGI 2025 de la DGI (textes non codifiés compris : « 14 et 25, LF 2017 (solidarité) »), 25 de la LF 2026 (loi n° 041/2025, JO 96 quater) et 16 de la LFR 2026 (loi n° 002/2026, JO 123 bis). « 4 (art. 221 du CGI) » = article 4 de la loi, qui réécrit l'article 221. Aucune des deux lois ne fixe de date d'effet : 1er janvier et 17 juillet 2026 sont retenus, à confirmer. Les valeurs remplacées restent avec `jusquau` (31/12/2025 ou 16/07/2026). Texte réextrait par `extraire_page_simple.py` et `tableaux-ga.txt` (28 tableaux recopiés et vérifiés mot à mot ; la ligne « @# page ; intitulé » marque le début des textes en annexe). Le tarif des patentes de 2025 (art. 271) est coupé à droite dans le PDF officiel. Points à trancher dans `question`.
- Taux de tous les impôts, Sénégal (19/12/2026) : 132 valeurs, 51 impôts, soit 115 du CGI annoté de janvier 2025 (DGID), 8 de la loi n° 2025-17 (JO 7853), 1 de la LF 2026 (droit de sortie sur la noix de cajou, art. 19) et 8 de la LFR 2026. La LFR a été rejetée par l'Assemblée puis mise en vigueur par le décret n° 2026-2416 du 19/11/2026 : articles lus dans le projet déposé le 18/09/2026, que le décret annexe ; chaque valeur porte une `question`. La loi n° 2025-17 ne fixe pas de date d'effet : 2 octobre 2025 (JO) retenu, à confirmer. Nouveau CGI adopté en Conseil des ministres le 10/12/2026, pas encore voté : non intégré. Texte réextrait par `extraire_page_simple.py` et `tableaux-sn.txt` (19 tableaux vérifiés mot à mot), puis `decouper_articles.py … --annote` : 755 articles conservés, 3 annexes retrouvées (licences, navigation maritime, médicaments), montants de l'art. 346 rétablis. Lignes de commande du fichier de tableaux : « @- » en-tête à retirer, « @+ page ; intitulé ; nom » annexe gardée comme un article.
- Taux de tous les impôts, Burkina Faso (19/12/2026) : 141 valeurs, 54 impôts, soit 135 du CGI édition 2026 (DGI, à jour de la LF 2026, textes annexes compris), 2 de la LF 2026 (contribution pour la recherche et l'innovation, art. 42, absente du code) et 4 anciennes valeurs du CGI 2023 avec leur date de fin (taxe sur les armes, retenue de TVA, taxe sur les activités financières, reçu de dépôt). Changements datés en lisant les lois de finances 2025 et 2026 (scans, lus à l'écran) ; texte de la LF 2024 non trouvé. LFR 2026 (votée le 23/09/2026) non publiée, donc non intégrée. Décret minier reproduit par le code : antérieur au Code minier de 2024, chaque tarif porte une `question`. Texte réextrait par `extraire_colonnes.py --intitules=11.5 --annexes=321 --tableaux=scripts/textes/tableaux-bf.txt`, puis `decouper_articles.py … --annote --annexes=321 --debut=17 --reperes=scripts/textes/reperes-bf.txt` : 874 articles du code et 929 des textes annexes. L'inventaire compte 50 impôts (régimes synthétiques et taxe sur les télécommunications ajoutés).
- Taux de tous les impôts, Mali (19/12/2026) : 161 valeurs, 53 impôts, dont 110 du CGI et du LPF en ligne (DGI, à jour au 02/08/2017) et 51 de textes postérieurs. La DGI ne publie pas de code consolidé plus récent : les modifications ont été cherchées dans 485 Journaux officiels lisibles de 2018 à 2026 (sgg-mali.ml). Textes retenus : lois n° 2018-009 et 2018-010, n° 2023-048 et 2023-049, ordonnances n° 2025-006 à 008 et 2025-015, décrets ISCP n° 2022-0555 et 2025-0732, passeport n° 2025-0730, mines (loi n° 2023-040, décret n° 2024-0396), transports n° 2025-0052, ressources locales (ordonnance n° 2026-022). Les lois de finances de 2019 à 2026 publiées ne modifient pas le code. Non lus : JO n° 3 de 2018 (absent du site), loi de finances 2018 (fin 2017), article 240 A (cité par les décrets ISCP, introuvable), annexe de l'arrêté TIPP de 2020 (non publiée). Les fins de validité sont fixées à la veille du JO qui publie la nouvelle valeur ; à confirmer. Texte refait par `scripts/textes/extraire_page_html.py` depuis la page HTML officielle : 1 349 articles du CGI et du LPF, tableaux compris.
- Taux de tous les impôts, RDC (19/12/2026) : 170 valeurs, 25 impôts. Code des impôts 2023 (55), loi n° 23/053 IS/IRPP applicable au 01/01/2026 (26), loi de finances 2026 (14) et rectificative du 07/08/2026 (33), rectificative 2025, Code minier 2018, recettes non fiscales. Les impôts cédulaires sont conservés avec une fin au 31/12/2025. Lois de finances 2024 (n° 23/056) et 2025 (n° 24/011) : texte promulgué introuvable, 10 valeurs viennent des projets et portent une question. Projet de loi de finances 2027 lu mais non repris (pas encore promulgué). Impôt foncier, impôt sur les véhicules et taxe de circulation : tarifs fixés par les provinces, absents du Code. Contradiction relevée : véhicules à 15/20/15 % (art. 8 de la loi n° 26/032) ou 10 % (annexe XVIII).
- Douane, tarifs et codes nationaux (19/12/2026) : `/bibliotheque/douane?tarif=CI|GN`. Tarif UEMOA complété à 6 381 lignes (27 lignes illisibles reprises des tarifs du Bénin et de la Côte d'Ivoire, qui concordent ; liste dans `lignesCompletees`). `tarif-ci-2026.json` : droit, TVA et autres taxes par ligne (document sans légende ni unité : sigles repris tels quels). `tarif-gn-2022.json` : droit, TVA, accise ; 34 lignes non lues, affichées comme telles. Écarts de droit avec l'UEMOA : Bénin 1, Côte d'Ivoire 10, Guinée 75. Codes des douanes article par article : Côte d'Ivoire (478), Mali (462), Guinée (466 + 356 bis), RDC (403), champ `douane: true` qui les tient hors de l'inventaire des impôts. Non repris : tarif des Comores (1 410 codes sur 7 526 absents du SH), ancien tarif CEMAC (reproduction interdite sans l'accord de la Commission), tarif RDC (non publié), code UEMOA (JO sénégalais n° 6089, scan), tarif CEEAC-CEMAC (en vente seulement). À faire : taxes nationales à l'importation des autres États, coût total d'importation.
- Découpage : un renvoi de note collé au numéro (« Art. 115 17: ») est reconnu ; 10 articles du Togo étaient fusionnés avec le précédent (dont l'art. 443).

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
| 2 (en cours) | Interface `MoteurFiscal` (fait). Brancher le moteur Togo sur `parametre()` à la place des valeurs écrites en dur. Menus fiscaux, calendrier et noms d'administration lus depuis le pack. Menus fiscaux masqués si le pays n'a pas `CALCULS`. | non | aucun pour le Togo ; les autres pays voient « Comptabilité seulement » |
| 3 | Paramètres en base (`parametres_pays`), saisie et validation dans l'administration. La page « Paramètres fiscaux » devient réelle. | migration | l'administrateur met les taux à jour sans déploiement |
| 4 (en préparation : Bénin, Côte d'Ivoire, Sénégal, Burkina Faso, Mali, Niger, Guinée-Bissau) | Premier pays UEMOA de plus (Bénin, Sénégal, Côte d'Ivoire ou Burkina Faso), avec un professionnel de ce pays qui valide les paramètres | non (paramètres) | nouveau pays au niveau `CALCULS` |
| 5 (en préparation : Cameroun, Gabon, Congo, Tchad, Centrafrique, Guinée équatoriale) | Zone CEMAC (Cameroun, Gabon…) : directives, XAF, douane | selon besoin | — |
| 6 | Secteur assurance (CIMA) : plan comptable et états propres | migration | dossiers d'assurance |
| — | Bibliothèque comparative : alimentée par les mêmes tables (pays, zones, paramètres datés, références légales) | avec la phase 3 | comparaisons entre pays |

## 6. Points à faire valider

- Les paramètres du Togo (`validePar` vide) : TVA 18 %, IS 27 %, MFP 1 % avec un minimum de 20 000, CNSS 4 % et 17,5 %, AMU 5 % et 5 %.
- Qui valide chaque nouveau pays, et sous quelle forme : nom, qualité, date. Cette trace est enregistrée avec chaque paramètre.
- Les monnaies à décimales (le franc congolais, CDF) : les montants sont aujourd'hui des entiers en F CFA. À traiter avant d'ouvrir la RDC.

### Douane du Togo et coût d'importation (19/12/2026)

- `src/lib/bibliotheque/cout-importation.ts` : droits et taxes d'une importation au Togo, dans l'ordre des textes (valeur en douane, droits et prélèvements, accise sur cette somme, TVA sur le tout ; CGI, art. 186 et 245).
- Ce dont l'assiette n'est écrite dans aucun texte lu (RIV, RI, TPI, TP, timbre douanier, scanner) est affiché à part et n'entre pas dans le total.
- Les mesures de la loi de finances 2026 (PUA, PNS, abattements, exonérations) s'arrêtent au 31/12/2026 (`FIN_LF_2026`). Après cette date les avantages ne sont plus appliqués et un avertissement s'affiche. À mettre à jour avec la loi de finances 2027.
- `accises-togo.ts` rattache les produits de l'article 243 du CGI à des codes : ce rattachement est le nôtre, à valider.
- Le portail togolais publie le tarif CEDEAO de juin 2022. 66 droits y diffèrent du TEC UEMOA version 4 (`tarif-tg-ecarts.json`). Le TEC UEMOA est retenu, l'écart est affiché.
- Le code des douanes (loi n° 2018-007) n'existe qu'en image : il n'est pas lisible article par article.

### Douane du Sénégal (19/12/2026)

- Code des douanes 2014 article par article (`sn-douane`, 429 articles), découpé avec `decouper_articles.py --debut=15`.
- `coutImportationSenegal` suit le calcul montré par la douane en juillet 2026 : prélèvements sur la valeur en douane ; taxe spécifique et droit d'enregistrement sur valeur + DD + RS ; TVA sur valeur + DD + RS + taxe spécifique. Les totaux officiels des utilitaires et tracteurs sont repris en test.
- Le total officiel des voitures (61,59 % et 64,01 %) contient une erreur de calcul sur la TVA. Notre calcul donne 61,97 % et 64,39 %.
- `accises-senegal.ts` : seuls les codes des cosmétiques viennent d'une liste officielle ; les autres rattachements sont à valider.
- À part, hors total : acompte d'impôt (3 %), prélèvement de conformité fiscale (12 %), taxe sur les emballages vides.
- Non trouvés : décret du PROMAD et ses exclusions, surtaxes en vigueur sur les cigarettes, pommes de terre et oignons.

### Douane du Burkina Faso (19/12/2026)

- Code des douanes 2025 (`bf-douane`, 474 articles). Le texte vient de la version de la commission des finances, sans ses annotations (retirées d'après la taille des caractères), puis comparée mot à mot à la loi signée, dont le PDF est une image avec un texte reconnu. Une seule différence de rédaction trouvée (article 9) : la loi signée est suivie.
- `accises-burkina.ts` : taxes du CGI, art. 354 à 382-1 ; rattachement aux codes à valider. `tva-bf-exonerations.json` : 359 codes de l'article 308 (266 exonérés, 18 en partie, 75 pour le matériel solaire sur attestation).
- `coutImportationBurkina` : taxes du CGI sur valeur + tous les droits ; TVA sur le tout ; acompte (1 % ou 5 %) à part.
- À confirmer : PCS (1 % dans un texte de 2015 ; l'acte additionnel n° 03/2017/CCEG/UEMOA l'a réduit, 0,8 % ailleurs dans l'UEMOA), cumul du PC-AES et de l'ancien PC, contributions lues dans le rapport OMC de 2017.

### Douane de la Guinée-Bissau (21/12/2026)

- `scripts/textes/decouper_pt.py` : quatre textes portugais (`gw-douane`, `gw-douane-uemoa`, `gw-iva`, `gw-iec`). Page 48 et annexe II du code de l'IVA, et tableau du code de l'IEC : images recopiées à la main (`page-48-iva-gw.txt`, `anexo-2-iva-gw.txt`, `anexo-iec-gw.txt`).
- `accises-guinee-bissau.ts` : accise de l'ordre de service GDGA 7/22 (loi n° 1/2022), comptée ; taux du code de l'IEC (loi n° 6/2022), montrés hors total. Carburants : GDGA 12/25. TDUS : GDGA 11/21.
- TVA à 10 % : l'annexe I ne donne pas de codes ; rattachement d'après l'ordre de service GDGA 37/18 (2018) pour les seuls produits que l'annexe garde. L'annexe II imprimée a des trous (30.04.10 à 30.04.39, 70.17 à 90.12.10).
- À confirmer : taux du PCS (1 % ou 0,8 %), accise réellement appliquée, base du fonds routier, lois de finances postérieures à 2022 (non trouvées).

### Douane et impôts du Niger (19/12/2026)

- `ne-cgi.json` : articles modifiés ou créés par l'ordonnance n° 2026-45 du 21/08/2026 recopiés à la main depuis le scan (mention sous chaque article). Tableaux des articles 863 et 864 non recopiés.
- `ne-douane.json` : loi n° 2018-19, 382 articles, extraite avec `pdftotext -layout` (sans cette option, les alinéas sont mélangés).
- `accises-niger.ts` : accises (art. 369), TVA (art. 322 et 336), TIPP (art. 384), avec les codes du CGI ramenés à la nomenclature 2022. Prélèvement FSSP : source secondaire, hors total.
- Non trouvés : texte de l'ordonnance n° 2025-35, liste des quotas de l'ordonnance n° 2025-36, liste du matériel agricole exonéré, liste des produits de la taxe environnement, taux nigériens du PCS et du PC-AES.

### Douane du Mali (19/12/2026)

- Prélèvements : lettre circulaire n° 0021 du 05/12/2022 (RS 1 %, PCS 0,8 %). PC-AES cité par un arrêté de février 2026 ; son taux (0,5 %) vient de la presse.
- `accises-mali.ts` : codes et taux de l'ISCP écrits dans l'annexe du décret n° 2025-0732. Le code 2202.90 de l'annexe est ramené à 2202.91 et 2202.99 (SH 2022).
- `tva-ml.json` : listes de l'article 195 et de l'annexe D du CGI, et de l'ordonnance n° 2020-012 (énergies renouvelables), ramenées à la nomenclature 2022. `conversions` garde chaque équivalence, `sansEquivalent` les codes laissés de côté.
- `coutImportationMali` : ISCP sur valeur + tous les droits ; TVA sur le tout ; précompte de 5 % à part.
- Non trouvés : produits et taux de la TAI et de la TCI, montants de la TIPP, annexe fiscale 2026.

## Fichiers déposés le 21/12/2026 : Togo 2025 et douane du Bénin

- `tg-cgi` passe de la mise à jour 2023 à l'édition OTR d'avril 2025 (652 articles) ; `tg-lpf` ajoute le livre des procédures fiscales (548). `scripts/textes/preparer_togo_benin.py` retire les notes de bas de page et sépare les deux livres. Le fichier n'a pas d'adresse publique connue (`url: null`).
- Écarts trouvés avec les taux de 2023 : taux réduit de TVA de 10 % abrogé (art. 195) ; jeux de hasard 7 % au lieu de 5 % (art. 233, déjà 7 % dans `togo-rules.ts`) ; patente de la vente de véhicules d'occasion (art. 254). L'édition ne cite pas la loi : date à confirmer.
- Annexe TVA (368 codes) : `scripts/textes/annexe_tva_togo.py` → `exonerations-tva-togo.ts`, appliquée à l'estimation d'importation. 19 codes ne sont exonérés qu'en partie (« Ex », riz sauf riz de luxe, butane domestique, manchons) : TVA comptée et signalée.
- `bj-douane` (505 articles, édition de décembre 2020) et `bj-douane-cedeao` (313 articles, seule version française du code de la CEDEAO en ligne ici).
- À contrôler : `sanctions-lpf.ts` et `calculatePenalitesRetard` face au LPF 2025 (l'art. 116 interdit le cumul avec l'art. 115 et fixe 10 %, l'art. 117 fixe 20 %, 40 % pour la TVA).
- Déjà en ligne, rien à changer : RDC 2023, Guinée 2022, LF 2026 du Togo, CGI 2026 du Bénin et du Cameroun. L'extrait du Burkina Faso est un recueil privé de 12 pages, non repris.
- Code des douanes de la CEMAC (21/12/2026) : règlement n° 05/19-UEAC-010 A-CM-33, 492 articles (`cemac-douane`), un seul texte pour six États grâce au champ `etats` de `CodeArticles`. Lignes de commande en tête de `scripts/textes/preparer_cemac.py`. Fautes du document corrigées dans la numérotation : « Articles 40 », « Article. 108 », second « Article 24 » qui est le 25. Les 17 États ont une fiche dans `DOUANES_NATIONALES`. Non lus : code et tarif harmonisés CEEAC-CEMAC de 2024, code des Comores de 2024, code du Togo (images).
- Code des douanes des Comores (21/12/2026) : version 2024 publiée par le ministère de la Justice, 526 articles et 12 articles bis à decies (`km-douane`). Lignes de commande en tête de `scripts/textes/preparer_comores.py`. L'article 310 est imprimé en deux rédactions, gardées toutes les deux. Les 21 arrêtés d'application reproduits dans le même PDF ne sont pas repris. `decouper_articles.py` garde maintenant le trait d'union de « ci-dessus », « procès-verbal », « celui-ci » en fin de ligne ; les codes découpés avant n'ont pas été refaits, sauf `cemac-douane`.
- Traits d'union (21/12/2026) : `scripts/textes/corriger_traits_union.py` a rétabli 869 mots coupés en fin de ligne dans 26 textes (« cidessus », « procèsverbal »…). À relancer après chaque nouveau découpage. Contrôle : hors traits d'union, les textes sont identiques à avant.
- Code des douanes du Togo (21/12/2026) : loi n° 2018-007, 401 articles et le lexique (`tg-douane`), lus par Tesseract sur le scan de togotrade.gouv.tg puis relus en entier. Lignes de commande en tête de `scripts/textes/preparer_togo_douane.py`, qui contient toutes les corrections. Bandes floues recopiées depuis l'image. Pages 43 et 44 remises dans l'ordre. Pages imprimées 128 et 133 absentes du document : articles 372, 373, 389 à 391, fin du 388 et début du 392 signalés comme non lus. Fautes d'origine gardées (« minitres », « aliéna », « d'un d'huissier », lettres « a, c » à l'article 196).
