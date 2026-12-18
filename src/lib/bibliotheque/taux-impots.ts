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
};

export type TauxReleve = {
  pays: string;
  impot: string;
  objet: string;
  valeur: string;
  article: string;
  source: keyof typeof TEXTES_SOURCES;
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

export const tauxDuPays = (pays: string) => TAUX_RELEVES.filter((t) => t.pays === pays);
export const paysAvecTaux = () => [...new Set(TAUX_RELEVES.map((t) => t.pays))];
