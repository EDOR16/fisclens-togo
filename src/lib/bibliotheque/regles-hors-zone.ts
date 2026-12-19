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
  // Taux réduit des produits de première nécessité : 8 % jusqu'en 2025, 1 % du 01/01 au 06/08/2026, puis 8 % à nouveau.
  // Les autres taux réduits (1 % et 5 %) sont dans les taux relevés.
  { pays: "CD", cle: "TVA_TAUX_REDUIT", valeur: 0.08, unite: "TAUX", debut: "2023-01-01", fin: "2025-12-31", reference: "O.-L. n° 10/001, art. 35, modifié par la loi de finances n° 22/071 du 28/12/2022 (produits de première nécessité)", validePar: null },
  { pays: "CD", cle: "TVA_TAUX_REDUIT", valeur: 0.01, unite: "TAUX", debut: "2026-01-01", fin: "2026-08-06", reference: "Loi de finances n° 25/060 du 29/12/2025, art. 46 (produits de première nécessité)", validePar: null },
  { pays: "CD", cle: "TVA_TAUX_REDUIT", valeur: 0.08, unite: "TAUX", debut: "2026-08-07", fin: null, reference: "Loi de finances rectificative n° 26/032 du 07/08/2026, art. 13 (produits de première nécessité)", validePar: null },
  { pays: "CD", cle: "IS_TAUX", valeur: 0.3, unite: "TAUX", debut: "2026-01-01", fin: null, reference: DGI_CD_IS, validePar: null },
  { pays: "CD", cle: "IMPOT_MINIMUM_TAUX", valeur: 0.01, unite: "TAUX", debut: "2026-01-01", fin: null, reference: `${DGI_CD_IS} (1 % du chiffre d'affaires si l'impôt est inférieur)`, validePar: null },
];

/** Toutes les règles consultables dans la bibliothèque. */
export const PARAMETRES_BIBLIOTHEQUE: ReadonlyArray<ParametreDate> = [...PARAMETRES, ...PARAMETRES_HORS_ZONE];
