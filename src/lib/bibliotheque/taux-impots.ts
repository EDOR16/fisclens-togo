/**
 * Taux et tarifs relevés dans les textes officiels, impôt par impôt.
 *
 * Ces valeurs sont lues dans le code et les lois de finances, mais aucune n'a
 * encore été validée par un professionnel du pays : elles s'affichent avec la
 * mention « à valider ». Une loi de finances qui change un taux ajoute une ligne
 * (avec `remplace`) : l'ancienne valeur reste dans l'historique.
 */

export type TexteSource = {
  id: string;
  titre: string;
  url: string;
  /** Date d'entrée en vigueur des modifications, si la loi la fixe. */
  enVigueur: string | null;
};

export const TEXTES_SOURCES: Record<string, TexteSource> = {
  "tg-cgi-2023": {
    id: "tg-cgi-2023",
    titre: "CGI du Togo, mise à jour 2023 (OTR)",
    url: "https://web.archive.org/web/20250727161252/https://www.otr.tg/index.php/fr/impots/reglementations-fiscales/code-general-des-impots/352-code-general-des-impots-mise-a-jour-2023/file.html",
    enVigueur: null,
  },
  "tg-lf-2025": {
    id: "tg-lf-2025",
    titre: "Loi n° 2024-007 du 30 décembre 2024, loi de finances 2025 (JO n° 136 bis)",
    url: "https://commerce.gouv.tg/wp-content/uploads/2025/01/LOIS-DE-FIANCE-REC-E-2024-ET-LOI-DE-FINANCE-2025_compressed.pdf",
    enVigueur: "2025-01-01",
  },
  "tg-lf-2026": {
    id: "tg-lf-2026",
    titre: "Loi n° 2025-002, loi de finances 2026",
    url: "https://finances.gouv.tg/wp-content/uploads/2026/01/Loi-de-finances-de-lannee-exercice-2026.pdf",
    enVigueur: "2026-01-01",
  },
  "bj-cgi-2026": {
    id: "bj-cgi-2026",
    titre: "CGI du Bénin 2026, mis à jour de la loi n° 2025-22 du 8 décembre 2025 (DGI)",
    url: "https://apisiteweb.impots.bj//media/6adcbd46ab83b_B%C3%A9nin-Code%20G%C3%A9n%C3%A9ral%20des%20Imp%C3%B4ts%202026.pdf",
    enVigueur: "2026-01-01",
  },
};

export type TauxReleve = {
  pays: string;
  impot: string;
  objet: string;
  valeur: string;
  article: string;
  source: keyof typeof TEXTES_SOURCES;
  /** Loi de finances qui a fixé la valeur, quand le code consolidé l'indique. */
  modifiePar?: string;
  /** Valeur antérieure remplacée par ce texte. */
  remplace?: string;
  /** Point que le professionnel doit trancher. */
  question?: string;
  validePar: string | null;
};

const tg = (impot: string, objet: string, valeur: string, article: string, source: TauxReleve["source"], extra: Partial<TauxReleve> = {}): TauxReleve => ({
  pays: "TG",
  impot,
  objet,
  valeur,
  article,
  source,
  validePar: null,
  ...extra,
});

export const TAUX_RELEVES: TauxReleve[] = [
  // Impôt sur le revenu des personnes physiques
  tg("IRPP", "Barème annuel", "0 % jusqu'à 900 000 ; 3 %, 10 %, 15 %, 20 %, 25 %, 30 % par tranches ; 35 % au-delà de 20 000 000 FCFA", "74", "tg-cgi-2023"),
  tg("IRPP", "Abattement pour frais professionnels (salaires)", "28 %, sur la fraction n'excédant pas 10 000 000 FCFA", "26", "tg-cgi-2023"),
  tg("IRPP", "Réduction pour charges de famille", "10 000 FCFA par personne à charge et par mois, 6 au plus", "73", "tg-cgi-2023"),
  tg("IRPP", "Revenus d'affaires au régime réel", "30 % du bénéfice", "78", "tg-cgi-2023"),
  tg("IRPP", "Retenue sur revenus distribués (personne physique, libératoire)", "13 % ; 3 % pour les dividendes de sociétés cotées à la BRVM", "79", "tg-cgi-2023"),
  tg("IRPP", "Retenue sur revenus distribués (personne morale)", "13 % ; 7 % pour les dividendes de sociétés cotées à la BRVM", "79", "tg-cgi-2023"),
  tg("IRPP", "Retenue sur revenus de placements à revenu fixe", "Personne morale : 6 % (3 % ou 0 % pour certaines obligations publiques, 3 % sur plus-values d'obligations) ; personne physique : 13 % libératoire", "80", "tg-cgi-2023"),
  tg("IRPP", "Gains de paris et jeux de hasard", "Exonérés jusqu'à 500 000 FCFA par gain ; au-delà, imposés selon l'article 99 bis du LPF", "36 et 37", "tg-lf-2026", {
    question: "La presse indique une retenue de 5 % sur les gains d'au moins 500 000 FCFA (art. 99 bis du LPF). Le taux est à confirmer.",
  }),
  // Taxe sur les plus-values
  tg("Taxe sur les plus-values de cession", "Immeubles, droits immobiliers, actions et parts sociales", "7 % de la plus-value", "90", "tg-cgi-2023"),
  tg("Taxe sur les plus-values de cession", "Titres miniers et licences d'exploitation", "15 % de la plus-value", "90", "tg-cgi-2023"),
  // IS et minimum
  tg("Impôt sur les sociétés", "Taux", "27 % du bénéfice imposable", "113", "tg-cgi-2023"),
  tg("Minimum forfaitaire de perception", "Taux général", "1 % du chiffre d'affaires HT du dernier exercice, 20 000 FCFA au moins (régime réel)", "120", "tg-lf-2026"),
  tg("Minimum forfaitaire de perception", "Importation de véhicules d'occasion pour la revente", "2 % de la valeur en douane", "120", "tg-lf-2025"),
  // Régime synthétique
  tg("Taxe professionnelle unique (TPU)", "Régime déclaratif", "2 % du CA (production, commerce) ; 8 % du CA (services) ; 20 000 FCFA au moins", "134", "tg-cgi-2023", {
    question: "Des commentaires de la LF 2026 indiquent un changement de périmètre de la TPU ; l'article 134 ne figure pas dans la liste des articles modifiés. Le régime 2023 est-il toujours en vigueur ?",
  }),
  tg("Taxe professionnelle unique (TPU)", "Régime forfaitaire (CA ≤ 30 000 000 FCFA)", "Montants fixes par tranche de CA et par activité (transporteurs, artisans, éleveurs…)", "135", "tg-cgi-2023"),
  // TVM et TETTIC
  tg("Taxe sur les véhicules à moteur", "Transport de personnes", "5 000 à 40 000 FCFA par an selon la puissance", "162", "tg-cgi-2023"),
  tg("Taxe sur les véhicules à moteur", "Transport de marchandises et autres", "20 000 à 55 000 FCFA par an selon la puissance (moitié pour les redevables de la TPU transporteurs)", "162", "tg-cgi-2023"),
  tg("Taxe sur les entreprises de télécommunications (TETTIC)", "Opérateurs titulaires d'une licence", "5 % du CA HT des services de télécommunications mobiles, hors interconnexion et partage d'infrastructures", "171 ter et 171 quater", "tg-lf-2026", {
    remplace: "Taxe créée par la LF 2025 (5 % du CA annuel HT) ; base précisée par la LF 2026",
  }),
  // TVA
  tg("Taxe sur la valeur ajoutée", "Taux normal", "18 %", "195", "tg-cgi-2023"),
  tg("Taxe sur la valeur ajoutée", "Taux réduit", "10 % (hôtellerie, restauration et circuits touristiques agréés)", "195", "tg-cgi-2023"),
  tg("Taxe sur la valeur ajoutée", "Seuil d'assujettissement", "Chiffre d'affaires supérieur à 100 000 000 FCFA (professions libérales assujetties de plein droit)", "176 et 177", "tg-lf-2025", { remplace: "60 000 000 FCFA" }),
  // Taxes sur le chiffre d'affaires spécifiques
  tg("Taxe sur les activités financières", "Taux", "10 %", "220", "tg-cgi-2023"),
  tg("Taxe sur les conventions d'assurance", "Tarifs", "Navigation 5 % ; incendie 25 % (20 % pour les biens professionnels) ; vie 3 % ; autres 6 % ; crédit à l'exportation 0,20 %", "228", "tg-cgi-2023"),
  tg("Taxe sur les produits des jeux de hasard", "Taux", "5 % de la marge brute (paris à cote fixe) ; 5 % des recettes brutes (paris mutuels et autres jeux)", "233", "tg-cgi-2023"),
  tg("Taxe à l'émission des billets d'avion", "Tarif", "2 000 FCFA par billet", "238", "tg-cgi-2023"),
  // Accises
  tg("Droits d'accises", "Produits pétroliers", "Super 57,76 F/l ; gazole 48,06 F/l ; carburéacteur 59,99 F/l ; fuel 15 F/l ; huiles 50 F/l ; graisses 60 F/kg ; pétrole lampant, butane, biocarburant 0", "241", "tg-cgi-2023", {
    question: "Ces tarifs peuvent être modifiés par voie réglementaire : un texte récent les a-t-il changés ?",
  }),
  tg("Droits d'accises", "Boissons", "Gazeuses, énergisantes et sucrées 10 % ; autres non alcoolisées 5 % ; bières 20 % ; autres alcools 60 %", "243", "tg-lf-2025", {
    remplace: "Non alcoolisées 5 % ; bières 18 % ; autres alcools 50 %",
  }),
  tg("Droits d'accises", "Tabacs", "50 %", "243", "tg-lf-2025", { remplace: "100 %" }),
  tg("Droits d'accises", "Autres produits", "Farine de blé et huiles 1 % ; parfumerie et cosmétiques 15 % ; café et thé 10 % ; véhicules de tourisme ≥ 13 CV 5 % ; bouillons 15 % ; sachets plastiques 5 % ; pierres et métaux précieux 15 %", "243", "tg-lf-2025", {
    remplace: "Bouillons, sachets plastiques et pierres précieuses non taxés",
  }),
  // Fiscalité locale
  tg("Patente", "Droit proportionnel", "0,55 % à 1,20 % du CA HT selon le secteur et la tranche (4 tranches jusqu'à plus de 50 milliards) ; réduction de 60 % pour les revendeurs de tissus pagnes", "254", "tg-cgi-2023"),
  tg("Taxe foncière", "Propriétés bâties", "7,5 % du revenu net cadastral (valeur locative moins 50 %)", "270 et 275", "tg-cgi-2023"),
  tg("Taxe foncière", "Propriétés non bâties", "0,5 % de la valeur vénale", "276", "tg-cgi-2023"),
  tg("Taxe foncière", "Valeur locative des locaux inscrits à l'actif", "6 % de la valeur vénale, terrains et agencements compris", "271", "tg-lf-2026"),
  tg("Taxe d'habitation", "Tarifs", "2 000 FCFA (studio) à 100 000 FCFA (étage de plus de deux niveaux ou plus de 600 m²)", "296", "tg-cgi-2023"),
  tg("Autres taxes au profit des collectivités", "Tarifs", "Fixés par délibération des collectivités territoriales", "299", "tg-cgi-2023"),
  // Enregistrement
  tg("Droits d'enregistrement", "Ventes d'immeubles à titre onéreux", "0,6 % + taxe additionnelle de 0,3 % pour les collectivités ; droit fixe de 35 000 FCFA pour les mutations totales d'immeubles immatriculés", "443", "tg-lf-2026", {
    remplace: "La LF 2026 retire de l'article les droits d'immatriculation (0,6 %) et de morcellement (0,3 %), repris à l'article 641",
  }),
  tg("Droits d'enregistrement", "Ventes de meubles", "2 %", "449", "tg-lf-2025", { remplace: "5 %" }),
  tg("Droits d'enregistrement", "Licitations", "Meubles 2 % ; immeubles : tarif des ventes d'immeubles (art. 443)", "410 et 411", "tg-lf-2026", { remplace: "Meubles 7 % (avant 2025) ; immeubles 5 % (avant 2026)" }),
  tg("Droits d'enregistrement", "Marchés (travaux et services)", "1,5 % ; 1 % pour certains marchés", "412", "tg-lf-2025", { remplace: "2 %" }),
  tg("Droits d'enregistrement", "Adjudications au rabais", "Droit fixe de 50 000 à 1 000 000 FCFA selon le montant", "395", "tg-lf-2025"),
  tg("Droits d'enregistrement", "Baux à durée limitée", "2 % du montant cumulé des loyers", "398", "tg-cgi-2023"),
  tg("Droits d'enregistrement", "Hypothèques", "1 %", "406", "tg-cgi-2023"),
  tg("Droits d'enregistrement", "Jugements et sentences arbitrales", "5 % des dommages-intérêts (décisions passées en force de chose jugée) ; 2,5 % pour les sentences arbitrales", "407", "tg-lf-2026"),
  tg("Droits d'enregistrement", "Partages", "1 %", "429", "tg-cgi-2023"),
  tg("Droits d'enregistrement", "Fusions de sociétés", "1 % (art. 438) ou 2 % (art. 441)", "438 et 441", "tg-cgi-2023", {
    question: "Les articles 438 et 441 fixent deux taux différents pour les mêmes actes de fusion. Lequel s'applique ?",
  }),
  tg("Droits d'enregistrement", "Successions", "2 % à 10 % en ligne directe et entre époux ; jusqu'à 45 % entre non-parents", "419", "tg-cgi-2023"),
  tg("Droits d'enregistrement", "Actes innomés", "Droit fixe de 5 000 FCFA", "390", "tg-cgi-2023"),
  // Timbre
  tg("Droits de timbre", "Timbre de dimension", "250 à 5 000 FCFA selon le format du papier", "590", "tg-cgi-2023"),
  tg("Droits de timbre", "Effets de commerce", "3 ‰ (1 ‰ pour le warrant agricole)", "602", "tg-cgi-2023"),
  tg("Droits de timbre", "Quittances", "0 à 100 FCFA par tranche, puis 50 FCFA par 50 000 FCFA au-delà de 100 000", "607", "tg-cgi-2023"),
  tg("Droits de timbre", "Passeports, visas, cartes grises et autres documents", "Passeport 3 000 ; visas 10 000 à 75 000 ; cartes de séjour 100 000 à 500 000 ; cartes grises 5 500 à 31 000 FCFA", "623", "tg-lf-2025"),
  // Conservation foncière
  tg("Droits de conservation foncière", "Droits proportionnels", "Immatriculation 0,6 % ; mutation partielle à titre onéreux 0,3 % ; mutation à titre gratuit 1 % ; hypothèques, baux, fusion et morcellement 1 % ; réévaluation 3,5 % de l'augmentation de valeur", "641", "tg-lf-2026"),
  tg("Droits de conservation foncière", "Droits fixes", "1 000 FCFA par page certifiée ; 10 000 FCFA (état descriptif) ; 15 000 FCFA (autres opérations)", "642", "tg-lf-2026"),
];

const bj = (impot: string, objet: string, valeur: string, article: string, extra: Partial<TauxReleve> = {}): TauxReleve => ({
  pays: "BJ",
  impot,
  objet,
  valeur,
  article,
  source: "bj-cgi-2026",
  validePar: null,
  ...extra,
});

// Bénin : tout est lu dans le CGI 2026, qui intègre les lois de finances 2024 à 2026 ;
// `remplace` compare avec le CGI 2023.
TAUX_RELEVES.push(
  bj("Impôt sur les sociétés", "Taux", "25 % (industrie hors extraction, enseignement privé) ; 30 % pour les autres personnes morales", "46"),
  bj("Impôt sur les sociétés", "Minimum de perception", "1 % des produits encaissables ; 3 % (BTP) ; 10 % (sociétés à prépondérance immobilière) ; 250 000 FCFA au moins", "47", { modifiePar: "LF 2024" }),
  bj("Impôt sur les sociétés", "Négoce d'œuvres d'art", "IS 20 % ; minimum 0,5 % des produits encaissables ; TPS 3 %", "145", { modifiePar: "LF 2025" }),
  bj("Impôt sur les bénéfices d'affaires", "Taux", "30 % ; 25 % pour l'enseignement privé", "63"),
  bj("Impôt sur les bénéfices d'affaires", "Minimum de perception", "1,5 % des produits encaissables ; 3 % (BTP) ; 10 % (prépondérance immobilière) ; 250 000 FCFA au moins", "64", { modifiePar: "LF 2024 et LF 2026" }),
  bj("Impôt sur le revenu des capitaux mobiliers", "Dividendes et autres revenus d'actions", "5 % (non-résidents, sociétés cotées à la BRVM, plus-values de cession d'actions) ; 10 % (autres dividendes) ; 15 % (autres revenus)", "86"),
  bj("Impôt sur le revenu des capitaux mobiliers", "Obligations", "6 % ; 3 % ou 0 % pour les obligations publiques de l'UEMOA de 5 à 10 ans ou de plus de 10 ans ; 5 % sur les plus-values de cession", "87"),
  bj("Impôt sur le revenu des capitaux mobiliers", "Créances, dépôts et cautionnements", "15 %", "88"),
  bj("Impôt sur les revenus fonciers", "Taux", "12 % + redevance ORTB de 4 000 FCFA", "104"),
  bj("Impôt sur les revenus fonciers", "Retenue sur loyers", "12 % ; 10 % si le bailleur relève de l'IBA ou de l'IS", "106"),
  bj("Taxe sur les plus-values immobilières", "Taux", "5 % de la plus-value, 1 % du prix de cession au moins", "115"),
  bj("Impôt sur les traitements et salaires", "Barème mensuel", "0 % jusqu'à 60 000 ; 10 % ; 15 % ; 19 % ; 30 % au-delà de 500 000 FCFA", "125"),
  bj("Retenues à la source", "Acompte sur impôt assis sur les bénéfices (AIB)", "1 % (importations, achats et travaux des entreprises immatriculées, marchés publics) ; 3 % (services des immatriculés) ; 5 % (non-immatriculés et factures normalisées)", "132"),
  bj("Retenues à la source", "AIB sur opérations des entreprises inconnues du fichier", "10 %", "137"),
  bj("Retenues à la source", "Sommes versées aux non-résidents", "20 %", "142"),
  bj("Prélèvement libératoire sur les hydrocarbures", "Ventes par des non-domiciliés", "0,3 FCFA par litre", "144"),
  bj("Taxe foncière unique", "Fourchette des taux communaux", "Non bâti 3 à 7 % ; bâti 4 à 8 % ; à défaut de délibération : 5 % et 6 %", "159", { modifiePar: "LF 2024" }),
  bj("Taxe sur les véhicules à moteur", "Tarifs annuels", "Transport privé 20 000 à 60 000 FCFA ; transport public 38 000 à 136 400 FCFA ; trois-roues 15 000 FCFA ; véhicules de société 150 000 ou 200 000 FCFA", "168"),
  bj("Taxes sur les armes à feu, pirogues et taxis", "Tarifs", "Armes 2 000 à 20 000 FCFA ; pirogues motorisées 300 à 500 FCFA par jour ; taxis 0 à 5 000 FCFA par mois", "174, 176 et 177"),
  bj("Taxe professionnelle synthétique", "Taux", "5 % des recettes annuelles, 10 000 FCFA au moins + redevance ORTB de 4 000 FCFA", "183", { modifiePar: "LF 2024" }),
  bj("Versement patronal sur salaires", "Taux", "4 % ; 2 % pour l'enseignement privé", "194"),
  bj("Contribution des patentes", "Droit fixe", "70 000 FCFA (1re zone) ou 60 000 FCFA (2e zone) jusqu'à 1 milliard de CA, + 10 000 FCFA par milliard ; importateurs 150 000 à 1 125 000 FCFA", "202 et 203"),
  bj("Contribution des patentes", "Droit proportionnel", "12 % à 25 % de la valeur locative selon la commune (Cotonou 17 %, Parakou 25 %)", "205"),
  bj("Contribution des licences", "Tarif", "30 000 à 100 000 FCFA selon le CA et la zone", "215"),
  bj("Taxe de développement du sport", "Taux", "0,1 % du CA HT (entreprises d'au moins 1 milliard de CA)", "220", { modifiePar: "LF 2024" }),
  bj("Taxe d'enlèvement des ordures ménagères", "Tarif", "Fixé par voie réglementaire", "222", { modifiePar: "LF 2024", remplace: "Prélèvement communal de 500 à 8 000 FCFA joint à la taxe foncière unique (art. 159)" }),
  bj("Taxe sur la valeur ajoutée", "Taux", "18 %", "241"),
  bj("Taxe sur la valeur ajoutée", "Retenue à la source sur marchés publics", "100 % ou 40 % de la TVA selon le fournisseur", "263", { modifiePar: "LF 2025" }),
  bj("Taxe sur la valeur ajoutée", "Déduction du carburant (BTP)", "Limitée à 90 % de la TVA facturée", "247", { modifiePar: "LF 2026" }),
  bj("Taxe sur les activités financières et assurances", "Taux", "Assurance incendie 20 % ; assurance transport 5 % ; autres cas 10 %", "269", {
    question: "L'article 269 ne cite que des assurances. Les opérations bancaires relèvent-elles bien du taux de 10 % « dans tous les autres cas » ?",
  }),
  bj("Taxe sur les jeux de hasard", "Taux", "10 % du prix des billets ; 25 % du produit brut des jeux en ligne ; 15 % pour les casinos", "272", { modifiePar: "LF 2025", remplace: "Jeux en ligne 25 % du produit net ; pas de taux propre aux casinos" }),
  bj("Contribution sur les communications électroniques", "Taux", "5 % du prix HT du service (appels, données, transferts et retraits d'argent, avec bases minimales)", "273"),
  bj("Droits d'accises", "Tabacs", "40 %", "277", { modifiePar: "LF 2025", remplace: "50 %" }),
  bj("Droits d'accises", "Boissons", "Boissons alcoolisées 15 % ; énergisantes 20 % ; autres non alcoolisées 7 % ; eau minérale et jus importés 20 %", "277", { modifiePar: "LF 2025", remplace: "Bières 20 %, vins 40 %, liqueurs et champagnes 45 %" }),
  bj("Droits d'accises", "Autres produits", "Farine de blé et huiles 1 % ; pâtes importées 5 % ; bouillons 10 % ; café, thé 10 % ; parfumerie 15 % ; sachets plastiques 5 % ; marbre, or et pierres précieuses 10 %", "277"),
  bj("Droits d'accises", "Taxe spécifique unique sur les produits pétroliers", "Super 65 F/l ; essence ordinaire 55 F/l ; gazole 20 F/l ; lubrifiants 17 F/l ; graisses 23 F/kg ; pétrole, fuel-oil, butane 0", "283", {
    question: "Le gouvernement peut modifier ces tarifs par voie réglementaire : un texte récent les a-t-il changés ?",
  }),
  bj("Droits d'accises", "Véhicules de tourisme", "10 %", "289"),
  bj("Taxe de séjour", "Tarif", "500, 1 500 ou 2 500 FCFA par nuit selon le prix de la chambre", "292"),
  bj("Contribution au développement local", "Tarifs", "Fourchettes fixées par les communes : 1 à 5 FCFA par kg de produits agricoles ; 500 à 1 000 FCFA par madrier ; 500 à 2 000 FCFA par bille ; 100 à 200 FCFA par tête de bétail…", "300", { modifiePar: "LF 2024" }),
  bj("Prélèvement sur les véhicules d'occasion", "Tarif", "50 000 FCFA par véhicule importé", "304"),
  bj("Taxes locales diverses", "Pacage, spectacles, boissons artisanales, publicité", "Pacage 100 à 500 FCFA par animal ; spectacles 1 à 5 % des recettes ; boissons artisanales 5 à 6 000 FCFA ; publicité 750 à 375 000 FCFA selon le support", "305, 307, 308 et 312"),
  bj("Taxe sur la consommation d'électricité et d'eau", "Tarif", "2 ou 3 FCFA/kWh en basse tension selon le département ; 1 FCFA/kWh en moyenne tension ; eau : par voie réglementaire", "316"),
  bj("Droits d'enregistrement", "Ventes d'immeubles et fonds de commerce", "5 % (immeubles, parts de sociétés à prépondérance immobilière, fonds de commerce, droit au bail)", "331, 334 et 335", { modifiePar: "LF 2024" }),
  bj("Droits d'enregistrement", "Échanges d'immeubles", "2 %", "332"),
  bj("Droits d'enregistrement", "Ventes publiques de meubles", "1 %", "336"),
  bj("Droits d'enregistrement", "Baux", "Immeubles 1 % du cumul des loyers ; meubles 1 % (durée limitée) ou 5 % (illimitée)", "341 et 342"),
  bj("Droits d'enregistrement", "Partages", "0,5 %", "343"),
  bj("Droits d'enregistrement", "Marchés publics", "1 % ; 0,5 % pour les marchés d'au moins 20 milliards de FCFA", "346", { modifiePar: "LF 2024", remplace: "1 % sans taux réduit" }),
  bj("Droits d'enregistrement", "Jugements", "5 % des condamnations ; 4 % en matière sociale ; 25 % pour la liquidation d'astreinte", "349"),
  bj("Droits d'enregistrement", "Successions et donations", "Successions enregistrées gratis ; donations 5 %", "394"),
  bj("Droits d'enregistrement", "Minimum de perception", "2 500 FCFA", "328"),
  bj("Droits de timbre", "Timbre de dimension", "1 200 FCFA par feuille", "410"),
  bj("Droits de timbre", "Effets de commerce", "1 FCFA par 1 000 FCFA", "415"),
  bj("Droits de timbre", "Quittances", "100 FCFA par quittance ; 1 % des paiements en espèces de plus de 100 000 FCFA", "423", { modifiePar: "LF 2025", remplace: "Amende de 5 % des paiements en espèces au-delà du seuil (art. 503)" }),
);

export const tauxDuPays = (pays: string) => TAUX_RELEVES.filter((t) => t.pays === pays);
export const paysAvecTaux = () => [...new Set(TAUX_RELEVES.map((t) => t.pays))];
