/**
 * Catalogue des textes de la bibliothèque fiscale et douanière.
 *
 * Seuls figurent ici les textes réellement lus pour préparer les packs pays
 * (voir docs/architecture-packs-pays.md) : aucune référence, date ou adresse
 * n'est inventée. Un texte non encore collecté a le statut « A_COLLECTER » et
 * pas d'adresse. Une source secondaire (cabinet, CLEISS, site privé) est
 * signalée par `officielle: false`.
 */

export type NatureTexte =
  | "CGI"
  | "LOI_DE_FINANCES"
  | "SECURITE_SOCIALE"
  | "DOUANE"
  | "COMMUNAUTAIRE";

export const LIBELLES_NATURE: Record<NatureTexte, string> = {
  CGI: "Code général des impôts",
  LOI_DE_FINANCES: "Lois de finances",
  SECURITE_SOCIALE: "Sécurité sociale",
  DOUANE: "Douane",
  COMMUNAUTAIRE: "Textes communautaires",
};

export type StatutTexte =
  /** Texte lu ; ses taux sont repris dans FiscLens. */
  | "INTEGRE"
  /** Texte lu en partie, ou version ancienne : à compléter. */
  | "PARTIEL"
  /** Référence et adresse vérifiées, texte pas encore lu. */
  | "IDENTIFIE"
  /** Texte identifié, pas encore collecté. */
  | "A_COLLECTER";

export type TexteBibliotheque = {
  /** Code ISO du pays, ou UEMOA / CEMAC pour un texte communautaire. */
  portee: string;
  nature: NatureTexte;
  titre: string;
  /** Version ou date de mise à jour, telle que publiée. */
  version: string | null;
  /** Adresse officielle de consultation, si elle a été vérifiée. */
  url: string | null;
  langue: "fr" | "pt" | "es";
  officielle: boolean;
  statut: StatutTexte;
  note?: string;
};

export const TEXTES: ReadonlyArray<TexteBibliotheque> = [
  // ─── Togo ───
  { portee: "TG", nature: "CGI", titre: "Code général des impôts et livre des procédures fiscales du Togo", version: "édition 2025 (OTR)", url: null, langue: "fr", officielle: true, statut: "INTEGRE" },

  // ─── Bénin ───
  { portee: "BJ", nature: "CGI", titre: "Code général des impôts (loi n° 2021-15)", version: "à jour de la loi n° 2025-22 (LF 2026)", url: null, langue: "fr", officielle: true, statut: "INTEGRE" },
  { portee: "BJ", nature: "SECURITE_SOCIALE", titre: "CNSS : procédure de recouvrement des cotisations", version: "non datée", url: null, langue: "fr", officielle: true, statut: "INTEGRE" },

  // ─── Côte d'Ivoire ───
  { portee: "CI", nature: "CGI", titre: "Code général des impôts consolidé", version: "édition à jour au 03/01/2026", url: null, langue: "fr", officielle: true, statut: "INTEGRE" },
  { portee: "CI", nature: "LOI_DE_FINANCES", titre: "Annexe fiscale 2026 (loi n° 2025-987 du 19/12/2025)", version: "2026", url: "https://www.dgbf.ci/wp-content/uploads/2025/12/Annexe-1-Annexe-Fiscale-2026.pdf", langue: "fr", officielle: true, statut: "INTEGRE" },
  { portee: "CI", nature: "SECURITE_SOCIALE", titre: "CNPS : recouvrement", version: "avril 2021", url: null, langue: "fr", officielle: true, statut: "INTEGRE" },

  // ─── Sénégal ───
  { portee: "SN", nature: "CGI", titre: "Code général des impôts (loi n° 2012-31)", version: "à jour de janvier 2025", url: "https://www.dgid.sn/storage/docs/CGI-2025.pdf", langue: "fr", officielle: true, statut: "INTEGRE" },
  { portee: "SN", nature: "LOI_DE_FINANCES", titre: "Loi n° 2025-17 modifiant le Code général des impôts", version: "JO n° 7853 du 02/10/2025", url: "https://www.archives.sn/docs/journal-officiel/JO-7853-du-02-octobre-2025", langue: "fr", officielle: true, statut: "INTEGRE" },
  { portee: "SN", nature: "LOI_DE_FINANCES", titre: "Loi n° 2025-19 portant loi de finances 2026", version: "JO n° 7873 du 08/01/2026", url: "https://www.vie-publique.sn/documents/13860/JO-7873-du-08-janvier-2026-numero-special", langue: "fr", officielle: true, statut: "INTEGRE" },
  { portee: "SN", nature: "LOI_DE_FINANCES", titre: "Loi de finances rectificative 2026", version: "décret n° 2026-2416 du 19/11/2026", url: "https://www.archives.sn/docs/decrets/decret-2026-2416-mise-en-vigueur-loi-finances-rectificative-lfr-2026", langue: "fr", officielle: true, statut: "INTEGRE", note: "Un nouveau CGI a été adopté en Conseil des ministres le 10/12/2026, pas encore voté." },
  { portee: "SN", nature: "SECURITE_SOCIALE", titre: "IPRES et CSS : tableau du CLEISS", version: "01/01/2026", url: null, langue: "fr", officielle: false, statut: "INTEGRE" },

  // ─── Burkina Faso ───
  { portee: "BF", nature: "CGI", titre: "Code général des impôts (loi n° 058-2017/AN)", version: "édition 2026, à jour de la LF 2026", url: "https://dgi.bf/wp-content/uploads/2026/10/CGI-2026-v2.pdf", langue: "fr", officielle: true, statut: "INTEGRE" },
  { portee: "BF", nature: "LOI_DE_FINANCES", titre: "Loi n° 021-2025/ALT portant loi de finances 2026", version: "JO spécial n° 1 du 02/01/2026", url: "https://dgi.bf/journal-officiel-n01-special-loi-de-finances-2026/", langue: "fr", officielle: true, statut: "INTEGRE", note: "La loi de finances rectificative 2026, votée le 23/09/2026, n'est pas publiée en ligne : elle n'est pas intégrée." },
  { portee: "BF", nature: "LOI_DE_FINANCES", titre: "Loi n° 042-2024/ALT portant loi de finances 2025", version: "23/12/2024", url: "https://dgi.bf/wp-content/uploads/2026/01/LOI-DE-FINANCES-2025.pdf", langue: "fr", officielle: true, statut: "INTEGRE" },
  { portee: "BF", nature: "DOUANE", titre: "Code des douanes du Burkina Faso (loi n° 003-2025/ALT)", version: "24/03/2025, promulguée le 07/04/2025", url: "https://www.assembleenationale.bf/storage/Loi/fnyLrzREfP6c8tk0Ef3cz1yaR1cwT05CmcT56Mw2.pdf", langue: "fr", officielle: true, statut: "INTEGRE" },
  { portee: "BF", nature: "DOUANE", titre: "Examen des politiques commerciales du Burkina Faso (OMC)", version: "octobre 2017", url: "https://www.wto.org/french/tratop_f/tpr_f/s362-02_f.pdf", langue: "fr", officielle: true, statut: "INTEGRE", note: "Ancien : sert aux contributions annexes, à confirmer." },
  { portee: "BF", nature: "SECURITE_SOCIALE", titre: "CNSS : cotisations sociales", version: "décret n° 2023-0129", url: "https://cnssbf.org/cotisations-sociales/", langue: "fr", officielle: true, statut: "INTEGRE" },

  // ─── Mali ───
  { portee: "ML", nature: "CGI", titre: "Code général des impôts et Livre de procédures fiscales (lois n° 06-067 et 06-068)", version: "à jour du 02/08/2017", url: "https://www.dgi.gouv.ml/CGI/", langue: "fr", officielle: true, statut: "PARTIEL", note: "La DGI ne publie pas de version plus récente. Les modifications de 2018 à 2026 sont relevées dans les Journaux officiels, dont quelques numéros étaient indisponibles en ligne ; la loi de finances 2018 (fin 2017) n'a pas été lue." },
  { portee: "ML", nature: "CGI", titre: "Lois et ordonnances modifiant le CGI : n° 2018-009, n° 2023-048 et 2023-049, n° 2025-006 et n° 2025-015", version: "JO 2018-07, 2023-24, 2025-03 et 2025-09", url: "https://sgg-mali.ml/JO/2025/mali-jo-2025-09.pdf", langue: "fr", officielle: true, statut: "INTEGRE" },
  { portee: "ML", nature: "CGI", titre: "Décret n° 2025-0732/PT-RM : taux de l'impôt spécial sur certains produits", version: "JO n° 31 bis du 21/11/2025", url: "https://sgg-mali.ml/JO/2025/mali-jo-2025-31-bis.pdf", langue: "fr", officielle: true, statut: "INTEGRE" },
  { portee: "ML", nature: "CGI", titre: "Ordonnance n° 2026-022/PT-RM : ressources fiscales des collectivités territoriales", version: "JO n° 21 du 11/09/2026", url: "https://sgg-mali.ml/JO/2026/mali-jo-2026-21.pdf", langue: "fr", officielle: true, statut: "INTEGRE" },
  { portee: "ML", nature: "DOUANE", titre: "Lettre circulaire n° 0021/MEF-DGD-DRFRI : application du TEC 2022", version: "05/12/2022", url: "https://douanes.gouv.ml/system/files/douanes.gouv.ml/sites/default/files/private/LETTRE%20CIRCULAIRE%20N%C2%B00021%20MEF-DGD-DRFRI%20DU%2005-12-2022%20%281%29.pdf", langue: "fr", officielle: true, statut: "INTEGRE" },
  { portee: "ML", nature: "DOUANE", titre: "Ordonnance n° 2020-012/P-RM : exonération des équipements d'énergies renouvelables", version: "JO n° 8 du 27/03/2020", url: "https://sgg-mali.ml/JO/2020/mali-jo-2020-08.pdf", langue: "fr", officielle: true, statut: "INTEGRE" },
  { portee: "ML", nature: "DOUANE", titre: "Examen des politiques commerciales du Mali (OMC)", version: "octobre 2017", url: "https://www.wto.org/french/tratop_f/tpr_f/s362-05_f.pdf", langue: "fr", officielle: true, statut: "PARTIEL", note: "Source ancienne : seule la contribution à la vérification des importations en est reprise, hors total." },
  { portee: "ML", nature: "SECURITE_SOCIALE", titre: "INPS et AMO : tableau du CLEISS", version: "01/01/2025", url: null, langue: "fr", officielle: false, statut: "INTEGRE" },

  // ─── Niger ───
  { portee: "NE", nature: "CGI", titre: "Code général des impôts 2026", version: "à jour de l'ordonnance n° 2025-44 (LF 2026)", url: "https://www.impots.ne/#/cgis", langue: "fr", officielle: true, statut: "INTEGRE" },
  { portee: "NE", nature: "CGI", titre: "Ordonnance n° 2026-45 : première rectification de la loi de finances 2026", version: "21/08/2026", url: "https://finances.gouv.ne/index.php/lois-de-finances/category/165-loi-de-finances-2026", langue: "fr", officielle: true, statut: "INTEGRE", note: "Deux tableaux de droits miniers (art. 863 et 864) ne sont pas recopiés." },
  { portee: "NE", nature: "DOUANE", titre: "Code des douanes du Niger (loi n° 2018-19)", version: "27/04/2018", url: "https://bwcimplementation.org/sites/default/files/resource/Niger_CustomsCode.pdf", langue: "fr", officielle: true, statut: "INTEGRE", note: "Document de la Direction générale des douanes, reproduit par un site international ; celui de la douane ne répond pas." },
  { portee: "NE", nature: "DOUANE", titre: "Budget citoyen 2025 : mesures douanières", version: "2025", url: "https://www.cabri-sbo.org/uploads/bia/Niger_2025_Approval_External_CitizensBudget_Institution_ECOWASCEN-SAD_French_00e5bc.pdf", langue: "fr", officielle: true, statut: "INTEGRE" },
  { portee: "NE", nature: "DOUANE", titre: "Loi de finances 2023 : exonérations à l'importation (art. 46 à 49)", version: "06/12/2022", url: "https://finances.gouv.ne/index.php/lois-de-finances/category/152-loi-de-finances-2023", langue: "fr", officielle: true, statut: "INTEGRE" },
  { portee: "NE", nature: "DOUANE", titre: "Ordonnance n° 2025-36 : quotas d'achat local à l'importation", version: "22/10/2025", url: "https://faolex.fao.org/docs/pdf/ner248631.pdf", langue: "fr", officielle: true, statut: "PARTIEL", note: "La liste des produits et les quotas sont fixés par un arrêté non trouvé." },
  { portee: "NE", nature: "DOUANE", titre: "Prélèvement du FSSP sur les importations (ordonnance n° 2025-35), présenté par GTAI", version: "15/12/2025", url: "https://www.gtai.de/de/trade/niger/zoll/niger-erhebt-neue-abgabe-auf-importe-und-exporte-1951690", langue: "fr", officielle: false, statut: "PARTIEL", note: "Le texte de l'ordonnance n'a pas été trouvé ; page en allemand." },
  { portee: "NE", nature: "DOUANE", titre: "Examen des politiques commerciales du Niger (OMC)", version: "octobre 2017", url: "https://www.wto.org/french/tratop_f/tpr_f/s362-06_f.pdf", langue: "fr", officielle: true, statut: "PARTIEL", note: "Source ancienne : sert surtout à identifier les prélèvements." },
  { portee: "NE", nature: "SECURITE_SOCIALE", titre: "CNSS : tableau du CLEISS", version: "01/01/2024", url: null, langue: "fr", officielle: false, statut: "INTEGRE" },

  // ─── Guinée-Bissau ───
  { portee: "GW", nature: "CGI", titre: "Código da Contribuição Industrial", version: "à jour de la Lei nº 1/2022", url: "https://kontaktu.mef.gw/legislation", langue: "pt", officielle: true, statut: "INTEGRE" },
  { portee: "GW", nature: "CGI", titre: "Código do Imposto Profissional", version: "barème de la Lei nº 1/2021", url: "https://kontaktu.mef.gw/legislation", langue: "pt", officielle: true, statut: "INTEGRE" },
  { portee: "GW", nature: "CGI", titre: "Código do IVA (Lei nº 4/2022)", version: "appliqué depuis le 01/01/2025", url: "https://kontaktu.mef.gw/legislation", langue: "pt", officielle: true, statut: "INTEGRE" },

  // ─── Cameroun ───
  { portee: "CM", nature: "CGI", titre: "Code général des impôts 2026", version: "à jour de la loi n° 2025/012 (LF 2026)", url: "https://www.impots.cm/fr/publications/49", langue: "fr", officielle: true, statut: "INTEGRE" },
  { portee: "CM", nature: "SECURITE_SOCIALE", titre: "CNPS : tableau du CLEISS", version: "01/01/2024", url: null, langue: "fr", officielle: false, statut: "INTEGRE" },

  // ─── Gabon ───
  { portee: "GA", nature: "CGI", titre: "Code général des impôts 2025", version: "2025 (pas d'édition 2026)", url: "https://dgi.ga/document/code-general-des-impots-2025/", langue: "fr", officielle: true, statut: "INTEGRE" },
  { portee: "GA", nature: "LOI_DE_FINANCES", titre: "Loi n° 041/2025 portant loi de finances 2026", version: "JO n° 96 quater du 30/12/2025", url: "https://gouvernement.ga/wp-content/uploads/2026/02/Journal-Officiel_n%C2%B096-Quater-du-30-decembre-2025_LOI-FIN-2026-1.pdf", langue: "fr", officielle: true, statut: "INTEGRE" },
  { portee: "GA", nature: "LOI_DE_FINANCES", titre: "Loi n° 002/2026 portant loi de finances rectificative 2026", version: "JO n° 123 bis du 17/07/2026", url: "https://budget.gouv.ga/wp-content/uploads/budget-source/85c30d2292bd57008059.pdf", langue: "fr", officielle: true, statut: "INTEGRE" },
  { portee: "GA", nature: "SECURITE_SOCIALE", titre: "Cotisations : tableau du CLEISS", version: "01/01/2026", url: null, langue: "fr", officielle: false, statut: "INTEGRE" },

  // ─── Congo ───
  { portee: "CG", nature: "LOI_DE_FINANCES", titre: "Loi n° 42-2025 portant loi de finances 2026", version: "JO spécial n° 3-2026", url: null, langue: "fr", officielle: true, statut: "INTEGRE", note: "Transpose la directive CEMAC n° 0119/25 (ITS à la place de l'IRPP)." },
  { portee: "CG", nature: "CGI", titre: "Code général des impôts, tome 1", version: "2021", url: null, langue: "fr", officielle: true, statut: "PARTIEL" },
  { portee: "CG", nature: "SECURITE_SOCIALE", titre: "Cotisations : tableau du CLEISS", version: "01/01/2023", url: null, langue: "fr", officielle: false, statut: "INTEGRE" },

  // ─── Tchad ───
  { portee: "TD", nature: "CGI", titre: "Code général des impôts, édition 2026", version: "LF 2026 intégrée (loi n° 008/AN/SENAT/2025)", url: null, langue: "fr", officielle: true, statut: "INTEGRE" },
  { portee: "TD", nature: "LOI_DE_FINANCES", titre: "Loi n° 016/AN-SENAT/2026 portant LF 2027", version: "applicable au 01/01/2027", url: null, langue: "fr", officielle: true, statut: "PARTIEL" },
  { portee: "TD", nature: "SECURITE_SOCIALE", titre: "CNPS : taux et plafond", version: "décrets de 2007 et 2009", url: null, langue: "fr", officielle: false, statut: "INTEGRE" },

  // ─── Centrafrique ───
  { portee: "CF", nature: "CGI", titre: "Code général des impôts 2017, mis à jour en 2023", version: "2023", url: null, langue: "fr", officielle: true, statut: "INTEGRE" },
  { portee: "CF", nature: "LOI_DE_FINANCES", titre: "LF 2024, LF 2025, LFR 2025 et LF 2026", version: "partie fiscale", url: null, langue: "fr", officielle: true, statut: "PARTIEL" },
  { portee: "CF", nature: "SECURITE_SOCIALE", titre: "CNSS : les cotisations sociales", version: "page officielle, sans plafond", url: "https://cnssrca.org/les-cotisations-sociales/", langue: "fr", officielle: true, statut: "INTEGRE" },

  // ─── Guinée équatoriale ───
  { portee: "GQ", nature: "CGI", titre: "Ley n° 1/2024, de 19 de noviembre, General Tributaria", version: "2024", url: null, langue: "es", officielle: true, statut: "INTEGRE" },
  { portee: "GQ", nature: "SECURITE_SOCIALE", titre: "INSESO et Fondo de Protección al Trabajador", version: "PwC Worldwide Tax Summaries", url: null, langue: "es", officielle: false, statut: "INTEGRE" },

  // ─── Guinée ───
  { portee: "GN", nature: "CGI", titre: "Code général des impôts (Loi L/2021/032/AN)", version: "applicable au 01/01/2022", url: "https://dgi.gov.gn/code-general-des-impots/", langue: "fr", officielle: true, statut: "PARTIEL", note: "Taux de tous les impôts relevés, à valider. Le PDF du ministère du Budget porte la mention « projet, version finale » ; il a été comparé au texte promulgué en ligne. Les lois de finances postérieures ne sont pas encore lues." },
  { portee: "GN", nature: "LOI_DE_FINANCES", titre: "Loi de finances initiale 2025", version: "2025", url: "https://dgi.gov.gn/wp-content/uploads/2025/01/LOI-DE-FINANCES-INITIALE-2025_compressed.pdf", langue: "fr", officielle: true, statut: "IDENTIFIE", note: "Document scanné, pas encore lu." },

  // ─── République démocratique du Congo ───
  { portee: "CD", nature: "CGI", titre: "Code des impôts, édition 2023", version: "2023", url: "https://dgi.gouv.cd/wp-content/uploads/2025/10/CODE-DES-IMPOTS-2023.pdf", langue: "fr", officielle: true, statut: "INTEGRE", note: "Taux relevés dans les taux par impôt. Les impôts sur les revenus ont été remplacés au 1er janvier 2026, sauf l'impôt sur les revenus locatifs." },
  { portee: "CD", nature: "LOI_DE_FINANCES", titre: "Loi n° 23/053 du 30/11/2023 : impôt sur les sociétés et impôt sur le revenu des personnes physiques", version: "en vigueur au 01/01/2026", url: "https://dgi.gouv.cd/wp-content/uploads/2025/09/loi-is-et-Irpp.pdf", langue: "fr", officielle: true, statut: "INTEGRE", note: "Texte scanné, lu page par page ; taux relevés." },
  { portee: "CD", nature: "LOI_DE_FINANCES", titre: "Loi de finances n° 25/060 du 29/12/2025", version: "2026", url: "https://www.budget.gouv.cd/wp-content/uploads/budget2026/lf_2026_recettes.pdf", langue: "fr", officielle: true, statut: "INTEGRE" },
  { portee: "CD", nature: "LOI_DE_FINANCES", titre: "Loi de finances rectificative n° 26/032 du 07/08/2026", version: "2026, en vigueur au 07/08/2026", url: "https://www.budget.gouv.cd/wp-content/uploads/budget2026/lfr_2026/lfr_2026_recettes.pdf", langue: "fr", officielle: true, statut: "INTEGRE", note: "TVA, accises et prélèvement sur les revenus versés à l'étranger." },
  { portee: "CD", nature: "LOI_DE_FINANCES", titre: "Loi de finances rectificative n° 25/044 du 28/06/2025", version: "2025", url: "https://www.budget.gouv.cd/wp-content/uploads/budget2025/budget2025_rect/lf_2025_recettes.pdf", langue: "fr", officielle: true, statut: "INTEGRE" },
  { portee: "CD", nature: "LOI_DE_FINANCES", titre: "Projet de loi de finances 2025", version: "projet de la loi n° 24/011", url: "https://www.budget.gouv.cd/wp-content/uploads/budget2025/plf2025/document_num_1_projet_de_loi_de_finances_2025.pdf", langue: "fr", officielle: true, statut: "PARTIEL", note: "Le texte promulgué n'a pas été trouvé : les valeurs reprises du projet sont signalées." },
  { portee: "CD", nature: "LOI_DE_FINANCES", titre: "Projet de loi de finances 2024", version: "projet de la loi n° 23/056", url: "https://www.budget.gouv.cd/wp-content/uploads/budget2024/projet/document_num_1_projet_de_loi_de_finances_2024.pdf", langue: "fr", officielle: true, statut: "PARTIEL", note: "Le texte promulgué n'a pas été trouvé : les valeurs reprises du projet sont signalées." },
  { portee: "CD", nature: "LOI_DE_FINANCES", titre: "Projet de loi de finances 2027", version: "projet, pas encore une loi", url: "https://www.budget.gouv.cd/wp-content/uploads/budget2027/plf2027/document_num_1_projet_de_loi_de_finances_2027.pdf", langue: "fr", officielle: true, statut: "IDENTIFIE", note: "Prévoit un nouveau barème de l'IRPP et un impôt de 3 % sur les services numériques étrangers. Aucun taux repris avant la promulgation." },
  { portee: "CD", nature: "CGI", titre: "Code minier (loi n° 18/001 du 09/03/2018)", version: "2018", url: "https://api.eiti.org/sites/default/files/attachments/j_o_ndeg_speicial_du_28_mars_2018_code_minier.pdf", langue: "fr", officielle: true, statut: "INTEGRE", note: "Journal officiel publié par l'ITIE ; régime fiscal relevé." },
  { portee: "CD", nature: "DOUANE", titre: "Code des accises (ordonnance-loi n° 18/002 du 13/03/2018)", version: "2018", url: "https://www.droitcongolais.info/EN/files/621.03.18-Code-des-accises.pdf", langue: "fr", officielle: false, statut: "PARTIEL", note: "Copie d'un site privé ; les taux en vigueur viennent des lois de finances." },
  { portee: "CD", nature: "CGI", titre: "Recettes non fiscales (ordonnance-loi n° 13/003 du 23/02/2013)", version: "2013", url: "https://dgi.gouv.cd/wp-content/uploads/2025/10/dgrad-code.pdf", langue: "fr", officielle: true, statut: "PARTIEL", note: "Pénalités relevées ; la nomenclature a été refaite en 2018." },
  { portee: "CD", nature: "CGI", titre: "Taxe sur la valeur ajoutée : présentation de la DGI", version: "taux de 2025", url: "https://dgi.gouv.cd/taxe-sur-la-valeur-ajoutee-tva/", langue: "fr", officielle: true, statut: "INTEGRE", note: "Les taux réduits ont changé deux fois en 2026." },

  // ─── Comores ───
  { portee: "KM", nature: "CGI", titre: "Code général des impôts de l'Union des Comores", version: null, url: null, langue: "fr", officielle: true, statut: "A_COLLECTER", note: "Aucune édition officielle à jour trouvée en ligne." },

  // ─── Douane ───
  { portee: "GW", nature: "CGI", titre: "Código do Imposto Especial de Consumo (Lei nº 6/2022)", version: "mars 2022", url: "https://alfandegas.mef.gw/wp-content/uploads/2025/03/RGIT-e-IEC-1.pdf", langue: "pt", officielle: true, statut: "INTEGRE", note: "La douane applique d’autres taux (ordre de service GDGA 7/22) : à confirmer." },
  { portee: "GW", nature: "DOUANE", titre: "Code des douanes de la CEDEAO, version portugaise", version: "août 2017", url: "https://alfandegas.mef.gw/wp-content/uploads/2025/03/Codigo_Alfandega_CEDEAO_10_2017.pdf", langue: "pt", officielle: true, statut: "INTEGRE", note: "L’article 85 manque dans le document." },
  { portee: "GW", nature: "DOUANE", titre: "Code des douanes de l’UEMOA, version portugaise", version: "règlement n° 09/2001", url: "https://alfandegas.mef.gw/wp-content/uploads/2025/03/Codigo-Aduaneiro-Uemoa.pdf", langue: "pt", officielle: true, statut: "INTEGRE", note: "L’article 56 manque dans le document." },
  { portee: "GW", nature: "DOUANE", titre: "Tableau résumé des droits et taxes du commerce extérieur", version: "2025", url: "https://alfandegas.mef.gw/tabela-resumida-tributos-no-comercio-exterior/", langue: "pt", officielle: true, statut: "INTEGRE" },
  { portee: "GW", nature: "DOUANE", titre: "Ordre de service GDGA 7/22 : taux de l’accise (IEC)", version: "25/04/2022", url: "https://alfandegas.mef.gw/ordem-de-servico-7-22-atualizacao-de-taxas-do-iec/", langue: "pt", officielle: true, statut: "INTEGRE", note: "Trois taux illisibles, repris du tableau de la loi n° 1/2022." },
  { portee: "GW", nature: "DOUANE", titre: "Ordre de service GDGA 12/25 : taxes et valeurs des carburants", version: "03/09/2025", url: "https://alfandegas.mef.gw/ordem-de-servico-gdga-12-25-valores-de-referencia-de-combustiveis/", langue: "pt", officielle: true, statut: "INTEGRE" },
  { portee: "GW", nature: "DOUANE", titre: "Ordre de service GDGA 11/21 : taxe de développement urbain durable", version: "23/03/2021", url: "https://alfandegas.mef.gw/ordem-de-servico-gdga-11-21-cpr-e-taxa-de-des-urbano-sustentavel/", langue: "pt", officielle: true, statut: "INTEGRE" },
  { portee: "GW", nature: "DOUANE", titre: "Loi n° 1/2022, budget de l’État 2022 (articles 21 à 24)", version: "01/02/2022", url: "https://alfandegas.mef.gw/wp-content/uploads/2025/03/Lei-no-1-OGE-2022.pdf", langue: "pt", officielle: true, statut: "INTEGRE", note: "Document scanné." },
  { portee: "GW", nature: "DOUANE", titre: "Loi n° 2/95 : exonérations à l’importation", version: "24/05/1995", url: "https://alfandegas.mef.gw/wp-content/uploads/2025/03/Lei_2_1995_lei_isencoes.pdf", langue: "pt", officielle: true, statut: "PARTIEL", note: "Document scanné, cité mais pas repris article par article." },
  { portee: "GW", nature: "DOUANE", titre: "Examen des politiques commerciales de la Guinée-Bissau (OMC)", version: "octobre 2017", url: "https://www.wto.org/french/tratop_f/tpr_f/s362-04_f.pdf", langue: "fr", officielle: true, statut: "PARTIEL", note: "Source ancienne : sert surtout à identifier les prélèvements." },
  { portee: "UEMOA", nature: "DOUANE", titre: "Tarif extérieur commun de l'UEMOA (TEC 2022)", version: "version 4, SH 2022", url: "https://e-docucenter.uemoa.int/sites/default/files/2024-09/UEMOA_TEC2022_V4.pdf", langue: "fr", officielle: true, statut: "INTEGRE" },
  { portee: "UEMOA", nature: "DOUANE", titre: "Code des douanes de l'UEMOA (Règlement n° 09/2001/CM/UEMOA)", version: "en vigueur le 01/01/2003", url: "https://www.wipo.int/wipolex/en/legislation/details/13601", langue: "fr", officielle: true, statut: "IDENTIFIE", note: "Reproduction publiée par l'OMPI (WIPO Lex)." },
  { portee: "CEMAC", nature: "DOUANE", titre: "Code des douanes révisé de la CEMAC (Règlement n° 05/19-UEAC-010 A-CM-33)", version: "08/04/2019, 492 articles", url: "https://www.sgg.cg/txts-droit-reg/CEMAC-Reglement-2019-05-revision-code-douanes.pdf", langue: "fr", officielle: true, statut: "INTEGRE", note: "Publié par le Secrétariat général du gouvernement du Congo (sgg.cg)." },
  { portee: "CEMAC", nature: "DOUANE", titre: "Tarif extérieur commun CEEAC-CEMAC", version: "en vigueur au Cameroun depuis le 01/01/2026", url: null, langue: "fr", officielle: true, statut: "A_COLLECTER" },
  { portee: "SN", nature: "DOUANE", titre: "Code des douanes du Sénégal (loi n° 2014-10)", version: "28/02/2014", url: "https://douanes.sn/wp-content/uploads/2024/08/Code_Des_Douanes-1.pdf", langue: "fr", officielle: true, statut: "INTEGRE", note: "Réforme en préparation." },
  { portee: "SN", nature: "DOUANE", titre: "Dédouaner un véhicule : taux et bases (douane sénégalaise)", version: "juillet 2026", url: "https://douanes.sn/wp-content/uploads/2026/07/FAQ-Comment-dedouaner-un-veihicule.pdf", langue: "fr", officielle: true, statut: "INTEGRE", note: "Le total affiché pour les voitures contient une erreur de calcul sur la TVA." },
  { portee: "SN", nature: "DOUANE", titre: "Frais de dédouanement d'une marchandise (douane sénégalaise)", version: "juillet 2026", url: "https://douanes.sn/wp-content/uploads/2026/07/FAQ-Question-Comment-faire-pour-savoir-les-frais-de-dedouanement.pdf", langue: "fr", officielle: true, statut: "INTEGRE" },
  { portee: "SN", nature: "DOUANE", titre: "Note de service sur les accises des cosmétiques (DGD)", version: "février 2024", url: "https://douanes.sn/wp-content/uploads/2024/07/NDS-Droits-daccises-applicables-aux-produits-cosmetiques.pdf", langue: "fr", officielle: true, statut: "INTEGRE" },
  { portee: "SN", nature: "DOUANE", titre: "Note de service n° 02858 sur la TVA de la farine de blé (DGD)", version: "29/03/2024", url: "https://douanes.sn/wp-content/uploads/2024/07/NDS-N%C2%B002858-DGD-DRCI-BNF-OB-DU-29-03-2024-PORTANT-RETABLISSEMENT-PARTIEL-DE-LA-TVA-SUR-LA-FARINE-DE-BLE.pdf", langue: "fr", officielle: true, statut: "INTEGRE" },
  { portee: "TG", nature: "DOUANE", titre: "Droits, taxes et redevances à l'importation et à l'exportation du Togo", version: "tableau en ligne au 08/12/2026", url: "https://togotrade.gouv.tg/menu/6", langue: "fr", officielle: true, statut: "INTEGRE", note: "Certaines assiettes ne sont pas précisées." },
  { portee: "TG", nature: "DOUANE", titre: "Code des douanes national du Togo (loi n° 2018-007)", version: "25/06/2018", url: "https://togotrade.gouv.tg/media/CODE_DES_DOUANES_NATIONAL_2017_3.pdf", langue: "fr", officielle: true, statut: "INTEGRE", note: "Texte lu sur les images du document. Deux pages y manquent : articles 372, 373, 389 à 391, fin du 388 et début du 392 absents." },
  { portee: "TG", nature: "DOUANE", titre: "Arrêté interministériel n° 005 (exportation de la noix de cajou)", version: "20/02/2026", url: "https://otr.tg/wp-content/uploads/2026/10/arrete-interministeriel-005-2026.pdf", langue: "fr", officielle: true, statut: "INTEGRE" },
  { portee: "BJ", nature: "DOUANE", titre: "Code des douanes du Bénin (loi n° 2014-20), avec le code des douanes de la CEDEAO", version: "2e édition, décembre 2020", url: null, langue: "fr", officielle: true, statut: "INTEGRE", note: "Lois de finances postérieures à 2021 non intégrées." },
  { portee: "BJ", nature: "DOUANE", titre: "Tarif douanier du Bénin (TEC CEDEAO SH 2022)", version: "SH 2022", url: "https://douanes.gouv.bj/wp-content/uploads/2025/06/BJ-Tarif-Douanier-SH2022-a-jour_2.0.pdf", langue: "fr", officielle: true, statut: "INTEGRE", note: "Comparé au tarif de l'UEMOA : un seul droit diffère." },
  { portee: "CI", nature: "DOUANE", titre: "Tarif douanier de la Côte d'Ivoire avec les taxes nationales", version: "27/03/2026", url: "https://www.douanes.ci/info/tec", langue: "fr", officielle: true, statut: "INTEGRE", note: "Le document ne donne ni légende ni unité pour les taxes spécifiques." },
  { portee: "CI", nature: "DOUANE", titre: "Code des douanes de la Côte d'Ivoire, partie législative (loi n° 2022-975)", version: "2022", url: "https://www.douanes.ci/sites/default/files/code_de_douanes/Code_des_Douanes_Partie_Partie_Legis.pdf", langue: "fr", officielle: true, statut: "INTEGRE" },
  { portee: "ML", nature: "DOUANE", titre: "Code des douanes du Mali (loi n° 2022-013)", version: "2022", url: "https://douanes.gouv.ml/sites/default/files/Code_des_douanes_2022_JO.pdf", langue: "fr", officielle: true, statut: "INTEGRE" },
  { portee: "GN", nature: "DOUANE", titre: "Tarif douanier de Guinée (TEC, version SH 2022)", version: "publié en février 2024", url: "https://dgd.gov.gn/tec/", langue: "fr", officielle: true, statut: "INTEGRE", note: "34 lignes sur 6 381 n'ont pas pu être lues." },
  { portee: "GN", nature: "DOUANE", titre: "Code des douanes de Guinée (loi L/2015/007/AN)", version: "2015", url: "https://dgd.gov.gn/wp-content/uploads/2024/02/CODE-DES-DOUANESDE-GUINEE.pdf", langue: "fr", officielle: true, statut: "INTEGRE" },
  { portee: "GA", nature: "DOUANE", titre: "Présentation de la fiscalité douanière du Gabon", version: "note publiée en 2021", url: "https://douanes.ga/medias/documents/15/la-fiscalite-douaniere", langue: "fr", officielle: true, statut: "PARTIEL", note: "Antérieure au tarif CEEAC-CEMAC." },
  { portee: "CD", nature: "DOUANE", titre: "Code des douanes de la RDC (ordonnance-loi n° 10/002)", version: "20/08/2010", url: "https://faolex.fao.org/docs/pdf/cng207527.pdf", langue: "fr", officielle: true, statut: "INTEGRE", note: "Journal officiel reproduit par la FAO ; le tarif SH 2022 n'est pas publié." },
  { portee: "KM", nature: "DOUANE", titre: "Code des douanes de l'Union des Comores", version: "version 2024, 538 articles", url: "https://justice.gouv.km/wp-content/uploads/2025/03/code_des_douanes_union_des_comores_2024.pdf", langue: "fr", officielle: true, statut: "INTEGRE", note: "Publié par le ministère de la Justice. Le document imprime deux rédactions de l'article 310 ; les 21 arrêtés d'application reproduits à la suite ne sont pas repris." },
  { portee: "KM", nature: "DOUANE", titre: "Tarif douanier des Comores", version: "SH 2022", url: "https://douane.gov.km/douane-comorienne/reglementation/", langue: "fr", officielle: true, statut: "PARTIEL", note: "1 410 codes sur 7 526 absents du Système harmonisé : lignes non reprises." },
  { portee: "CEMAC", nature: "COMMUNAUTAIRE", titre: "Directive CEMAC n° 0119/25 (impôts sur les revenus)", version: "2025", url: null, langue: "fr", officielle: true, statut: "PARTIEL", note: "Connue par sa transposition au Congo (LF 2026)." },
];

export function textesDe(portee: string): TexteBibliotheque[] {
  return TEXTES.filter((t) => t.portee === portee);
}
