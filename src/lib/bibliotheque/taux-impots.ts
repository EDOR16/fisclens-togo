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
  /** null : document officiel fourni en fichier, sans adresse publique stable. */
  url: string | null;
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
  "ne-cgi-2026": {
    id: "ne-cgi-2026",
    titre: "CGI du Niger 2026, à jour de l'ordonnance n° 2025-44 du 31 décembre 2025 (DGI)",
    url: "https://www.impots.ne/assets/docs/CODE%20GENERAL%20DES%20IMPOTS%20CGI%202026.pdf",
    enVigueur: "2026-01-01",
  },
  "td-cgi-2026": {
    id: "td-cgi-2026",
    titre: "CGI du Tchad 2026, à jour de la loi de finances 2026, et textes reproduits en annexe (DGI)",
    url: null,
    enVigueur: "2026-01-01",
  },
  "td-lf-2027": {
    id: "td-lf-2027",
    titre: "Loi n° 016/AN-SENAT/2026, loi de finances 2027 du Tchad (promulguée par le décret n° 3563/PR/2026 du 7 décembre 2026)",
    url: null,
    enVigueur: "2027-01-01",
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
  /** Dernier jour d'application, quand un texte déjà publié remplace ou supprime la valeur. */
  jusquau?: string;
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

const releve = (pays: string, source: string) => (impot: string, objet: string, valeur: string, article: string, extra: Partial<TauxReleve> = {}): TauxReleve => ({
  pays,
  impot,
  objet,
  valeur,
  article,
  source,
  validePar: null,
  ...extra,
});
const bj = releve("BJ", "bj-cgi-2026");
const ne = releve("NE", "ne-cgi-2026");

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

// Niger : tout est lu dans le CGI 2026. `modifiePar` reprend la mention portée sous
// l'article (l'ordonnance a pu en modifier une autre partie que le taux).
TAUX_RELEVES.push(
  ne("Impôt sur les sociétés", "Taux", "30 % ; 26 % (industries manufacturières, presse agréée, enseignement et soins de santé exclusifs)", "58"),
  ne("Impôt sur les sociétés", "Impôt minimum forfaitaire", "1,75 % du CA ; 0,75 % (industrie) ; 3 % de la marge brute quand elle sert de base ; 8 % de la marge brute (marketeurs et promoteurs d'hydrocarbures)", "62"),
  ne("Impôt sur les sociétés", "Acomptes", "3 acomptes de 20 % de l'impôt de l'exercice précédent", "67"),
  ne("Impôt sur les bénéfices d'affaires des personnes physiques", "Taux", "28 %, avec le même impôt minimum forfaitaire que l'IS", "83"),
  ne("Impôt forfaitaire", "Régime général (CA inférieur à 50 millions)", "3 % du CA (négoce), 30 000 FCFA au moins ; 5 % (autres activités), 40 000 FCFA au moins", "122"),
  ne("Impôt forfaitaire", "Transporteurs", "Montant fixe par véhicule, jusqu'à 840 000 FCFA par an (plus de 35 tonnes)", "124"),
  ne("Impôt forfaitaire", "Restaurateurs et débits de boissons", "150 000 à 2 700 000 FCFA par an selon le CA", "129"),
  ne("Précompte IS/IBA", "Opérations douanières", "3 % avec NIF ; 5 % sans NIF ; 2 % (réexportation ou transit)", "93"),
  ne("Précompte IS/IBA", "Marché intérieur", "Services : 5 % avec NIF, 8 % sans NIF ; biens : 2 % avec NIF, 5 % sans NIF", "93"),
  ne("Retenues à la source", "Prestataires non-résidents", "20 % de la rémunération brute hors TVA", "105"),
  ne("Retenues à la source", "Retenue de conformité fiscale (contribuables inconnus ou non à jour)", "10 % de la valeur en douane majorée ou du prix toutes taxes comprises", "110"),
  ne("Impôt sur les traitements et salaires", "Barème mensuel", "1 % jusqu'à 25 000 ; 2 % ; 6 % ; 13 % ; 25 % ; 30 % ; 32 % ; 34 % ; 35 % au-delà de 1 000 000 FCFA", "150", { modifiePar: "LF 2026" }),
  ne("Impôt sur les traitements et salaires", "Abattement pour charges de famille", "7 % (1 charge) à 30 % (7 charges)", "149"),
  ne("Impôt sur les revenus locatifs", "Taux", "12 % ; 6 % pour les revenus en nature", "166"),
  ne("Impôt sur le revenu des capitaux mobiliers", "Dividendes et plus-values", "Dividendes 10 % ; 7 % (sociétés cotées dans l'UEMOA) ; plus-values sur actions et parts 7 % ; revenus réputés distribués et autres produits 15 %", "190"),
  ne("Impôt sur le revenu des capitaux mobiliers", "Obligations", "6 % ; obligations publiques 3 % (5 à 10 ans) ou 0 % (plus de 10 ans) ; plus-values 5 %", "190"),
  ne("Impôt sur le revenu des capitaux mobiliers", "Créances, dépôts et cautionnements", "20 % ; 10 % pour les comptes ouverts dans une banque ou un établissement assimilé", "191"),
  ne("Impôt sur les plus-values immobilières", "Taux", "5 % ; minimum de 25 000 à 75 000 FCFA (terrain nu) ou de 100 000 à 500 000 FCFA (immeuble bâti) selon la localité", "225 et 229"),
  ne("Impôt sur les plus-values de cession de titres miniers", "Taux", "20 %", "236"),
  ne("Taxe d'apprentissage", "Taux", "3 %", "242"),
  ne("Taxe sur certains frais généraux des entreprises", "Taux", "20 %", "249"),
  ne("Taxe immobilière", "Taux", "1 % de la valeur des immeubles ; base retenue à 75 % de la valeur (50 % pour l'outillage fixe industriel)", "258 et 260"),
  ne("Taxe d'habitation", "Tarif mensuel", "200 à 7 000 FCFA selon la puissance du compteur électrique", "269 et 270"),
  ne("Taxe professionnelle", "Droit fixe", "1 pour mille du CA ; 75 000 FCFA au moins ; plafond de 3 à 30 millions de FCFA selon le CA", "281"),
  ne("Taxe professionnelle", "Droit proportionnel", "10 % de la valeur locative ; 3 % (promoteurs d'écoles privées propriétaires) ; au moins le quart du droit fixe", "282"),
  ne("Taxe professionnelle", "Tickets valeurs des transporteurs", "24 000 à 104 000 FCFA par an et par véhicule", "289"),
  ne("Contribution des licences", "Tarif annuel", "300 000 FCFA (1re classe) ; 170 000 FCFA (2e classe)", "299"),
  ne("Taxe sur les armes à feu", "Tarif", "30 000 FCFA par an et par arme", "304"),
  ne("Vignettes", "Automobile", "5 000 à 80 000 FCFA par an selon la puissance", "311"),
  ne("Vignettes", "Machines à sous", "300 000 FCFA par an et par machine", "317"),
  ne("Taxe sur la valeur ajoutée", "Taux normal", "19 %", "336"),
  ne("Taxe sur la valeur ajoutée", "Taux réduit de 10 %", "Transport terrestre de personnes et de marchandises ; hébergement et restauration", "336"),
  ne("Taxe sur la valeur ajoutée", "Taux réduit de 5 %", "Sucre, huile alimentaire, aliments pour animaux d'élevage, lait manufacturé, farines de céréales", "336"),
  ne("Droits d'accises", "Boissons", "Non alcoolisées et eau minérale importée 15 % ; énergisantes 20 % ; bières, vins et vermouths 45 % ; spiritueux 50 %", "369"),
  ne("Droits d'accises", "Tabacs et cigarettes électroniques", "50 %", "369"),
  ne("Droits d'accises", "Autres produits", "Huiles 15 % ; noix de cola 20 % ; parfumerie 20 % ; café et thé 15 ou 20 % ; véhicules de tourisme 5 % ; sachets plastiques 10 %", "369"),
  ne("Droits d'accises", "Or et métaux précieux exportés", "5 % de la valeur", "379"),
  ne("Taxe intérieure sur les produits pétroliers", "Production", "7,5 % du prix sortie usine (super et gasoil)", "384"),
  ne("Taxe intérieure sur les produits pétroliers", "Importation", "Super 75 F/l ; gasoil 29 F/l ; carburéacteur 30 F/l ; essence aviation 85 F/l ; graisses 480 F/kg ; huiles 450 F/kg ; pétrole, fuels et gaz 0", "384", { question: "L'article 385 prévoit des ajustements automatiques par voie réglementaire : quels tarifs s'appliquent aujourd'hui ?" }),
  ne("Taxe sur les activités financières", "Taux", "18 %", "391"),
  ne("Taxe sur les dépôts et transferts d'argent", "Taux", "0,5 % du montant brut ; 5 % au-delà de 2 000 000 FCFA", "394 sexies", { question: "Au-delà de 2 000 000 FCFA, le taux de 5 % porte-t-il sur tout le montant ou sur la seule part qui dépasse ?" }),
  ne("Taxe sur les paiements en numéraire", "Taux", "1 % du montant hors TVA ; exonération jusqu'à 100 000 FCFA", "394 decies", { modifiePar: "LF 2026" }),
  ne("Taxe unique sur les assurances", "Tarif", "Navigation 8 % ; incendie 20 % ; rente viagère 9 % ; crédits à l'exportation 1,20 % ; autres risques 12 %", "399"),
  ne("Taxe sur l'utilisation des réseaux de télécommunications", "Taux", "3 % du CA hors taxes", "407"),
  ne("Taxe sur les abonnements audiovisuels", "Taux", "10 % de l'abonnement", "414"),
  ne("Taxe sur les loteries et jeux de hasard", "Taux", "15 % des recettes brutes ; 35 % de la marge brute des paris à cote fixe de la Loterie Nationale", "419", { modifiePar: "LF 2026" }),
  ne("Taxe à l'embarquement aérien", "Tarif par passager", "Droit fixe 5 000 FCFA ; surtaxe 500 ou 2 000 FCFA (UEMOA), 2 500 ou 10 000 FCFA (autres destinations) selon la classe", "425 et 426"),
  ne("Taxe de protection de l'environnement", "Taux", "Produits polluants 5 % ; emballages plastiques 40 % ; activités polluantes 50 000 à 1 000 000 FCFA par an", "430"),
  ne("Droits d'enregistrement", "Ventes d'immeubles", "3 % (hors formalité fusionnée) ; 1 % pour les biens situés hors du Niger", "451", { question: "L'article 451 fixe 3 %, l'article 1051 un tarif par tranches pour la formalité fusionnée : dans quels cas les 3 % s'appliquent-ils encore ?" }),
  ne("Droits d'enregistrement", "Formalité fusionnée (immeubles)", "150 000 à 1 500 000 FCFA par tranche de prix ; 1 % au-delà de 200 millions de FCFA", "1051"),
  ne("Droits d'enregistrement", "Fonds de commerce et droit au bail", "Fonds de commerce 10 % ; droit au bail 5 %", "453 et 454"),
  ne("Droits d'enregistrement", "Créances, actions et parts sociales", "Créances et obligations négociables 1 % ; actions et parts 6 000 FCFA", "455, 456 et 459"),
  ne("Droits d'enregistrement", "Baux", "3 % (immeubles et meubles) ; emphytéose et crédit-bail immobilier 1 %", "464 et 465"),
  ne("Droits d'enregistrement", "Partages", "1 % ; soulte sur meubles 7 %", "466"),
  ne("Droits d'enregistrement", "Commande publique et contrats privés", "Commande publique 5 % ; contrats entre personnes privées 2 % ; sous-traitance 50 000 FCFA", "470 et 471", { modifiePar: "LF 2026" }),
  ne("Droits d'enregistrement", "Jugements", "5 % des condamnations", "475"),
  ne("Droits d'enregistrement", "Successions et donations", "0 à 4 % (ligne directe, époux) ; 2 à 6 % (frères et sœurs) ; 4 à 8 % (3e degré) ; 5 à 9 % (4e degré) ; 15 à 19 % (au-delà)", "532"),
  ne("Droits d'enregistrement", "Minimum de perception", "6 000 FCFA", "447"),
  ne("Droits de timbre", "Timbre de dimension", "1 500 FCFA par page ; 200 FCFA pour les actes des articles 549 à 551", "552"),
  ne("Droits de timbre", "Effets de commerce", "1 % ; 2,5 % (effets tirés de l'étranger) ; 0,25 % (effets domiciliés)", "557"),
  ne("Droits de timbre", "Quittances", "200 FCFA par facture", "560"),
  ne("Droits de timbre", "Passeport et carte d'identité", "Passeport 20 000 FCFA (50 000 FCFA à l'étranger) + 5 000 FCFA de dossier ; carte d'identité 500 FCFA", "561 et 562"),
  ne("Droits de timbre", "Carte grise", "5 000 à 27 000 FCFA selon la puissance", "576"),
  ne("Taxes communales et régionales", "Publicité et résidence", "Publicité : tarifs maximums de 200 à 15 000 FCFA selon le support ; résidence 1 000 ou 3 000 FCFA par an et par personne", "887 et 892", { modifiePar: "LF 2026" }),
  ne("Taxes communales et régionales", "Spectacles", "10 ou 15 % des recettes brutes", "901"),
  ne("Taxes communales et régionales", "Hôtels, ordures ménagères, électricité", "Hôtels 200 FCFA par nuit et par personne ; ordures 3 000 FCFA par mois au plus ; électricité 2 FCFA par kWh", "910, 915 et 916"),
  ne("Taxes communales et régionales", "Carrières", "1 000 FCFA/m3 (pierre, gravier) ; 500 FCFA/m3 (latérite, sable, terre) ; sel et natron 100 FCFA par charge de 50 kg", "914"),
  ne("Taxes communales et régionales", "Permis de conduire, zoos privés, chasse", "2 000 FCFA par permis ; 30 000 FCFA par an ; 20 000 000 FCFA par saison de chasse", "919, 920 et 921"),
  ne("Publicité foncière et domaine", "Droits", "Mutation 1 % ; superficie 0,5 % ; immatriculation 2 % (habitat) ou 3 % (zones industrielles et commerciales) ; autres inscriptions 1,5 %", "1049"),
  ne("Publicité foncière et domaine", "Occupation du domaine public", "3 000 FCFA par m² et par an (usage commercial)", "1125"),
);

// --- Tchad ---
// CGI 2026 de la DGI. « 44 LF 2026 » désigne l'article 44 de la loi de finances 2026,
// reproduite à la suite du code. La LF 2027 n'est pas intégrée.
const td = releve("TD", "td-cgi-2026");
// LF 2027 : loi lue sur un document numérisé (sans texte), applicable au 1er janvier 2027. Les
// valeurs de 2026 qu'elle remplace restent affichées, avec leur dernier jour d'application.
const td27 = releve("TD", "td-lf-2027");
const FIN_2026 = { jusquau: "2026-12-31" };
TAUX_RELEVES.push(
  td("IRPP", "Barème annuel des revenus du travail", "0 % jusqu'à 800 000 ; 10,5 % jusqu'à 6 000 000 ; 15 % jusqu'à 7 500 000 ; 20 % jusqu'à 9 000 000 ; 25 % jusqu'à 12 000 000 ; 30 % au-delà", "1", { modifiePar: "LF 2026" }),
  td("IRPP", "Revenus du capital", "15 % du revenu net de chaque catégorie ; 10 % pour les loyers", "1", { modifiePar: "LF 2026" }),
  td("IRPP", "Gains des parieurs", "Retenue de 18 %", "49", { modifiePar: "LF 2025" }),
  td("IRPP", "Plus-values", "Retenue de 15 %", "90", { modifiePar: "LF 2026", question: "L'article 86 taxe à 20 % la cession de droits sociaux par un associé dirigeant ; l'article 90, réécrit par la LF 2026, fixe 15 % pour les plus-values. Lequel s'applique aux droits sociaux ?" }),
  td("IRPP", "Cession de droits sociaux (associé dirigeant, plus de 25 % des bénéfices, plus-value supérieure à 500 000 FCFA)", "20 % de la plus-value", "86"),
  td("IRPP", "Livrets d'épargne au-delà de 5 000 000 FCFA", "10 % des intérêts", "83"),
  td27("IRPP", "Indemnités de départ à la retraite et pour services rendus", "Imposables pour 30 % de leur montant", "4 (art. 44 du CGI)", { remplace: "Imposables en totalité" }),
  td27("IRPP", "Indemnités et primes versées par les clubs sportifs", "Exonérées (sportifs, entraîneurs, encadreurs, personnel médical)", "5 (art. 45 du CGI)"),
  td27("IRPP", "Personnel expatrié des holdings agréées", "Exonération de 50 % sur les salaires, 5 ans, pour 5 personnes au plus par holding", "21 (art. 145 du CGI)"),
  td("Retenues à la source", "Revenus de capitaux mobiliers", "15 % du montant brut", "82 et 118", { modifiePar: "LF 2026" }),
  td("Retenues à la source", "Intérêts et dividendes versés dans la zone CEMAC", "Intérêts 5 % ; dividendes 5 % (société détenant au moins 25 % du capital) ou 10 %", "77", { modifiePar: "LF 2026", ...FIN_2026 }),
  td27("Retenues à la source", "Intérêts et dividendes versés dans la zone CEMAC, à partir de 2027", "Intérêts 5 % ; dividendes 5 % (société détenant au moins 25 % du capital depuis 365 jours)", "22 (art. 77 du CGI)", { remplace: "Dividendes à 5 % sans durée de détention", question: "Le nouvel article 77 ne reprend pas le 3° (10 % dans les autres cas) et porte « le reste sans changement ». Les 10 % sont-ils maintenus ?" }),
  td("Retenues à la source", "Créances, dépôts et cautionnements de non-résidents", "15 %, libératoire", "84", { modifiePar: "LF 2026" }),
  td("Retenues à la source", "Loyers", "10 % (personnes physiques) ; 15 % (personnes morales) ; 15 % pour la location de matériel", "119", { modifiePar: "LF 2026" }),
  td("Retenues à la source", "Précompte sur les achats et importations", "4 % ; 15 % pour les contribuables non immatriculés ; 30 % en cas de récidive", "120", { modifiePar: "LF 2026" }),
  td("Retenues à la source", "Marchés et commandes payés par le Trésor", "4 % ; 15 % pour les non immatriculés ; 30 % en cas de récidive", "121", { modifiePar: "LF 2026" }),
  td("Retenues à la source", "Commissions, courtages et honoraires", "18 %", "124", { modifiePar: "LF 2025" }),
  td("Retenues à la source", "Activités non commerciales de non-résidents", "18 %", "123", { modifiePar: "LF 2024" }),
  td("Retenues à la source", "Sommes versées à des tiers sans installation au Tchad", "18 %", "857", { modifiePar: "LF 2024" }),
  td("Retenues à la source", "Frais d'assistance et redevances versés à des sociétés non résidentes", "25 % au XXIV ; 18 % au XXV", "26", { question: "Les XXIV et XXV de l'article 26 visent les mêmes sommes avec deux taux, 25 % et 18 %. Lequel est en vigueur ?", ...FIN_2026 }),
  td27("Retenues à la source", "Frais d'études, de siège et d'assistance versés à des sociétés non résidentes", "20 %, libératoire (XXV) ; 25 % au XXIV, inchangé ; retenue due à la clôture même si la somme reste impayée", "2 (art. 26 du CGI)", { remplace: "18 % au XXV", question: "La LF 2027 ne touche pas au XXIV de l'article 26, qui fixe 25 % pour les mêmes sommes. Quels paiements relèvent encore de ce taux ?" }),
  td("Retenues à la source", "Services et redevances versés à des bénéficiaires de la CEMAC", "7,5 %", "26"),
  td("Retenues à la source", "Marchés financés de l'extérieur, entreprises non résidentes", "12,5 % du montant net du contrat, libératoire", "858", { modifiePar: "LF 2024" }),
  td("Retenues à la source", "Sous-traitants pétroliers et miniers (précompte spécial)", "7 %", "17 LF 2025"),
  td27("Retenues à la source", "Produits pétroliers : ventes de la raffinerie et importations (précompte sur l'IS)", "1 % du prix sortie usine ou de la valeur CAF", "3"),
  td27("Retenues à la source", "Commissions des opérateurs mobiles à leurs revendeurs (précompte sur l'IS)", "7 % du montant brut", "3"),
  td("Impôt général libératoire (IGL)", "Catégories C à G, par zone", "De 10 000 à 850 000 FCFA par an", "32", { modifiePar: "LF 2025", ...FIN_2026 }),
  td27("Impôt général libératoire (IGL)", "Barème selon le chiffre d'affaires annuel hors taxes", "1,5 % de 2 à moins de 3 millions ; 4 % de 3 à moins de 20 millions ; 5 % de 20 à moins de 50 millions de FCFA ; payé par moitié les 15 avril et 15 juillet", "35 (art. 32 du CGI)", { remplace: "Catégories C à G : 10 000 à 850 000 FCFA selon la zone", question: "Le barème commence à 2 millions de FCFA. Que paie un contribuable en dessous ?" }),
  td("Impôt général libératoire (IGL)", "Catégories A et B", "5 % du chiffre d'affaires", "31"),
  td("Impôt général libératoire (IGL)", "Taxis et minibus urbains", "75 000 à 110 000 FCFA par véhicule", "35", { modifiePar: "LF 2023", ...FIN_2026 }),
  td27("Impôt général libératoire (IGL)", "Taxis et minibus urbains, à partir de 2027", "Groupements : minibus 70 000, taxis 52 500 FCFA ; particuliers : minibus 77 000, taxis 59 500 FCFA", "37 (art. 35 du CGI)", { remplace: "Groupements 100 000 et 75 000 ; particuliers 110 000 et 85 000 FCFA" }),
  td("Impôt général libératoire (IGL)", "Transport de marchandises et de personnes", "Marchandises : 40 000 FCFA + 12 500 par tonne ; personnes : 30 000 FCFA + 5 000 par place", "35", { modifiePar: "LF 2023", ...FIN_2026 }),
  td27("Impôt général libératoire (IGL)", "Transport de marchandises et de personnes, à partir de 2027", "Marchandises : 28 000 FCFA + 8 750 par tonne ; personnes : 21 000 FCFA + 3 500 par place ; décote de 15 % pour les groupements", "37 (art. 35 du CGI)", { remplace: "Marchandises 40 000 + 12 500 par tonne ; personnes 30 000 + 5 000 par place" }),
  td("Impôt général libératoire (IGL)", "Bétail et peaux exportés", "Bovin 2 000 ; chameau et cheval 3 000 ; porcin 1 000 ; ovin et âne 500 FCFA par tête ; peaux brutes 500 FCFA par kg", "34"),
  td("Impôt sur les sociétés", "Taux", "30 %", "143", { modifiePar: "LF 2024" }),
  td("Impôt sur les sociétés", "Industrie et énergie", "25 %", "144", { modifiePar: "LF 2024" }),
  td27("Impôt sur les sociétés", "Entreprises numériques non résidentes (impôt libératoire, ISL)", "3 % du chiffre d'affaires hors taxes réalisé au Tchad, déclaré chaque trimestre", "44", { question: "Le texte fixe le paiement « au plus tard le 1er (du mois qui suit le trimestre ». Est-ce le 1er ou le 15 ?" }),
  td27("Impôt sur les sociétés", "Régime mère-fille : participation minimale", "25 % du capital, détenus pendant les 365 jours précédents ; quote-part de frais de 10 %", "21 (art. 145 du CGI)", { remplace: "50 % du capital" }),
  td27("Impôt sur les sociétés", "Plus-values de cession de titres de participation", "Exonérées après 2 ans de détention", "21 (art. 145 du CGI)", { question: "Le texte place cette exonération parmi les conditions du régime mère-fille. S'applique-t-elle à toute société ou aux seules holdings agréées ?" }),
  td27("Impôt sur les sociétés", "Dons déductibles", "0,5 % du chiffre d'affaires hors taxes ; 1 % pour les clubs sportifs", "2 (art. 26 du CGI)", { remplace: "0,5 % pour tous les dons" }),
  td("Minimum fiscal", "Taux", "2 % du chiffre d'affaires hors taxes du mois", "151", { modifiePar: "LF 2024" }),
  td("Taxe sur la valeur ajoutée", "Taux général", "17,5 %", "238", { modifiePar: "LF 2026" }),
  td("Taxe sur la valeur ajoutée", "Taux réduit", "9 % (sucre, huile, savon, textile, fer à béton, agroalimentaire local hors alcool, hébergement, restauration…)", "238", { modifiePar: "LF 2026" }),
  td27("Taxe sur la valeur ajoutée", "Opérateurs non résidents, services numériques compris", "Assujettis à partir de 50 000 000 FCFA de chiffre d'affaires annuel au Tchad", "13 (art. 229 du CGI)"),
  td27("Taxe sur la valeur ajoutée", "Commissions sur les transferts d'argent", "Soumises à la TVA", "11 (art. 227 du CGI)"),
  td27("Taxe sur la valeur ajoutée", "Nouvelles exonérations", "Protections hygiéniques féminines, équipements sportifs, transformation des produits d'élevage, coton, chaîne du froid et abattoirs, intelligence artificielle, réévaluations de change", "9 (art. 230 du CGI)"),
  td("Taxe sur la valeur ajoutée", "Exportations et transports internationaux", "0 %", "238", { modifiePar: "LF 2026" }),
  td("Taxe sur la valeur ajoutée", "Centimes additionnels (provinces et communes)", "10 % du principal de la TVA et de la taxe spécifique sur les liqueurs", "73 LF 2026"),
  td("Taxe sur la valeur ajoutée", "Taux affiché sur les factures, centimes compris", "19,25 %", "1017", { modifiePar: "LF 2024", question: "19,25 % correspond à 17,5 % majoré de 10 %. Les centimes s'ajoutent-ils aussi au taux réduit de 9 % sur les factures ?" }),
  td("Droits d'accises", "Boissons", "Boissons gazeuses et sucrées 10 % (+ 50 FCFA par bouteille importée) ; bières 25 % (+ 10 %) ; vins 25 % (+ 15 %) ; liqueurs 25 % (+ 20 %)", "44 LF 2026"),
  td("Droits d'accises", "Tabacs", "30 %, plus 50 FCFA par paquet", "44 LF 2026", FIN_2026),
  td27("Droits d'accises", "Tabacs, à partir de 2027", "30 %, plus 100 FCFA par paquet", "25 (art. 36 de la LF 2019)", { remplace: "30 %, plus 50 FCFA par paquet" }),
  td27("Droits d'accises", "Viandes et abats (bovins, caprins, ovins, porcins, volailles)", "30 %", "25 (art. 36 de la LF 2019)"),
  td("Droits d'accises", "Parfums et cosmétiques", "20 % ; taxe spécifique de 30 % en plus pour les produits à l'hydroquinone", "44 LF 2026"),
  td("Droits d'accises", "Jeux de hasard, bijoux, véhicules", "Jeux de hasard 15 % ; bijoux et métaux précieux 20 % ; véhicules de forte cylindrée 25 % (+ 20 %)", "44 LF 2026"),
  td("Droits d'accises", "Motocycles de plus de 250 cm3", "12,5 %", "44 LF 2026", FIN_2026),
  td27("Droits d'accises", "Motocycles neufs importés (montant unique de droits et taxes)", "De 50 à 250 cm3 80 000 ; de plus de 250 à 500 cm3 150 000 ; au-delà 200 000 ; avec side-car 250 000 FCFA", "61", { remplace: "Accise de 12,5 % au-dessus de 250 cm3", question: "L'article 25 renvoie à l'article 58 pour les motocycles, mais ces montants sont à l'article 61. S'agit-il d'une erreur de renvoi ?" }),
  td("Droits d'accises", "Plastiques et emballages", "Ouvrages en plastique 10 % ; polypropylène 15 % ; emballages non récupérables 25 FCFA", "44 LF 2026"),
  td("Droits d'accises", "Téléphonie mobile", "18 % du chiffre d'affaires mensuel", "28 LF 2018", { question: "Ce droit, reproduit en annexe du CGI 2026, est-il toujours perçu ?" }),
  td("Taxe sur les transferts d'argent", "Taux", "0,2 % du montant transféré ou retiré", "41 LF 2024", FIN_2026),
  td27("Taxe sur les transferts d'argent", "Suppression", "Taxe supprimée au 1er janvier 2027", "36", { remplace: "0,2 % du montant transféré ou retiré", question: "La loi abroge l'article 24 de la LF 2022 et n'évoque pas l'article 41 de la LF 2024, qui portait le taux de 0,2 %. La suppression est-elle totale ?" }),
  td("Taxe sur la vente de bétail", "Tarif par tête", "Chameaux et chevaux 8 000 ; bovins 6 500 ; veaux 3 000 ; ânes et porcins 1 500 ; ovins et caprins 750 FCFA", "168", { modifiePar: "LF 2026", ...FIN_2026 }),
  td27("Taxe sur la vente de bétail", "Tarif maximal par tête, à partir de 2027", "Chameaux et chevaux 8 000 ; bovins 6 500 ; veaux 3 000 ; ânes et porcins 1 500 ; ovins et caprins 750 FCFA ; perception réglée par les conseils provinciaux", "33 (art. 168 du CGI)", { remplace: "Mêmes montants, en tarif fixe" }),
  td("Taxes sur les salaires", "Taxe d'apprentissage et de formation professionnelle", "12 pour mille des rémunérations", "178"),
  td("Taxes sur les salaires", "Taxe forfaitaire à la charge des employeurs", "7,5 % du montant brut imposable", "190"),
  td("Taxes sur les salaires", "Prélèvement pour la sécurité alimentaire (PSA)", "400 FCFA par mois et par employé", "839", { modifiePar: "LF 2024" }),
  td("Taxe sur les terrains", "Tarif par m²", "Terrains d'agrément 20 à 30 FCFA ; insuffisamment mis en valeur 40 à 50 FCFA ; à bâtir 20 à 40 FCFA", "198", { modifiePar: "LF 2017" }),
  td("Taxe sur les véhicules des sociétés", "Véhicules de tourisme", "80 000 (jusqu'à 7 CV) ; 120 000 (jusqu'à 11 CV) ; 160 000 FCFA (au-delà) ; moitié après 5 ans, exonération après 10 ans", "199"),
  td("Taxe de protection de l'environnement", "Tarifs", "Plastique 100 FCFA par kg ; cigarettes 250 et cigares 500 FCFA par kg ; alcools 10 (local) ou 50 FCFA (importé) par bouteille ; minéraux 250 FCFA par m³", "202", { modifiePar: "LF 2020" }),
  td("Taxe de protection de l'environnement", "Compagnies aériennes", "1 % du chiffre d'affaires réalisé au Tchad", "202"),
  td("Taxes diverses", "Bons de caisse", "20 % des intérêts (bons nominatifs ou à ordre) ; 30 % (bons au porteur)", "221"),
  td("Taxes diverses", "Redevance sur les appels internationaux entrants", "20 FCFA au plus par appel", "217", { modifiePar: "LF 2020" }),
  td("Taxes diverses", "Carburants (redevance au profit du Trésor)", "Super 47 ; gas-oil 22 ; jet A1 20 ; pétrole 5 FCFA par litre, au plus", "29 LF 2018", { question: "Ces plafonds de 2018 sont-ils encore appliqués ?" }),
  td("Taxes diverses", "Billets d'avion (modernisation des aéroports)", "10 000 FCFA (classe économique) ; 15 000 FCFA (affaires ou intermédiaire)", "30 LF 2017", { question: "Ce tarif de 2017 est-il encore appliqué ?" }),
  td("Taxes diverses", "Régulation des marchés publics (ARMP)", "De 0,5 % à 0,1 % du montant hors taxes, par tranche", "25 LF 2021"),
  td("Taxes diverses", "Hébergement touristique", "2 500 FCFA par nuitée et par client (3 étoiles et plus) ; 1 500 FCFA (catégories inférieures) ; auberges 500 FCFA par chambre et par jour", "41 LF 2020"),
  td("Droits d'enregistrement", "Droits fixes", "3 000, 6 000, 10 000 ou 20 000 FCFA selon l'acte", "414, 415, 416 et 417"),
  td("Droits d'enregistrement", "Ventes d'immeubles", "3 %", "473", { modifiePar: "LF 2023", question: "Les articles 441 et 465 citent encore un droit de mutation immobilière de 10 % pour les licitations et retours de partage. Ce taux est-il maintenu depuis la LF 2023 ?" }),
  td("Droits d'enregistrement", "Échanges d'immeubles", "3 % de la part la plus élevée", "431", { modifiePar: "LF 2023" }),
  td("Droits d'enregistrement", "Fonds de commerce", "10 % ; 3 % pour les marchandises neuves", "432"),
  td("Droits d'enregistrement", "Cessions d'actions, parts et obligations", "3 %", "420"),
  td("Droits d'enregistrement", "Ventes de meubles", "6 %", "475"),
  td("Droits d'enregistrement", "Baux à durée limitée", "3 % ; 5 % pour les baux commerciaux", "422"),
  td("Droits d'enregistrement", "Taxe additionnelle sur les baux d'immeubles", "10 % ; 5 % pour les baux non enregistrés", "423"),
  td("Droits d'enregistrement", "Baux à durée illimitée et cession de droit au bail", "Meubles 6 % ; immeubles 10 % ; droit au bail 10 %", "424 et 425"),
  td("Droits d'enregistrement", "Marchés publics et privés", "3 %", "442 et 443"),
  td("Droits d'enregistrement", "Constitution et fusion de sociétés", "1,5 % ; 3 % pour l'incorporation de bénéfices ou de réserves", "468, 470 et 472", { question: "L'article 446 soumet aussi les constitutions de sociétés à des droits dégressifs. Quel tarif l'administration applique-t-elle ?" }),
  td("Droits d'enregistrement", "Crédits bancaires garantis", "1 % du montant du crédit (hypothèque ou nantissement) ; quittances et mainlevées 2,5 %", "445", { modifiePar: "LF 2025" }),
  td("Droits d'enregistrement", "Nantissement de marchés", "Droits dégressifs, à partir de 1 % jusqu'à 5 000 000 FCFA", "446"),
  td("Droits d'enregistrement", "Successions et donations", "1 % (décès) ; 2 % (donations entre vifs)", "452", { modifiePar: "LF 2025" }),
  td("Droits d'enregistrement", "Partages et soultes", "Partage 1 % ; soulte sur meubles 6 %, sur immeubles 10 %", "464 et 465"),
  td("Droits d'enregistrement", "Jugements et contrats de mariage", "3 %", "430 et 434"),
  td("Droits d'enregistrement", "Obligations hypothécaires et rentes", "Obligations hypothécaires 5 % ; rentes 3 %", "462 et 467"),
  td("Taxe sur les conventions d'assurances", "Taux par risque", "Crédit et vie 1 % ; navigation 7 % ; automobile et divers 15 % ; incendie 25 %", "479"),
  td("Droits de timbre", "Timbre de dimension", "900, 1 000 ou 2 000 FCFA selon le format", "554"),
  td("Droits de timbre", "Effets de commerce", "300 FCFA par 100 000 FCFA, 3 000 FCFA au plus", "671"),
  td("Droits de timbre", "Passeport et carte d'identité (délivrance + timbre)", "Passeport adulte 77 500 + 7 500 FCFA ; carte d'identité 9 000 + 1 000 FCFA", "568", { modifiePar: "LF 2018", question: "L'article 569 donne d'autres montants (carte d'identité 3 000 + 1 000 FCFA, carte de séjour CEMAC 200 000 FCFA). Est-il remplacé par l'article 568 ?" }),
  td("Droits de timbre", "Certificat d'immatriculation des véhicules", "Motos 1 000 ; voitures et cars 5 000 ; engins et remorques 20 000 FCFA", "573", { modifiePar: "LF 2018" }),
  td("Droits de timbre", "Permis de chasse", "De 5 000 à 50 000 FCFA selon la catégorie", "581"),
  td("Taxe sur les plus-values immobilières", "Terrains acquis depuis moins de 10 ans ou bâtis depuis moins de 7 ans", "25 %", "673", { modifiePar: "LF 2017", question: "L'article 1 range les plus-values immobilières dans les revenus du capital, taxés à 15 %. La taxe de 25 % s'ajoute-t-elle ou s'y substitue-t-elle ?" }),
  td("Taxe de bornage", "Tarif", "Terrain urbain 50 000 FCFA, plus 50 FCFA par m² à partir de 500 m² ; terrain rural 100 000 FCFA par hectare", "678", { modifiePar: "LF 2021" }),
  td("Domaine de l'État", "Location de concessions rurales", "3 FCFA par m² et par an", "60 LF 2026"),
  td("Taxes sur les véhicules, bateaux et aéronefs", "Taxe préalable à l'immatriculation des véhicules", "Motos 1 000 ; voitures 4 000 ou 8 000 ; taxis et cars de 8 000 à 48 000 ; utilitaires de 4 000 à 24 000 FCFA", "679"),
  td("Taxes sur les véhicules, bateaux et aéronefs", "Embarcations : taxe préalable", "De 4 000 à 30 000 FCFA", "697", { question: "Le montant prévu pour les embarcations de plus de 40 tonneaux manque dans l'édition 2026. Quel est-il ?" }),
  td("Taxes sur les véhicules, bateaux et aéronefs", "Embarcations : taxe annuelle et navigabilité", "Taxe annuelle de 1 000 à 15 000 FCFA ; navigabilité de 1 000 à 5 000 FCFA", "703 et 707"),
  td("Taxes sur les véhicules, bateaux et aéronefs", "Aéronefs", "2 500 ou 5 000 FCFA", "711"),
  td("Contribution foncière", "Propriétés bâties", "10 % à N'Djamena ; 8 % dans les autres communes", "771"),
  td("Contribution foncière", "Propriétés non bâties", "21 % à N'Djamena ; 20 % dans les autres communes", "787"),
  td("Patente", "Droit déterminé", "0,35 % du chiffre d'affaires hors taxes de l'année N-2 ; 0,5 % de la marge brute pour les clients d'industries à prix homologués", "790", { modifiePar: "LF 2021" }),
  td("Patente", "Transporteurs", "Marchandises : 37 500 FCFA par véhicule + 2 500 par tonne ; personnes : 27 500 FCFA + 1 500 par place", "790", { modifiePar: "LF 2021" }),
  td("Licence (boissons)", "Tarif annuel par classe", "De 3 000 à 150 000 FCFA hors des communes ; de 3 300 à 165 000 FCFA dans les communes", "805"),
  td("Taxes des communes", "Taxe d'habitation", "Assiette et taux fixés par chaque commune", "772", { modifiePar: "LF 2026" }),
  td("Taxes des communes", "Spectacles", "15 % ou 30 % du billet au plus ; bars-dancing de 50 000 à 240 000 FCFA ; cercles et maisons de jeux 10 %", "808"),
  td("Taxes des communes", "Électricité", "2 % de la consommation", "825"),
  td("Taxes des communes", "Pylônes", "De 50 000 à 2 500 000 FCFA par pylône et par an selon la commune et l'usage", "826", { modifiePar: "LF 2020" }),
  td("Taxes des communes", "Valeur locative des locaux professionnels", "10 % au plus de la valeur locative", "833"),
  td("Taxes des communes", "Services publics des communes", "10 000 FCFA par logement ; 15 000 (particuliers) ou 100 000 FCFA (sociétés) par établissement, au plus par an", "836", { modifiePar: "LF 2017" }),
  td("Taxe antirétroviraux (ARV)", "Tabac, boissons gazeuses, vins et alcools", "2 %", "827", { modifiePar: "LF 2017" }),
  td27("Prélèvement jeunesse et sports", "Tabac et alcool", "10 FCFA par paquet de tabac et par bouteille d'alcool, versés au budget général", "47 (art. 28 de la LF 2015)", { remplace: "10 FCFA au profit du FONAJ" }),
  td("Commerce extérieur", "Droit de sortie sur des produits non transformés", "5 % (arachides, sésame, gommes, cuirs de bovins) ; 20 % (peaux d'ovins et de caprins)", "63 LF 2026"),
  td("Commerce extérieur", "Produits du cru de la CEMAC à l'importation", "5 % pendant trois ans", "65 LF 2026"),
  td("Commerce extérieur", "Redevance statistique sur les minerais exportés", "2 %", "67 LF 2026"),
  td27("Commerce extérieur", "Droit de sortie sur le bétail", "10 % de la valeur imposable ; exportation du bétail sur pied interdite à partir du 1er janvier 2028", "65", { remplace: "8 %" }),
  td27("Commerce extérieur", "Céréales", "Droit de sortie de 5 % ; semoules, céréales et farines autres que de froment exonérées à l'importation", "62"),
  td27("Commerce extérieur", "Abattements de 75 % sur la valeur à l'importation", "Équipements des start-ups d'intelligence artificielle (3 ans) ; véhicules neufs de transport achetés aux concessionnaires (3 ans) ; équipements sportifs ; équipements d'abattoirs et de boucheries", "57, 60, 63 et 66"),
  td("Commerce extérieur", "Taxe de l'Union africaine", "0,2 % des importations hors zone Afrique", "32 LF 2017"),
  td("Ressources naturelles", "Natron et sel transportés", "Camion 2 500 (1 à 10 tonnes) ou 12 500 (11 à 50 tonnes) ; âne 12 500 ; bœuf 750 ; chameau 1 000 FCFA par tonne", "35 LF 2017", { modifiePar: "LF 2019", question: "Le tarif de 12 500 FCFA par tonne à dos d'âne paraît anormal face au bœuf (750) et au chameau (1 000). Est-ce une erreur d'impression ?" }),
  td("Ressources naturelles", "Bois de chauffe", "De 1 000 FCFA (dos d'âne) à 200 000 FCFA (gros porteur semi-remorque) par chargement", "41 LF 2017"),
  td("Ressources naturelles", "Pêche", "Permis 50 000 (nationaux) ou 200 000 FCFA (étrangers) ; circulation du poisson de 25 à 250 FCFA par kg", "41 LF 2017"),
  td("Pétrole", "Impôt sur les sociétés des contrats pétroliers", "De 40 % à 75 % selon le contrat", "74.1"),
  td("Pétrole", "Redevance sur la production", "Hydrocarbures liquides 16,5 % au moins ; gazeux 5 % à 10 %", "70.1"),
  td27("Avantages sectoriels", "Compagnies aériennes de droit tchadien", "Exonération d'impôt sur les sociétés et d'impôt minimum pendant 3 ans", "48"),
  td27("Sanctions et procédures", "Déclaration annuelle des salaires (DADS)", "Retard : 1 500 000 FCFA, puis 750 000 par mois ; défaut après mise en demeure : 5 % des rémunérations, 5 000 000 FCFA au moins", "7 (art. 1060 du CGI)"),
  td27("Sanctions et procédures", "Commissionnaires en douane", "Renseignements non produits 5 000 000 ; inexactitude ou omission 2 000 000 ; usage frauduleux d'un NIF 5 000 000 FCFA par opération", "42 (art. 1037 du CGI)", { remplace: "1 000 000 et 500 000 FCFA" }),
  td27("Sanctions et procédures", "Sursis de paiement en cas de réclamation", "Versement de 25 % des impositions contestées", "29 et 30 (art. L102 et L150)", { remplace: "15 %" }),
);

export const tauxDuPays = (pays: string) => TAUX_RELEVES.filter((t) => t.pays === pays);
export const paysAvecTaux = () => [...new Set(TAUX_RELEVES.map((t) => t.pays))];
