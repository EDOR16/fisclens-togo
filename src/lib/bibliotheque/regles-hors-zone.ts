/**
 * Règles des États OHADA hors UEMOA et CEMAC (Guinée, RDC, Comores), pour la
 * bibliothèque seulement : aucun moteur de calcul ne les lit.
 *
 * Chaque valeur a été lue dans un texte publié par l'administration fiscale du
 * pays (référence en regard). Rien n'est validé (`validePar` vide). Comores :
 * aucun texte officiel accessible en ligne, aucune valeur enregistrée.
 */

import { PARAMETRES, type ParametreDate } from "@/lib/pays/parametres";

const CGI_GN = "CGI Guinée (Loi L/2021/032/AN, applicable au 01/01/2022)";
const DGI_CD_IS = "Loi n° 23/053 du 30/11/2023 (impôt sur les sociétés), dépliant IS de la DGI";
const DGI_CD_TVA = "Dépliant TVA de la DGI (RDC)";

export const PARAMETRES_HORS_ZONE: ReadonlyArray<ParametreDate> = [
  // ─── Guinée ───
  { pays: "GN", cle: "TVA_TAUX_NORMAL", valeur: 0.18, unite: "TAUX", debut: "2022-01-01", fin: null, reference: `${CGI_GN}, art. 373`, validePar: null },
  { pays: "GN", cle: "IS_TAUX", valeur: 0.25, unite: "TAUX", debut: "2022-01-01", fin: null, reference: `${CGI_GN}, art. 229 (droit commun ; 30 % titulaires de titres miniers ; 35 % téléphonie, banques, assurances, produits pétroliers)`, validePar: null },
  { pays: "GN", cle: "IMPOT_MINIMUM_TAUX", valeur: 0.005, unite: "TAUX", debut: "2022-01-01", fin: null, reference: `${CGI_GN}, art. 244 (IMF, chiffre d'affaires de l'année précédente)`, validePar: null },
  { pays: "GN", cle: "IMPOT_MINIMUM_PLANCHER", valeur: 10_000_000, unite: "MONTANT", debut: "2022-01-01", fin: null, reference: `${CGI_GN}, art. 244 (moyennes entreprises ; 40 000 000 GNF pour les grandes)`, validePar: null },

  // ─── République démocratique du Congo ───
  { pays: "CD", cle: "TVA_TAUX_NORMAL", valeur: 0.16, unite: "TAUX", debut: "2026-01-01", fin: null, reference: DGI_CD_TVA, validePar: null },
  { pays: "CD", cle: "TVA_TAUX_REDUIT", valeur: 0.08, unite: "TAUX", debut: "2026-01-01", fin: null, reference: `${DGI_CD_TVA} (produits de première nécessité, vols intérieurs)`, validePar: null },
  { pays: "CD", cle: "IS_TAUX", valeur: 0.3, unite: "TAUX", debut: "2026-01-01", fin: null, reference: DGI_CD_IS, validePar: null },
  { pays: "CD", cle: "IMPOT_MINIMUM_TAUX", valeur: 0.01, unite: "TAUX", debut: "2026-01-01", fin: null, reference: `${DGI_CD_IS} (1 % du chiffre d'affaires si l'impôt est inférieur)`, validePar: null },
];

/** Toutes les règles consultables dans la bibliothèque. */
export const PARAMETRES_BIBLIOTHEQUE: ReadonlyArray<ParametreDate> = [...PARAMETRES, ...PARAMETRES_HORS_ZONE];
