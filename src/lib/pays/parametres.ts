/**
 * Paramètres fiscaux et sociaux datés, par pays.
 *
 * Chaque valeur a une date d'effet (et de fin éventuelle), sa référence légale
 * et la trace de sa validation. Une loi de finances qui change un taux ajoute
 * une ligne : l'ancienne est fermée par `fin`, jamais effacée, pour recalculer
 * à l'identique une déclaration passée.
 *
 * Phase 1 : les valeurs vivent ici, dans le code, revues par pull request.
 * Phase 3 : elles passent en base pour être saisies dans l'administration.
 */

import { calculsFiscauxAutorises } from "./registre";

export type CleParametre =
  | "TVA_TAUX_NORMAL"
  | "IS_TAUX"
  | "MFP_TAUX"
  | "MFP_MINIMUM"
  | "CNSS_SALARIALE"
  | "CNSS_PATRONALE"
  | "AMU_SALARIALE"
  | "AMU_PATRONALE"
  // IRPP sur salaires
  | "IRPP_BAREME_ANNUEL"
  | "IRPP_ABATTEMENT_FRAIS_PRO"
  | "IRPP_ABATTEMENT_PLAFOND_ANNUEL"
  | "IRPP_REDUCTION_PAR_CHARGE_MENSUELLE"
  | "IRPP_CHARGES_MAX"
  // TPU
  | "TPU_SEUIL_FORFAIT"
  | "TPU_BAREME_FORFAIT"
  | "TPU_TAUX_COMMERCE_PRODUCTION"
  | "TPU_TAUX_SERVICES"
  | "TPU_MINIMUM"
  // Patente
  | "PATENTE_BAREME"
  | "PATENTE_REDUCTION_REVENDEUR_TISSUS"
  // Retenues à la source et prélèvements
  | "RSR_TAUX_AVEC_ATTESTATION"
  | "RSR_TAUX_NIF_SANS_ATTESTATION"
  | "RSR_TAUX_SANS_NIF"
  | "RSNR_TAUX"
  | "RETENUE_LOYERS_TAUX"
  | "RETENUE_LOYERS_PART_TFPB"
  | "PRELEVEMENT_BIC_TAUX_CARTE"
  | "PRELEVEMENT_BIC_TAUX_NIF"
  | "PRELEVEMENT_BIC_TAUX_SANS_NIF"
  // Bénin (en préparation)
  | "IS_TAUX_REDUIT"
  | "IMPOT_MINIMUM_TAUX"
  | "IMPOT_MINIMUM_TAUX_BTP"
  | "IMPOT_MINIMUM_TAUX_IMMOBILIER"
  | "IMPOT_MINIMUM_PLANCHER"
  | "REDEVANCE_ORTB_IS"
  | "ITS_BAREME_MENSUEL"
  | "REDEVANCE_ORTB_MARS"
  | "REDEVANCE_ORTB_JUIN"
  | "VPS_TAUX"
  | "VPS_TAUX_ENSEIGNEMENT_PRIVE"
  | "CNSS_PENSION_SALARIALE"
  | "CNSS_PENSION_PATRONALE"
  | "CNSS_PRESTATIONS_FAMILIALES"
  | "CNSS_RISQUES_PRO_MIN"
  | "CNSS_RISQUES_PRO_MAX"
  // Côte d'Ivoire (en préparation)
  | "TVA_TAUX_REDUIT"
  | "IS_TAUX_MAJORE"
  | "IMPOT_MINIMUM_TAUX_PETROLE_EAU_ELECTRICITE"
  | "IMPOT_MINIMUM_TAUX_BANQUE_ASSURANCE"
  | "IMPOT_MINIMUM_PLANCHER_STATIONS_GAZ"
  | "IMPOT_MINIMUM_PLAFOND"
  | "RICF_PAR_DEMI_PART"
  | "RICF_PARTS_MAX"
  | "CONTRIBUTION_NATIONALE_TAUX"
  | "TAXE_APPRENTISSAGE_TAUX"
  | "TAXE_FPC_TAUX"
  | "CONTRIBUTION_EMPLOYEUR_EXPATRIE_TAUX"
  | "CNPS_RETRAITE_SALARIALE"
  | "CNPS_RETRAITE_PATRONALE"
  | "CNPS_RETRAITE_PLAFOND"
  | "CNPS_PRESTATIONS_FAMILIALES"
  | "CNPS_MATERNITE"
  | "CNPS_ACCIDENT_TRAVAIL_MIN"
  | "CNPS_ACCIDENT_TRAVAIL_MAX"
  | "CNPS_PF_AT_PLAFOND"
  | "CNPS_PLANCHER"
  // Sénégal (en préparation)
  | "IMPOT_MINIMUM_PLANCHER_GRANDES_ENTREPRISES"
  | "IMPOT_MINIMUM_PLAFOND_GRANDES_ENTREPRISES"
  | "IMPOT_MINIMUM_PLANCHER_MOYENNES_ENTREPRISES"
  | "IMPOT_MINIMUM_PLAFOND_MOYENNES_ENTREPRISES"
  | "IMPOT_MINIMUM_PLANCHER_AUTRES"
  | "IMPOT_MINIMUM_PLAFOND_AUTRES"
  | "IR_BAREME_ANNUEL"
  | "IR_ABATTEMENT_TAUX"
  | "IR_ABATTEMENT_PLAFOND_ANNUEL"
  | "IR_PLAFOND_TAUX"
  | "IR_REDUCTION_FAMILLE_TAUX"
  | "IR_REDUCTION_FAMILLE_MINIMUM"
  | "IR_REDUCTION_FAMILLE_MAXIMUM"
  | "IR_PARTS_MAX"
  | "TRIMF_BAREME_ANNUEL"
  | "CFCE_TAUX"
  | "IPRES_GENERAL_SALARIALE"
  | "IPRES_GENERAL_PATRONALE"
  | "IPRES_GENERAL_PLAFOND"
  | "IPRES_CADRES_SALARIALE"
  | "IPRES_CADRES_PATRONALE"
  | "IPRES_CADRES_PLAFOND"
  | "CSS_PRESTATIONS_FAMILIALES"
  | "CSS_ACCIDENT_TRAVAIL_MIN"
  | "CSS_ACCIDENT_TRAVAIL_MAX"
  | "CSS_PLAFOND"
  // Burkina Faso (en préparation)
  | "IMPOT_MINIMUM_PLANCHER_SIMPLIFIE"
  | "IS_ACOMPTES_TAUX"
  | "IUTS_ABATTEMENT_TAUX"
  | "IUTS_ABATTEMENT_TAUX_CADRES"
  | "IUTS_RETRAITE_DEDUCTIBLE_MAX"
  | "IUTS_FRANCHISE_LOGEMENT_TAUX"
  | "IUTS_FRANCHISE_LOGEMENT_PLAFOND"
  | "IUTS_FRANCHISE_FONCTION_TAUX"
  | "IUTS_FRANCHISE_FONCTION_PLAFOND"
  | "IUTS_FRANCHISE_TRANSPORT_TAUX"
  | "IUTS_FRANCHISE_TRANSPORT_PLAFOND"
  | "IUTS_REDUCTION_FAMILLE"
  | "TPA_TAUX"
  | "CNSS_RISQUES_PROFESSIONNELS"
  | "CNSS_PLAFOND"
  // Mali (en préparation)
  | "ITS_BAREME_ANNUEL"
  | "ITS_AVANTAGES_NATURE_TAUX"
  | "ITS_RETRAITE_DEDUCTIBLE_MAX"
  | "ITS_REDUCTION_MARIE"
  | "ITS_REDUCTION_PAR_ENFANT"
  | "ITS_ENFANTS_MAX"
  | "ITS_REDUCTION_POINTS"
  | "CONTRIBUTION_FORFAITAIRE_EMPLOYEURS_TAUX"
  | "TAXE_EMPLOI_JEUNES_TAUX"
  | "TAXE_LOGEMENT_TAUX"
  | "INPS_RETRAITE_SALARIALE"
  | "INPS_RETRAITE_PATRONALE"
  | "INPS_AMO_SALARIALE"
  | "INPS_AMO_PATRONALE"
  | "INPS_PRESTATIONS_FAMILIALES"
  | "INPS_ACCIDENT_TRAVAIL_MIN"
  | "INPS_ACCIDENT_TRAVAIL_MAX"
  // Niger (en préparation)
  | "IS_TAUX_REDUIT"
  | "IMPOT_MINIMUM_TAUX_INDUSTRIE"
  | "ITS_ABATTEMENT_FRAIS_PRO"
  | "ITS_ABATTEMENT_FAMILLE"
  | "ANPE_TAUX"
  // Guinée-Bissau (en préparation)
  | "DERRAMA_TAUX"
  | "IP_PARCELLE_A_ABATTRE"
  | "INSS_SALARIALE"
  | "INSS_PATRONALE"
  // Cameroun (en préparation)
  | "CENTIMES_ADDITIONNELS_TAUX"
  | "IS_SEUIL_TAUX_REDUIT"
  | "IMPOT_MINIMUM_TAUX_SIMPLIFIE"
  | "ITS_FRAIS_PRO_PLAFOND_ANNUEL"
  | "IRPP_ABATTEMENT_ANNUEL"
  | "IRPP_SEUIL_EXONERATION"
  | "CFC_SALARIALE"
  | "CFC_PATRONALE"
  | "FNE_TAUX"
  | "TDL_BAREME_ANNUEL"
  | "RAV_BAREME_MENSUEL"
  | "CNPS_PF_ENSEIGNEMENT_PRIVE"
  | "CNPS_AT_GROUPE_A"
  | "CNPS_AT_GROUPE_B"
  | "CNPS_AT_GROUPE_C"
  | "CNPS_PLAFOND"
  // Gabon (en préparation)
  | "IMPOT_MINIMUM_PLANCHER_PERCEPTION"
  | "IS_ACOMPTE_PREMIER_FRACTION"
  | "IS_ACOMPTE_SECOND_DIVISEUR"
  | "TCS_TAUX"
  | "TCS_FRANCHISE_MENSUELLE"
  | "IRPP_FRAIS_PRO_PLAFOND_ANNUEL"
  | "IRPP_ENFANTS_MAX"
  | "FNH_TAUX"
  | "CNSS_ACCIDENT_TRAVAIL"
  | "CNAMGS_SALARIALE"
  | "CNAMGS_PATRONALE"
  | "CNAMGS_PLAFOND"
  // Congo (en préparation)
  | "ITS_FORFAIT_PREMIERE_TRANCHE"
  | "ITS_IMPOT_MINIMUM_ANNUEL"
  | "SMIG_MENSUEL"
  | "IMPOT_MINIMUM_NOMBRE_ACOMPTES"
  | "TUS_TAUX"
  | "CNSS_PF_AT_PLAFOND"
  | "CAMU_SALARIALE"
  | "CAMU_PATRONALE"
  | "CAMU_PLAFOND"
  // Tchad
  | "IS_ARRONDI_BASE"
  | "TAXE_FORFAITAIRE_TAUX"
  // Centrafrique
  | "CONTRIBUTION_DEVELOPPEMENT_SOCIAL_TAUX"
  // Guinée équatoriale
  | "FONDS_PROTECTION_TRAVAILLEUR_SALARIAL"
  | "FONDS_PROTECTION_TRAVAILLEUR_PATRONAL";

/**
 * Tranche d'un barème : s'applique jusqu'à `jusqua` inclus (null = sans limite).
 * `valeur` est un taux (barème de taux) ou un montant (barème forfaitaire).
 */
export type Tranche = { jusqua: number | null; valeur: number };

export type ParametreDate = {
  pays: string;
  cle: CleParametre;
  /** Taux en fraction (0.18 = 18 %), montant en monnaie locale, nombre, ou barème à tranches. */
  valeur: number | Tranche[];
  unite: "TAUX" | "MONTANT" | "NOMBRE" | "BAREME_TAUX" | "BAREME_MONTANT";
  debut: string; // AAAA-MM-JJ inclus
  fin: string | null; // AAAA-MM-JJ inclus, null = toujours en vigueur
  reference: string;
  /** Qui a validé la valeur ; null = à faire valider avant tout usage en production. */
  validePar: string | null;
};

/**
 * Togo : reprise à l'identique des valeurs déjà codées dans src/lib/fiscal/togo-rules.ts
 * (aucune valeur nouvelle). Elles restent à faire valider : `validePar` est vide.
 */
export const PARAMETRES: ReadonlyArray<ParametreDate> = [
  { pays: "TG", cle: "TVA_TAUX_NORMAL", valeur: 0.18, unite: "TAUX", debut: "2024-01-01", fin: null, reference: "CGI Togo art. 195", validePar: null },
  { pays: "TG", cle: "IS_TAUX", valeur: 0.27, unite: "TAUX", debut: "2024-01-01", fin: null, reference: "CGI Togo art. 113", validePar: null },
  { pays: "TG", cle: "MFP_TAUX", valeur: 0.01, unite: "TAUX", debut: "2024-01-01", fin: null, reference: "CGI Togo art. 120", validePar: null },
  { pays: "TG", cle: "MFP_MINIMUM", valeur: 20_000, unite: "MONTANT", debut: "2024-01-01", fin: null, reference: "CGI Togo art. 120", validePar: null },
  { pays: "TG", cle: "CNSS_SALARIALE", valeur: 0.04, unite: "TAUX", debut: "2024-01-01", fin: null, reference: "CNSS Togo", validePar: null },
  { pays: "TG", cle: "CNSS_PATRONALE", valeur: 0.175, unite: "TAUX", debut: "2024-01-01", fin: null, reference: "CNSS Togo (3 % PF + 2 % RP + 12,5 % PV)", validePar: null },
  { pays: "TG", cle: "AMU_SALARIALE", valeur: 0.05, unite: "TAUX", debut: "2024-01-01", fin: null, reference: "INAM, décret 2023-096/PR", validePar: null },
  { pays: "TG", cle: "AMU_PATRONALE", valeur: 0.05, unite: "TAUX", debut: "2024-01-01", fin: null, reference: "INAM, décret 2023-096/PR", validePar: null },

  // IRPP sur salaires (CGI art. 74) — barème annuel progressif
  {
    pays: "TG", cle: "IRPP_BAREME_ANNUEL", unite: "BAREME_TAUX", debut: "2024-01-01", fin: null, reference: "CGI Togo art. 74", validePar: null,
    valeur: [
      { jusqua: 900_000, valeur: 0 },
      { jusqua: 3_000_000, valeur: 0.03 },
      { jusqua: 6_000_000, valeur: 0.1 },
      { jusqua: 9_000_000, valeur: 0.15 },
      { jusqua: 12_000_000, valeur: 0.2 },
      { jusqua: 15_000_000, valeur: 0.25 },
      { jusqua: 20_000_000, valeur: 0.3 },
      { jusqua: null, valeur: 0.35 },
    ],
  },
  { pays: "TG", cle: "IRPP_ABATTEMENT_FRAIS_PRO", valeur: 0.28, unite: "TAUX", debut: "2024-01-01", fin: null, reference: "CGI Togo, abattement pour frais professionnels", validePar: null },
  { pays: "TG", cle: "IRPP_ABATTEMENT_PLAFOND_ANNUEL", valeur: 10_000_000, unite: "MONTANT", debut: "2024-01-01", fin: null, reference: "CGI Togo, plafond de l'abattement", validePar: null },
  { pays: "TG", cle: "IRPP_REDUCTION_PAR_CHARGE_MENSUELLE", valeur: 10_000, unite: "MONTANT", debut: "2024-01-01", fin: null, reference: "CGI Togo, réduction pour charges de famille", validePar: null },
  { pays: "TG", cle: "IRPP_CHARGES_MAX", valeur: 6, unite: "NOMBRE", debut: "2024-01-01", fin: null, reference: "CGI Togo, réduction pour charges de famille", validePar: null },

  // TPU (CGI art. 131-139)
  { pays: "TG", cle: "TPU_SEUIL_FORFAIT", valeur: 30_000_000, unite: "MONTANT", debut: "2024-01-01", fin: null, reference: "CGI Togo art. 131-139", validePar: null },
  {
    pays: "TG", cle: "TPU_BAREME_FORFAIT", unite: "BAREME_MONTANT", debut: "2024-01-01", fin: null, reference: "CGI Togo art. 131-139", validePar: null,
    valeur: [
      { jusqua: 5_000_000, valeur: 30_000 },
      { jusqua: 15_000_000, valeur: 80_000 },
      { jusqua: null, valeur: 180_000 },
    ],
  },
  { pays: "TG", cle: "TPU_TAUX_COMMERCE_PRODUCTION", valeur: 0.02, unite: "TAUX", debut: "2024-01-01", fin: null, reference: "CGI Togo art. 134", validePar: null },
  { pays: "TG", cle: "TPU_TAUX_SERVICES", valeur: 0.08, unite: "TAUX", debut: "2024-01-01", fin: null, reference: "CGI Togo art. 134", validePar: null },
  { pays: "TG", cle: "TPU_MINIMUM", valeur: 20_000, unite: "MONTANT", debut: "2024-01-01", fin: null, reference: "CGI Togo art. 134", validePar: null },

  // Patente (CGI art. 250-255) — taux appliqués par le moteur selon le chiffre d'affaires
  {
    pays: "TG", cle: "PATENTE_BAREME", unite: "BAREME_TAUX", debut: "2024-01-01", fin: null, reference: "CGI Togo art. 250-255", validePar: null,
    valeur: [
      { jusqua: 500_000_000, valeur: 0.007 },
      { jusqua: 10_000_000_000, valeur: 0.008 },
      { jusqua: 50_000_000_000, valeur: 0.009 },
      { jusqua: null, valeur: 0.01 },
    ],
  },
  { pays: "TG", cle: "PATENTE_REDUCTION_REVENDEUR_TISSUS", valeur: 0.6, unite: "TAUX", debut: "2024-01-01", fin: null, reference: "CGI Togo art. 254", validePar: null },

  // Retenues à la source et prélèvements (LPF)
  { pays: "TG", cle: "RSR_TAUX_AVEC_ATTESTATION", valeur: 0.03, unite: "TAUX", debut: "2024-01-01", fin: null, reference: "LPF Togo art. 99", validePar: null },
  { pays: "TG", cle: "RSR_TAUX_NIF_SANS_ATTESTATION", valeur: 0.05, unite: "TAUX", debut: "2024-01-01", fin: null, reference: "LPF Togo art. 99", validePar: null },
  { pays: "TG", cle: "RSR_TAUX_SANS_NIF", valeur: 0.2, unite: "TAUX", debut: "2024-01-01", fin: null, reference: "LPF Togo art. 99", validePar: null },
  { pays: "TG", cle: "RSNR_TAUX", valeur: 0.2, unite: "TAUX", debut: "2024-01-01", fin: null, reference: "LPF Togo art. 98", validePar: null },
  { pays: "TG", cle: "RETENUE_LOYERS_TAUX", valeur: 0.0875, unite: "TAUX", debut: "2024-01-01", fin: null, reference: "LPF Togo art. 100", validePar: null },
  { pays: "TG", cle: "RETENUE_LOYERS_PART_TFPB", valeur: 0.0375, unite: "TAUX", debut: "2024-01-01", fin: null, reference: "LPF Togo art. 100", validePar: null },
  { pays: "TG", cle: "PRELEVEMENT_BIC_TAUX_CARTE", valeur: 0.01, unite: "TAUX", debut: "2024-01-01", fin: null, reference: "LPF Togo art. 102-103", validePar: null },
  { pays: "TG", cle: "PRELEVEMENT_BIC_TAUX_NIF", valeur: 0.05, unite: "TAUX", debut: "2024-01-01", fin: null, reference: "LPF Togo art. 102-103", validePar: null },
  { pays: "TG", cle: "PRELEVEMENT_BIC_TAUX_SANS_NIF", valeur: 0.2, unite: "TAUX", debut: "2024-01-01", fin: null, reference: "LPF Togo art. 102-103", validePar: null },

  // ─── Bénin : pack EN PRÉPARATION (niveau COMPTABILITE, aucun calcul servi) ───
  // Relevé dans le CGI du Bénin, loi n° 2021-15 du 23/12/2021, à jour de la loi
  // n° 2025-22 du 08/12/2025 (loi de finances 2026). Seul le texte 2026 a été lu :
  // les valeurs commencent donc au 01/01/2026. À faire valider (validePar vide).
  { pays: "BJ", cle: "TVA_TAUX_NORMAL", valeur: 0.18, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CGI Bénin art. 241", validePar: null },
  { pays: "BJ", cle: "IS_TAUX", valeur: 0.3, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CGI Bénin art. 46-1-b", validePar: null },
  { pays: "BJ", cle: "IS_TAUX_REDUIT", valeur: 0.25, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CGI Bénin art. 46-1-a (industrie hors extractive, enseignement privé)", validePar: null },
  { pays: "BJ", cle: "IMPOT_MINIMUM_TAUX", valeur: 0.01, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CGI Bénin art. 47-1 (produits encaissables)", validePar: null },
  { pays: "BJ", cle: "IMPOT_MINIMUM_TAUX_BTP", valeur: 0.03, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CGI Bénin art. 47-1", validePar: null },
  { pays: "BJ", cle: "IMPOT_MINIMUM_TAUX_IMMOBILIER", valeur: 0.1, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CGI Bénin art. 47-1 (sociétés à prépondérance immobilière)", validePar: null },
  { pays: "BJ", cle: "IMPOT_MINIMUM_PLANCHER", valeur: 250_000, unite: "MONTANT", debut: "2026-01-01", fin: null, reference: "CGI Bénin art. 47-3", validePar: null },
  { pays: "BJ", cle: "REDEVANCE_ORTB_IS", valeur: 4_000, unite: "MONTANT", debut: "2026-01-01", fin: null, reference: "CGI Bénin art. 47-6", validePar: null },
  {
    pays: "BJ", cle: "ITS_BAREME_MENSUEL", unite: "BAREME_TAUX", debut: "2026-01-01", fin: null, reference: "CGI Bénin art. 125-1", validePar: null,
    valeur: [
      { jusqua: 60_000, valeur: 0 },
      { jusqua: 150_000, valeur: 0.1 },
      { jusqua: 250_000, valeur: 0.15 },
      { jusqua: 500_000, valeur: 0.19 },
      { jusqua: null, valeur: 0.3 },
    ],
  },
  { pays: "BJ", cle: "REDEVANCE_ORTB_MARS", valeur: 1_000, unite: "MONTANT", debut: "2026-01-01", fin: null, reference: "CGI Bénin art. 125-2", validePar: null },
  { pays: "BJ", cle: "REDEVANCE_ORTB_JUIN", valeur: 3_000, unite: "MONTANT", debut: "2026-01-01", fin: null, reference: "CGI Bénin art. 125-2", validePar: null },
  { pays: "BJ", cle: "VPS_TAUX", valeur: 0.04, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CGI Bénin art. 194", validePar: null },
  { pays: "BJ", cle: "VPS_TAUX_ENSEIGNEMENT_PRIVE", valeur: 0.02, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CGI Bénin art. 194", validePar: null },
  // CNSS : page « Procédure de recouvrement des cotisations » de cnss.bj (non datée).
  { pays: "BJ", cle: "CNSS_PENSION_SALARIALE", valeur: 0.036, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CNSS Bénin, pension (cnss.bj)", validePar: null },
  { pays: "BJ", cle: "CNSS_PENSION_PATRONALE", valeur: 0.064, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CNSS Bénin, pension (cnss.bj)", validePar: null },
  { pays: "BJ", cle: "CNSS_PRESTATIONS_FAMILIALES", valeur: 0.09, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CNSS Bénin, prestations familiales (cnss.bj)", validePar: null },
  { pays: "BJ", cle: "CNSS_RISQUES_PRO_MIN", valeur: 0.01, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CNSS Bénin, risques professionnels 1 à 4 % selon l'activité (cnss.bj)", validePar: null },
  { pays: "BJ", cle: "CNSS_RISQUES_PRO_MAX", valeur: 0.04, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CNSS Bénin, risques professionnels 1 à 4 % selon l'activité (cnss.bj)", validePar: null },

  // ─── Côte d'Ivoire : pack EN PRÉPARATION (niveau COMPTABILITE, aucun calcul servi) ───
  // CGI 2026 (édition à jour au 03/01/2026, cgici.com, lien donné par dgi.gouv.ci) ;
  // annexe fiscale 2026 (loi n° 2025-987 du 19/12/2025) : ne modifie aucun de ces taux.
  // CNPS : document « Recouvrement » de cnps.ci (avril 2021). À faire valider.
  { pays: "CI", cle: "TVA_TAUX_NORMAL", valeur: 0.18, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CGI Côte d'Ivoire art. 359", validePar: null },
  { pays: "CI", cle: "TVA_TAUX_REDUIT", valeur: 0.09, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CGI Côte d'Ivoire art. 359 (lait, pâtes, produits pétroliers…)", validePar: null },
  { pays: "CI", cle: "IS_TAUX", valeur: 0.25, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CGI Côte d'Ivoire art. 51", validePar: null },
  { pays: "CI", cle: "IS_TAUX_MAJORE", valeur: 0.3, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CGI Côte d'Ivoire art. 51 (télécoms, TIC, jeux de hasard)", validePar: null },
  { pays: "CI", cle: "IMPOT_MINIMUM_TAUX", valeur: 0.005, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CGI Côte d'Ivoire art. 39-1 (IMF, CA TTC)", validePar: null },
  { pays: "CI", cle: "IMPOT_MINIMUM_TAUX_PETROLE_EAU_ELECTRICITE", valeur: 0.001, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CGI Côte d'Ivoire art. 39-1", validePar: null },
  { pays: "CI", cle: "IMPOT_MINIMUM_TAUX_BANQUE_ASSURANCE", valeur: 0.0015, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CGI Côte d'Ivoire art. 39-1", validePar: null },
  { pays: "CI", cle: "IMPOT_MINIMUM_PLANCHER", valeur: 3_000_000, unite: "MONTANT", debut: "2026-01-01", fin: null, reference: "CGI Côte d'Ivoire art. 39-1", validePar: null },
  { pays: "CI", cle: "IMPOT_MINIMUM_PLANCHER_STATIONS_GAZ", valeur: 500_000, unite: "MONTANT", debut: "2026-01-01", fin: null, reference: "CGI Côte d'Ivoire art. 39-1 (stations-service, gaz butane)", validePar: null },
  { pays: "CI", cle: "IMPOT_MINIMUM_PLAFOND", valeur: 35_000_000, unite: "MONTANT", debut: "2026-01-01", fin: null, reference: "CGI Côte d'Ivoire art. 39-1", validePar: null },
  {
    pays: "CI", cle: "ITS_BAREME_MENSUEL", unite: "BAREME_TAUX", debut: "2026-01-01", fin: null, reference: "CGI Côte d'Ivoire art. 119 bis", validePar: null,
    valeur: [
      { jusqua: 75_000, valeur: 0 },
      { jusqua: 240_000, valeur: 0.16 },
      { jusqua: 800_000, valeur: 0.21 },
      { jusqua: 2_400_000, valeur: 0.24 },
      { jusqua: 8_000_000, valeur: 0.28 },
      { jusqua: null, valeur: 0.32 },
    ],
  },
  { pays: "CI", cle: "RICF_PAR_DEMI_PART", valeur: 5_500, unite: "MONTANT", debut: "2026-01-01", fin: null, reference: "CGI Côte d'Ivoire art. 120-1 (réduction mensuelle par demi-part au-delà d'une part)", validePar: null },
  { pays: "CI", cle: "RICF_PARTS_MAX", valeur: 5, unite: "NOMBRE", debut: "2026-01-01", fin: null, reference: "CGI Côte d'Ivoire art. 120-2", validePar: null },
  { pays: "CI", cle: "CONTRIBUTION_NATIONALE_TAUX", valeur: 0.012, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CGI Côte d'Ivoire art. 146", validePar: null },
  { pays: "CI", cle: "TAXE_APPRENTISSAGE_TAUX", valeur: 0.004, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CGI Côte d'Ivoire art. 143 et 146", validePar: null },
  { pays: "CI", cle: "TAXE_FPC_TAUX", valeur: 0.012, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CGI Côte d'Ivoire art. 146", validePar: null },
  { pays: "CI", cle: "CONTRIBUTION_EMPLOYEUR_EXPATRIE_TAUX", valeur: 0.092, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CGI Côte d'Ivoire art. 134-4 et 146 (personnel expatrié seulement)", validePar: null },
  { pays: "CI", cle: "CNPS_RETRAITE_SALARIALE", valeur: 0.063, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CNPS, document Recouvrement (2021)", validePar: null },
  { pays: "CI", cle: "CNPS_RETRAITE_PATRONALE", valeur: 0.077, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CNPS, document Recouvrement (2021)", validePar: null },
  // La CNPS (2021) donne 2 700 000, soit 45 × le SMIG d'alors (60 000). Avec le SMIG de 75 000,
  // 45 × 75 000 = 3 375 000, chiffre repris par les simulateurs : à confirmer par la CNPS.
  { pays: "CI", cle: "CNPS_RETRAITE_PLAFOND", valeur: 3_375_000, unite: "MONTANT", debut: "2026-01-01", fin: null, reference: "CNPS : 45 × SMIG (2 700 000 en 2021 avec un SMIG de 60 000) — à confirmer", validePar: null },
  { pays: "CI", cle: "CNPS_PRESTATIONS_FAMILIALES", valeur: 0.05, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CNPS, document Recouvrement (2021)", validePar: null },
  { pays: "CI", cle: "CNPS_MATERNITE", valeur: 0.0075, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CNPS, document Recouvrement (2021)", validePar: null },
  { pays: "CI", cle: "CNPS_ACCIDENT_TRAVAIL_MIN", valeur: 0.02, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CNPS, accidents du travail 2 à 5 % selon le secteur", validePar: null },
  { pays: "CI", cle: "CNPS_ACCIDENT_TRAVAIL_MAX", valeur: 0.05, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CNPS, accidents du travail 2 à 5 % selon le secteur", validePar: null },
  { pays: "CI", cle: "CNPS_PF_AT_PLAFOND", valeur: 70_000, unite: "MONTANT", debut: "2026-01-01", fin: null, reference: "CNPS, document Recouvrement (2021) : plafond mensuel PF, AM et AT", validePar: null },
  { pays: "CI", cle: "CNPS_PLANCHER", valeur: 75_000, unite: "MONTANT", debut: "2026-01-01", fin: null, reference: "CNPS : plancher = SMIG (75 000 F par mois) — à confirmer", validePar: null },

  // ─── Sénégal : pack EN PRÉPARATION (niveau COMPTABILITE, aucun calcul servi) ───
  // CGI (loi n° 2012-31) annoté à jour d'octobre 2025, loi n° 2025-17 comprise ;
  // IMF modifié par l'art. 28 de la LFR 2026, mise en vigueur par le décret n° 2026-2416
  // du 19/11/2026 ; IPRES et CSS : tableau du CLEISS au 01/01/2026. À faire valider.
  // Le nouveau CGI adopté en Conseil des ministres le 10/12/2026 n'est pas encore voté.
  { pays: "SN", cle: "TVA_TAUX_NORMAL", valeur: 0.18, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CGI Sénégal art. 369", validePar: null },
  { pays: "SN", cle: "TVA_TAUX_REDUIT", valeur: 0.1, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CGI Sénégal art. 369 (hébergement touristique agréé)", validePar: null },
  { pays: "SN", cle: "IS_TAUX", valeur: 0.3, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CGI Sénégal art. 36", validePar: null },
  { pays: "SN", cle: "IMPOT_MINIMUM_TAUX", valeur: 0.005, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CGI Sénégal art. 40 (CA HT)", validePar: null },
  { pays: "SN", cle: "IMPOT_MINIMUM_PLAFOND", valeur: 5_000_000, unite: "MONTANT", debut: "2026-01-01", fin: "2026-11-18", reference: "CGI Sénégal art. 40 (loi n° 2019-17), sans minimum", validePar: null },
  { pays: "SN", cle: "IMPOT_MINIMUM_PLANCHER_GRANDES_ENTREPRISES", valeur: 1_000_000, unite: "MONTANT", debut: "2026-11-19", fin: null, reference: "CGI Sénégal art. 40, LFR 2026 art. 28 (décret n° 2026-2416)", validePar: null },
  { pays: "SN", cle: "IMPOT_MINIMUM_PLAFOND_GRANDES_ENTREPRISES", valeur: 10_000_000, unite: "MONTANT", debut: "2026-11-19", fin: null, reference: "CGI Sénégal art. 40, LFR 2026 art. 28 (décret n° 2026-2416)", validePar: null },
  { pays: "SN", cle: "IMPOT_MINIMUM_PLANCHER_MOYENNES_ENTREPRISES", valeur: 500_000, unite: "MONTANT", debut: "2026-11-19", fin: null, reference: "CGI Sénégal art. 40, LFR 2026 art. 28 (décret n° 2026-2416)", validePar: null },
  { pays: "SN", cle: "IMPOT_MINIMUM_PLAFOND_MOYENNES_ENTREPRISES", valeur: 5_000_000, unite: "MONTANT", debut: "2026-11-19", fin: null, reference: "CGI Sénégal art. 40, LFR 2026 art. 28 (décret n° 2026-2416)", validePar: null },
  { pays: "SN", cle: "IMPOT_MINIMUM_PLANCHER_AUTRES", valeur: 250_000, unite: "MONTANT", debut: "2026-11-19", fin: null, reference: "CGI Sénégal art. 40, LFR 2026 art. 28 (Direction des services fiscaux)", validePar: null },
  { pays: "SN", cle: "IMPOT_MINIMUM_PLAFOND_AUTRES", valeur: 5_000_000, unite: "MONTANT", debut: "2026-11-19", fin: null, reference: "CGI Sénégal art. 40, LFR 2026 art. 28 (Direction des services fiscaux)", validePar: null },
  {
    pays: "SN", cle: "IR_BAREME_ANNUEL", unite: "BAREME_TAUX", debut: "2026-01-01", fin: null, reference: "CGI Sénégal art. 173-1 (loi n° 2022-19)", validePar: null,
    valeur: [
      { jusqua: 630_000, valeur: 0 },
      { jusqua: 1_500_000, valeur: 0.2 },
      { jusqua: 4_000_000, valeur: 0.3 },
      { jusqua: 8_000_000, valeur: 0.35 },
      { jusqua: 13_500_000, valeur: 0.37 },
      { jusqua: 50_000_000, valeur: 0.4 },
      { jusqua: null, valeur: 0.43 },
    ],
  },
  { pays: "SN", cle: "IR_ABATTEMENT_TAUX", valeur: 0.3, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CGI Sénégal art. 168-b et 182", validePar: null },
  { pays: "SN", cle: "IR_ABATTEMENT_PLAFOND_ANNUEL", valeur: 900_000, unite: "MONTANT", debut: "2026-01-01", fin: null, reference: "CGI Sénégal art. 168-b et 182", validePar: null },
  { pays: "SN", cle: "IR_PLAFOND_TAUX", valeur: 0.43, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CGI Sénégal art. 174-1 (impôt plafonné à 43 % du revenu imposable)", validePar: null },
  // Réduction pour charges de famille (art. 174-1) : lue par nombre de parts (borne « jusqu'à » = parts).
  {
    pays: "SN", cle: "IR_REDUCTION_FAMILLE_TAUX", unite: "BAREME_TAUX", debut: "2026-01-01", fin: null, reference: "CGI Sénégal art. 174-1", validePar: null,
    valeur: [
      { jusqua: 1, valeur: 0 }, { jusqua: 1.5, valeur: 0.1 }, { jusqua: 2, valeur: 0.15 }, { jusqua: 2.5, valeur: 0.2 }, { jusqua: 3, valeur: 0.25 },
      { jusqua: 3.5, valeur: 0.3 }, { jusqua: 4, valeur: 0.35 }, { jusqua: 4.5, valeur: 0.4 }, { jusqua: null, valeur: 0.45 },
    ],
  },
  {
    pays: "SN", cle: "IR_REDUCTION_FAMILLE_MINIMUM", unite: "BAREME_MONTANT", debut: "2026-01-01", fin: null, reference: "CGI Sénégal art. 174-1", validePar: null,
    valeur: [
      { jusqua: 1, valeur: 0 }, { jusqua: 1.5, valeur: 100_000 }, { jusqua: 2, valeur: 200_000 }, { jusqua: 2.5, valeur: 300_000 }, { jusqua: 3, valeur: 400_000 },
      { jusqua: 3.5, valeur: 500_000 }, { jusqua: 4, valeur: 600_000 }, { jusqua: 4.5, valeur: 700_000 }, { jusqua: null, valeur: 800_000 },
    ],
  },
  {
    pays: "SN", cle: "IR_REDUCTION_FAMILLE_MAXIMUM", unite: "BAREME_MONTANT", debut: "2026-01-01", fin: null, reference: "CGI Sénégal art. 174-1", validePar: null,
    valeur: [
      { jusqua: 1, valeur: 0 }, { jusqua: 1.5, valeur: 300_000 }, { jusqua: 2, valeur: 650_000 }, { jusqua: 2.5, valeur: 1_100_000 }, { jusqua: 3, valeur: 1_650_000 },
      { jusqua: 3.5, valeur: 2_030_000 }, { jusqua: 4, valeur: 2_490_000 }, { jusqua: 4.5, valeur: 2_755_000 }, { jusqua: null, valeur: 3_180_000 },
    ],
  },
  { pays: "SN", cle: "IR_PARTS_MAX", valeur: 5, unite: "NOMBRE", debut: "2026-01-01", fin: null, reference: "CGI Sénégal art. 174-4", validePar: null },
  {
    pays: "SN", cle: "TRIMF_BAREME_ANNUEL", unite: "BAREME_MONTANT", debut: "2026-01-01", fin: null, reference: "CGI Sénégal art. 282 (revenu brut annuel, par tranche)", validePar: null,
    valeur: [
      { jusqua: 599_999, valeur: 900 },
      { jusqua: 999_999, valeur: 3_600 },
      { jusqua: 1_999_999, valeur: 4_800 },
      { jusqua: 6_999_999, valeur: 12_000 },
      { jusqua: 11_999_999, valeur: 18_000 },
      { jusqua: null, valeur: 36_000 },
    ],
  },
  { pays: "SN", cle: "CFCE_TAUX", valeur: 0.03, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CGI Sénégal art. 267 (contribution forfaitaire à la charge des employeurs)", validePar: null },
  { pays: "SN", cle: "IPRES_GENERAL_SALARIALE", valeur: 0.056, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "IPRES régime général (CLEISS, 01/01/2026)", validePar: null },
  { pays: "SN", cle: "IPRES_GENERAL_PATRONALE", valeur: 0.084, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "IPRES régime général (CLEISS, 01/01/2026)", validePar: null },
  { pays: "SN", cle: "IPRES_GENERAL_PLAFOND", valeur: 432_000, unite: "MONTANT", debut: "2026-01-01", fin: null, reference: "IPRES régime général, plafond mensuel (CLEISS, 01/01/2026)", validePar: null },
  { pays: "SN", cle: "IPRES_CADRES_SALARIALE", valeur: 0.024, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "IPRES régime complémentaire cadres (CLEISS, 01/01/2026)", validePar: null },
  { pays: "SN", cle: "IPRES_CADRES_PATRONALE", valeur: 0.036, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "IPRES régime complémentaire cadres (CLEISS, 01/01/2026)", validePar: null },
  { pays: "SN", cle: "IPRES_CADRES_PLAFOND", valeur: 1_296_000, unite: "MONTANT", debut: "2026-01-01", fin: null, reference: "IPRES cadres : assiette entre 432 000 et 1 296 000 par mois (CLEISS)", validePar: null },
  { pays: "SN", cle: "CSS_PRESTATIONS_FAMILIALES", valeur: 0.07, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CSS (CLEISS, 01/01/2026)", validePar: null },
  { pays: "SN", cle: "CSS_ACCIDENT_TRAVAIL_MIN", valeur: 0.01, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CSS, accidents du travail 1, 3 ou 5 % (CLEISS)", validePar: null },
  { pays: "SN", cle: "CSS_ACCIDENT_TRAVAIL_MAX", valeur: 0.05, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CSS, accidents du travail 1, 3 ou 5 % (CLEISS)", validePar: null },
  { pays: "SN", cle: "CSS_PLAFOND", valeur: 63_000, unite: "MONTANT", debut: "2026-01-01", fin: null, reference: "CSS, plafond mensuel PF et AT (CLEISS, 01/01/2026)", validePar: null },

  // ─── Burkina Faso : pack EN PRÉPARATION (niveau COMPTABILITE, aucun calcul servi) ───
  // CGI (loi n° 058-2017/AN) version 2024 publiée par la DGI (dgi.bf/verification/CGI) ;
  // les exposés des motifs des LF 2025, LFR 2025 et LF 2026 ne modifient aucun de ces taux.
  // CNSS : page « Cotisations sociales » de cnssbf.org (décret n° 2023-0129, arrêté n° 2022-067).
  { pays: "BF", cle: "TVA_TAUX_NORMAL", valeur: 0.18, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CGI Burkina art. 317", validePar: null },
  { pays: "BF", cle: "TVA_TAUX_REDUIT", valeur: 0.1, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CGI Burkina art. 317 (hôtels et restaurants agréés ; étendu au transport par les LF et LFR 2025)", validePar: null },
  { pays: "BF", cle: "IS_TAUX", valeur: 0.275, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CGI Burkina art. 87", validePar: null },
  { pays: "BF", cle: "IMPOT_MINIMUM_TAUX", valeur: 0.005, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CGI Burkina art. 89 (CA HT arrondi aux 100 000 inférieurs)", validePar: null },
  { pays: "BF", cle: "IMPOT_MINIMUM_PLANCHER", valeur: 1_000_000, unite: "MONTANT", debut: "2026-01-01", fin: null, reference: "CGI Burkina art. 89 (réel normal)", validePar: null },
  { pays: "BF", cle: "IMPOT_MINIMUM_PLANCHER_SIMPLIFIE", valeur: 300_000, unite: "MONTANT", debut: "2026-01-01", fin: null, reference: "CGI Burkina art. 89 (réel simplifié)", validePar: null },
  { pays: "BF", cle: "IS_ACOMPTES_TAUX", valeur: 0.75, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CGI Burkina art. 91 (3 acomptes égaux sur 75 % de l'impôt de référence)", validePar: null },
  {
    pays: "BF", cle: "ITS_BAREME_MENSUEL", unite: "BAREME_TAUX", debut: "2026-01-01", fin: null, reference: "CGI Burkina art. 112 (IUTS)", validePar: null,
    valeur: [
      { jusqua: 30_000, valeur: 0 },
      { jusqua: 50_000, valeur: 0.121 },
      { jusqua: 80_000, valeur: 0.139 },
      { jusqua: 120_000, valeur: 0.157 },
      { jusqua: 170_000, valeur: 0.184 },
      { jusqua: 250_000, valeur: 0.217 },
      { jusqua: null, valeur: 0.25 },
    ],
  },
  { pays: "BF", cle: "IUTS_ABATTEMENT_TAUX", valeur: 0.25, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CGI Burkina art. 111 (du salaire de base)", validePar: null },
  { pays: "BF", cle: "IUTS_ABATTEMENT_TAUX_CADRES", valeur: 0.2, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CGI Burkina art. 111 (catégories supérieures P, A, B ou équivalentes)", validePar: null },
  { pays: "BF", cle: "IUTS_RETRAITE_DEDUCTIBLE_MAX", valeur: 0.08, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CGI Burkina art. 111 (retenues pour pension, dans la limite de 8 % du salaire de base)", validePar: null },
  { pays: "BF", cle: "IUTS_FRANCHISE_LOGEMENT_TAUX", valeur: 0.2, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CGI Burkina art. 106-1", validePar: null },
  { pays: "BF", cle: "IUTS_FRANCHISE_LOGEMENT_PLAFOND", valeur: 75_000, unite: "MONTANT", debut: "2026-01-01", fin: null, reference: "CGI Burkina art. 106-1", validePar: null },
  { pays: "BF", cle: "IUTS_FRANCHISE_FONCTION_TAUX", valeur: 0.05, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CGI Burkina art. 106-1", validePar: null },
  { pays: "BF", cle: "IUTS_FRANCHISE_FONCTION_PLAFOND", valeur: 50_000, unite: "MONTANT", debut: "2026-01-01", fin: null, reference: "CGI Burkina art. 106-1", validePar: null },
  { pays: "BF", cle: "IUTS_FRANCHISE_TRANSPORT_TAUX", valeur: 0.05, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CGI Burkina art. 106-1", validePar: null },
  { pays: "BF", cle: "IUTS_FRANCHISE_TRANSPORT_PLAFOND", valeur: 30_000, unite: "MONTANT", debut: "2026-01-01", fin: null, reference: "CGI Burkina art. 106-1", validePar: null },
  {
    pays: "BF", cle: "IUTS_REDUCTION_FAMILLE", unite: "BAREME_TAUX", debut: "2026-01-01", fin: null, reference: "CGI Burkina art. 113 (lue par nombre de charges, à partir d'une)", validePar: null,
    valeur: [
      { jusqua: 1, valeur: 0.08 },
      { jusqua: 2, valeur: 0.1 },
      { jusqua: 3, valeur: 0.12 },
      { jusqua: null, valeur: 0.14 },
    ],
  },
  { pays: "BF", cle: "TPA_TAUX", valeur: 0.03, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CGI Burkina art. 229 (taxe patronale et d'apprentissage)", validePar: null },
  { pays: "BF", cle: "CNSS_PENSION_SALARIALE", valeur: 0.055, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CNSS Burkina, décret n° 2023-0129 (cnssbf.org)", validePar: null },
  { pays: "BF", cle: "CNSS_PENSION_PATRONALE", valeur: 0.085, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CNSS Burkina, décret n° 2023-0129 (cnssbf.org)", validePar: null },
  { pays: "BF", cle: "CNSS_PRESTATIONS_FAMILIALES", valeur: 0.06, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CNSS Burkina, décret n° 2023-0129 (cnssbf.org)", validePar: null },
  { pays: "BF", cle: "CNSS_RISQUES_PROFESSIONNELS", valeur: 0.015, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CNSS Burkina, décret n° 2023-0129 (cnssbf.org)", validePar: null },
  { pays: "BF", cle: "CNSS_PLAFOND", valeur: 800_000, unite: "MONTANT", debut: "2026-01-01", fin: null, reference: "CNSS Burkina, arrêté n° 2022-067 (plafond mensuel)", validePar: null },

  // ─── Mali : pack EN PRÉPARATION (niveau COMPTABILITE, aucun calcul servi) ───
  // CGI Mali (loi n° 06-067, version DGI à jour du 02/08/2017). La DGI ne publie pas de version plus récente :
  // les lois de finances 2018 à 2026 et les ordonnances de 2025 restent à vérifier.
  // INPS et AMO : tableau du CLEISS au 01/01/2025 (aucune page officielle de l'INPS lisible).
  { pays: "ML", cle: "TVA_TAUX_NORMAL", valeur: 0.18, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CGI Mali (loi n° 06-067, version DGI à jour du 02/08/2017) art. 229", validePar: null },
  { pays: "ML", cle: "TVA_TAUX_REDUIT", valeur: 0.05, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CGI Mali (loi n° 06-067, version DGI à jour du 02/08/2017) art. 229 (produits de la liste D)", validePar: null },
  { pays: "ML", cle: "IS_TAUX", valeur: 0.3, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CGI Mali (loi n° 06-067, version DGI à jour du 02/08/2017) art. 85 (base arrondie au millier inférieur)", validePar: null },
  { pays: "ML", cle: "IMPOT_MINIMUM_TAUX", valeur: 0.01, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CGI Mali (loi n° 06-067, version DGI à jour du 02/08/2017) art. 86 (CA HT arrondi au millier inférieur)", validePar: null },
  { pays: "ML", cle: "IS_ACOMPTES_TAUX", valeur: 0.75, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "LPF Mali art. 278 et 280 (3 acomptes du quart de la dernière imposition)", validePar: null },
  {
    pays: "ML", cle: "ITS_BAREME_ANNUEL", unite: "BAREME_TAUX", debut: "2026-01-01", fin: null, reference: "CGI Mali (loi n° 06-067, version DGI à jour du 02/08/2017) art. 10 (loi n° 2016-10)", validePar: null,
    valeur: [
      { jusqua: 330_000, valeur: 0 },
      { jusqua: 578_400, valeur: 0.05 },
      { jusqua: 1_176_400, valeur: 0.12 },
      { jusqua: 1_789_733, valeur: 0.18 },
      { jusqua: 2_384_195, valeur: 0.26 },
      { jusqua: 3_494_130, valeur: 0.31 },
      { jusqua: null, valeur: 0.37 },
    ],
  },
  { pays: "ML", cle: "ITS_AVANTAGES_NATURE_TAUX", valeur: 0.5, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CGI Mali (loi n° 06-067, version DGI à jour du 02/08/2017) art. 4 (avantages en nature retenus pour moitié)", validePar: null },
  { pays: "ML", cle: "ITS_RETRAITE_DEDUCTIBLE_MAX", valeur: 0.04, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CGI Mali (loi n° 06-067, version DGI à jour du 02/08/2017) art. 7-a (retenues pour retraite, au plus 4 % du brut)", validePar: null },
  { pays: "ML", cle: "ITS_REDUCTION_MARIE", valeur: 0.1, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CGI Mali (loi n° 06-067, version DGI à jour du 02/08/2017) art. 11", validePar: null },
  { pays: "ML", cle: "ITS_REDUCTION_PAR_ENFANT", valeur: 0.025, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CGI Mali (loi n° 06-067, version DGI à jour du 02/08/2017) art. 11", validePar: null },
  { pays: "ML", cle: "ITS_ENFANTS_MAX", valeur: 10, unite: "NOMBRE", debut: "2026-01-01", fin: null, reference: "CGI Mali (loi n° 06-067, version DGI à jour du 02/08/2017) art. 11 et 12", validePar: null },
  { pays: "ML", cle: "ITS_REDUCTION_POINTS", valeur: 0.02, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CGI Mali (loi n° 06-067, version DGI à jour du 02/08/2017) art. 12-A et 12-B (loi n° 2008-002)", validePar: null },
  { pays: "ML", cle: "CONTRIBUTION_FORFAITAIRE_EMPLOYEURS_TAUX", valeur: 0.035, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CGI Mali (loi n° 06-067, version DGI à jour du 02/08/2017) art. 160", validePar: null },
  { pays: "ML", cle: "TAXE_FPC_TAUX", valeur: 0.02, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CGI Mali (loi n° 06-067, version DGI à jour du 02/08/2017) art. 184 (taxe de formation professionnelle)", validePar: null },
  { pays: "ML", cle: "TAXE_EMPLOI_JEUNES_TAUX", valeur: 0.02, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CGI Mali (loi n° 06-067, version DGI à jour du 02/08/2017) art. 185-B", validePar: null },
  { pays: "ML", cle: "TAXE_LOGEMENT_TAUX", valeur: 0.01, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "Loi n° 85-35, art. 2 (reproduite dans le CGI)", validePar: null },
  { pays: "ML", cle: "INPS_RETRAITE_SALARIALE", valeur: 0.036, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CLEISS, cotisations au Mali au 01/01/2025 (vieillesse, invalidité, décès)", validePar: null },
  { pays: "ML", cle: "INPS_RETRAITE_PATRONALE", valeur: 0.054, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CLEISS, cotisations au Mali au 01/01/2025 (vieillesse, invalidité, décès)", validePar: null },
  { pays: "ML", cle: "INPS_AMO_SALARIALE", valeur: 0.0306, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CLEISS, cotisations au Mali au 01/01/2025 (AMO)", validePar: null },
  { pays: "ML", cle: "INPS_AMO_PATRONALE", valeur: 0.035, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CLEISS, cotisations au Mali au 01/01/2025 (AMO)", validePar: null },
  { pays: "ML", cle: "INPS_PRESTATIONS_FAMILIALES", valeur: 0.08, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CLEISS, cotisations au Mali au 01/01/2025 (prestations familiales et maternité)", validePar: null },
  { pays: "ML", cle: "INPS_ACCIDENT_TRAVAIL_MIN", valeur: 0.01, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CLEISS, cotisations au Mali au 01/01/2025", validePar: null },
  { pays: "ML", cle: "INPS_ACCIDENT_TRAVAIL_MAX", valeur: 0.04, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CLEISS, cotisations au Mali au 01/01/2025", validePar: null },

  // ─── Niger : pack EN PRÉPARATION (niveau COMPTABILITE, aucun calcul servi) ───
  // CGI Niger 2026 (DGI, à jour de l'ordonnance n° 2025-44 portant LF 2026), publié sur impots.ne.
  // CNSS : tableau du CLEISS au 01/01/2024 (la page de la CNSS ne donne pas les taux).
  { pays: "NE", cle: "TVA_TAUX_NORMAL", valeur: 0.19, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CGI Niger 2026 (DGI, à jour de l'ordonnance n° 2025-44 portant LF 2026) art. 336-1", validePar: null },
  { pays: "NE", cle: "TVA_TAUX_REDUIT", valeur: 0.1, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CGI Niger 2026 (DGI, à jour de l'ordonnance n° 2025-44 portant LF 2026) art. 336-2-a (transport terrestre, hébergement et restauration)", validePar: null },
  { pays: "NE", cle: "IS_TAUX", valeur: 0.3, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CGI Niger 2026 (DGI, à jour de l'ordonnance n° 2025-44 portant LF 2026) art. 58-1 (base arrondie au millier inférieur)", validePar: null },
  { pays: "NE", cle: "IS_TAUX_REDUIT", valeur: 0.26, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CGI Niger 2026 (DGI, à jour de l'ordonnance n° 2025-44 portant LF 2026) art. 58-2 (industries manufacturières, presse agréée, enseignement, santé)", validePar: null },
  { pays: "NE", cle: "IMPOT_MINIMUM_TAUX", valeur: 0.0175, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CGI Niger 2026 (DGI, à jour de l'ordonnance n° 2025-44 portant LF 2026) art. 62-d (CA HT, produits accessoires compris)", validePar: null },
  { pays: "NE", cle: "IMPOT_MINIMUM_TAUX_INDUSTRIE", valeur: 0.0075, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CGI Niger 2026 (DGI, à jour de l'ordonnance n° 2025-44 portant LF 2026) art. 62-a (entreprises industrielles)", validePar: null },
  { pays: "NE", cle: "IS_ACOMPTES_TAUX", valeur: 0.6, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CGI Niger 2026 (DGI, à jour de l'ordonnance n° 2025-44 portant LF 2026) art. 67 (3 acomptes de 20 % de l'impôt de l'exercice précédent)", validePar: null },
  { pays: "NE", cle: "ITS_RETRAITE_DEDUCTIBLE_MAX", valeur: 0.06, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CGI Niger 2026 (DGI, à jour de l'ordonnance n° 2025-44 portant LF 2026) art. 143-a (au plus 6 % de la rémunération principale brute)", validePar: null },
  { pays: "NE", cle: "ITS_ABATTEMENT_FRAIS_PRO", valeur: 0.13, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CGI Niger 2026 (DGI, à jour de l'ordonnance n° 2025-44 portant LF 2026) art. 143-d", validePar: null },
  {
    pays: "NE", cle: "ITS_ABATTEMENT_FAMILLE", unite: "BAREME_TAUX", debut: "2026-01-01", fin: null, reference: "CGI Niger 2026 (DGI, à jour de l'ordonnance n° 2025-44 portant LF 2026) art. 148 et 149 (lu par nombre de charges, à partir d'une, 7 au plus)", validePar: null,
    valeur: [
      { jusqua: 1, valeur: 0.07 },
      { jusqua: 2, valeur: 0.12 },
      { jusqua: 3, valeur: 0.17 },
      { jusqua: 4, valeur: 0.22 },
      { jusqua: 5, valeur: 0.25 },
      { jusqua: 6, valeur: 0.27 },
      { jusqua: null, valeur: 0.3 },
    ],
  },
  {
    pays: "NE", cle: "ITS_BAREME_MENSUEL", unite: "BAREME_TAUX", debut: "2026-01-01", fin: null, reference: "CGI Niger 2026 (DGI, à jour de l'ordonnance n° 2025-44 portant LF 2026) art. 150 (modifié par l'ordonnance n° 2025-44)", validePar: null,
    valeur: [
      { jusqua: 25_000, valeur: 0.01 },
      { jusqua: 50_000, valeur: 0.02 },
      { jusqua: 100_000, valeur: 0.06 },
      { jusqua: 150_000, valeur: 0.13 },
      { jusqua: 300_000, valeur: 0.25 },
      { jusqua: 400_000, valeur: 0.3 },
      { jusqua: 700_000, valeur: 0.32 },
      { jusqua: 1_000_000, valeur: 0.34 },
      { jusqua: null, valeur: 0.35 },
    ],
  },
  { pays: "NE", cle: "TAXE_APPRENTISSAGE_TAUX", valeur: 0.03, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CGI Niger 2026 (DGI, à jour de l'ordonnance n° 2025-44 portant LF 2026) art. 242", validePar: null },
  { pays: "NE", cle: "CNSS_PENSION_SALARIALE", valeur: 0.0525, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CLEISS, cotisations au Niger au 01/01/2024 (vieillesse, invalidité, survivants)", validePar: null },
  { pays: "NE", cle: "CNSS_PENSION_PATRONALE", valeur: 0.0625, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CLEISS, cotisations au Niger au 01/01/2024 (vieillesse, invalidité, survivants)", validePar: null },
  { pays: "NE", cle: "CNSS_PRESTATIONS_FAMILIALES", valeur: 0.084, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CLEISS, cotisations au Niger au 01/01/2024 (prestations familiales et maternité)", validePar: null },
  { pays: "NE", cle: "CNSS_RISQUES_PROFESSIONNELS", valeur: 0.0175, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CLEISS, cotisations au Niger au 01/01/2024", validePar: null },
  { pays: "NE", cle: "ANPE_TAUX", valeur: 0.01, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CLEISS, cotisations au Niger au 01/01/2024 (Agence nationale pour la promotion de l'emploi)", validePar: null },
  { pays: "NE", cle: "CNSS_PLAFOND", valeur: 500_000, unite: "MONTANT", debut: "2026-01-01", fin: null, reference: "CLEISS, cotisations au Niger au 01/01/2024 (plafond mensuel, toutes branches)", validePar: null },

  // ─── Guinée-Bissau : pack EN PRÉPARATION (niveau COMPTABILITE, aucun calcul servi) ───
  // Codes publiés par la DGCI sur kontaktu.mef.gw (rubrique Legislação). Le site n'a pas de
  // version consolidée plus récente que 2022 : les lois de finances 2023 à 2026 sont à vérifier.
  { pays: "GW", cle: "TVA_TAUX_NORMAL", valeur: 0.19, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "Lei nº 4/2022, Código do IVA (GW, BO nº 8 du 25/02/2022, appliqué depuis le 01/01/2025) art. 18-1-b", validePar: null },
  { pays: "GW", cle: "TVA_TAUX_REDUIT", valeur: 0.1, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "Lei nº 4/2022, Código do IVA (GW, BO nº 8 du 25/02/2022, appliqué depuis le 01/01/2025) art. 18-1-a (biens et services de l'annexe I)", validePar: null },
  { pays: "GW", cle: "IS_TAUX", valeur: 0.25, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "Código da Contribuição Industrial (GW, à jour de la Lei nº 1/2022, publié par la DGCI sur kontaktu.mef.gw) art. 49-1 (Lei nº 8/2020)", validePar: null },
  { pays: "GW", cle: "IMPOT_MINIMUM_TAUX", valeur: 0.01, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "Código da Contribuição Industrial (GW, à jour de la Lei nº 1/2022, publié par la DGCI sur kontaktu.mef.gw) art. 49-3 et 49-4 (1 % du volume d'affaires annuel)", validePar: null },
  { pays: "GW", cle: "DERRAMA_TAUX", valeur: 0.02, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "Código da Contribuição Industrial (GW, à jour de la Lei nº 1/2022, publié par la DGCI sur kontaktu.mef.gw) art. 49-A (Lei nº 1/2021, sur le bénéfice imposable)", validePar: null },
  { pays: "GW", cle: "IS_ACOMPTES_TAUX", valeur: 1, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "Código da Contribuição Industrial (GW, à jour de la Lei nº 1/2022, publié par la DGCI sur kontaktu.mef.gw) art. 51 (4 paiements de 25 % de la dernière contribution liquidée)", validePar: null },
  {
    pays: "GW", cle: "ITS_BAREME_MENSUEL", unite: "BAREME_TAUX", debut: "2026-01-01", fin: null, reference: "Código do Imposto Profissional (GW) art. 27-1, barème de la Lei nº 1/2021, publié par la DGCI (taux appliqué au revenu entier, puis parcelle à abattre)", validePar: null,
    valeur: [
      { jusqua: 41_667, valeur: 0.01 },
      { jusqua: 83_333, valeur: 0.06 },
      { jusqua: 208_333, valeur: 0.08 },
      { jusqua: 300_000, valeur: 0.1 },
      { jusqua: 400_500, valeur: 0.12 },
      { jusqua: 750_000, valeur: 0.14 },
      { jusqua: 1_100_000, valeur: 0.16 },
      { jusqua: 1_500_000, valeur: 0.18 },
      { jusqua: null, valeur: 0.2 },
    ],
  },
  {
    pays: "GW", cle: "IP_PARCELLE_A_ABATTRE", unite: "BAREME_MONTANT", debut: "2026-01-01", fin: null, reference: "Código do Imposto Profissional (GW) art. 27-1, barème de la Lei nº 1/2021, publié par la DGCI (colonne P.A.M., mensuelle)", validePar: null,
    valeur: [
      { jusqua: 41_667, valeur: 0 },
      { jusqua: 83_333, valeur: 2_083 },
      { jusqua: 208_333, valeur: 3_750 },
      { jusqua: 300_000, valeur: 7_917 },
      { jusqua: 400_500, valeur: 13_917 },
      { jusqua: 750_000, valeur: 37_947 },
      { jusqua: 1_100_000, valeur: 52_947 },
      { jusqua: 1_500_000, valeur: 74_947 },
      { jusqua: null, valeur: 104_947 },
    ],
  },
  { pays: "GW", cle: "INSS_SALARIALE", valeur: 0.08, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "Instruções DECIRF (DGCI, IS nº 20/DGCI/2021) : sécurité sociale = brut payé × 8 %", validePar: null },
  { pays: "GW", cle: "INSS_PATRONALE", valeur: 0.14, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "OIT, protection sociale en Guinée-Bissau (22 % dont 14 % employeur) ; FMI, Selected Issues 2025", validePar: null },

  // ─── Cameroun : pack EN PRÉPARATION (niveau COMPTABILITE, aucun calcul servi) ───
  // CGI Cameroun 2026 (DGI, à jour de la loi n° 2025/012 portant LF 2026), publié sur impots.cm. CNPS : tableau du CLEISS au 01/01/2024.
  { pays: "CM", cle: "TVA_TAUX_NORMAL", valeur: 0.175, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CGI Cameroun 2026 (DGI, à jour de la loi n° 2025/012 portant LF 2026) art. 142-1-a (hors centimes additionnels)", validePar: null },
  { pays: "CM", cle: "TVA_TAUX_REDUIT", valeur: 0.1, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CGI Cameroun 2026 (DGI, à jour de la loi n° 2025/012 portant LF 2026) art. 142-1-a et 142-4", validePar: null },
  { pays: "CM", cle: "CENTIMES_ADDITIONNELS_TAUX", valeur: 0.1, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CGI Cameroun 2026 (DGI, à jour de la loi n° 2025/012 portant LF 2026) art. C 83-1 (IRPP, IS, TVA) et art. 71", validePar: null },
  { pays: "CM", cle: "IS_TAUX", valeur: 0.3, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CGI Cameroun 2026 (DGI, à jour de la loi n° 2025/012 portant LF 2026) art. 17-1 (bénéfice arrondi au millier inférieur)", validePar: null },
  { pays: "CM", cle: "IS_TAUX_REDUIT", valeur: 0.25, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CGI Cameroun 2026 (DGI, à jour de la loi n° 2025/012 portant LF 2026) art. 17 bis", validePar: null },
  { pays: "CM", cle: "IS_SEUIL_TAUX_REDUIT", valeur: 3_000_000_000, unite: "MONTANT", debut: "2026-01-01", fin: null, reference: "CGI Cameroun 2026 (DGI, à jour de la loi n° 2025/012 portant LF 2026) art. 17 bis (chiffre d'affaires égal ou inférieur)", validePar: null },
  { pays: "CM", cle: "IMPOT_MINIMUM_TAUX", valeur: 0.02, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CGI Cameroun 2026 (DGI, à jour de la loi n° 2025/012 portant LF 2026) art. 22-2 et 23 (CA de l'exercice précédent, arrondi au millier inférieur)", validePar: null },
  { pays: "CM", cle: "IMPOT_MINIMUM_TAUX_SIMPLIFIE", valeur: 0.05, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CGI Cameroun 2026 (DGI, à jour de la loi n° 2025/012 portant LF 2026) art. 22-2 (régime simplifié)", validePar: null },
  {
    pays: "CM", cle: "ITS_BAREME_ANNUEL", unite: "BAREME_TAUX", debut: "2026-01-01", fin: null, reference: "CGI Cameroun 2026 (DGI, à jour de la loi n° 2025/012 portant LF 2026) art. 69-1", validePar: null,
    valeur: [
      { jusqua: 2_000_000, valeur: 0.1 },
      { jusqua: 3_000_000, valeur: 0.15 },
      { jusqua: 5_000_000, valeur: 0.25 },
      { jusqua: null, valeur: 0.35 },
    ],
  },
  { pays: "CM", cle: "ITS_ABATTEMENT_FRAIS_PRO", valeur: 0.3, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CGI Cameroun 2026 (DGI, à jour de la loi n° 2025/012 portant LF 2026) art. 34", validePar: null },
  { pays: "CM", cle: "ITS_FRAIS_PRO_PLAFOND_ANNUEL", valeur: 4_800_000, unite: "MONTANT", debut: "2026-01-01", fin: null, reference: "CGI Cameroun 2026 (DGI, à jour de la loi n° 2025/012 portant LF 2026) art. 34", validePar: null },
  { pays: "CM", cle: "IRPP_ABATTEMENT_ANNUEL", valeur: 500_000, unite: "MONTANT", debut: "2026-01-01", fin: null, reference: "CGI Cameroun 2026 (DGI, à jour de la loi n° 2025/012 portant LF 2026) art. 29", validePar: null },
  { pays: "CM", cle: "IRPP_SEUIL_EXONERATION", valeur: 62_000, unite: "MONTANT", debut: "2026-01-01", fin: null, reference: "CGI Cameroun 2026 (DGI, à jour de la loi n° 2025/012 portant LF 2026) art. 81 (pas de retenue sous 62 000 de brut mensuel)", validePar: null },
  { pays: "CM", cle: "CFC_SALARIALE", valeur: 0.01, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "loi n° 77/10 modifiée (Crédit Foncier et FNE), reproduite au CGI Cameroun 2026 (DGI, à jour de la loi n° 2025/012 portant LF 2026), art. 6-1 (base au millier inférieur)", validePar: null },
  { pays: "CM", cle: "CFC_PATRONALE", valeur: 0.015, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "loi n° 77/10 modifiée (Crédit Foncier et FNE), reproduite au CGI Cameroun 2026 (DGI, à jour de la loi n° 2025/012 portant LF 2026), art. 6-1", validePar: null },
  { pays: "CM", cle: "FNE_TAUX", valeur: 0.01, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "loi n° 77/10 modifiée (Crédit Foncier et FNE), reproduite au CGI Cameroun 2026 (DGI, à jour de la loi n° 2025/012 portant LF 2026), art. 6-2", validePar: null },
  {
    pays: "CM", cle: "TDL_BAREME_ANNUEL", unite: "BAREME_MONTANT", debut: "2026-01-01", fin: null, reference: "CGI Cameroun 2026 (DGI, à jour de la loi n° 2025/012 portant LF 2026) art. C 86 (montant annuel selon le salaire de base mensuel)", validePar: null,
    valeur: [
      { jusqua: 61_999, valeur: 0 },
      { jusqua: 75_000, valeur: 3_000 },
      { jusqua: 100_000, valeur: 6_000 },
      { jusqua: 125_000, valeur: 9_000 },
      { jusqua: 150_000, valeur: 12_000 },
      { jusqua: 200_000, valeur: 15_000 },
      { jusqua: 250_000, valeur: 18_000 },
      { jusqua: 300_000, valeur: 24_000 },
      { jusqua: 500_000, valeur: 27_000 },
      { jusqua: null, valeur: 30_000 },
    ],
  },
  {
    pays: "CM", cle: "RAV_BAREME_MENSUEL", unite: "BAREME_MONTANT", debut: "2026-01-01", fin: null, reference: "CGI Cameroun 2026 (DGI, à jour de la loi n° 2025/012 portant LF 2026), loi sur la redevance audiovisuelle art. 3-5 (salaire brut mensuel)", validePar: null,
    valeur: [
      { jusqua: 50_000, valeur: 0 },
      { jusqua: 100_000, valeur: 750 },
      { jusqua: 200_000, valeur: 1_950 },
      { jusqua: 300_000, valeur: 3_250 },
      { jusqua: 400_000, valeur: 4_550 },
      { jusqua: 500_000, valeur: 5_850 },
      { jusqua: 600_000, valeur: 7_150 },
      { jusqua: 700_000, valeur: 8_450 },
      { jusqua: 800_000, valeur: 9_750 },
      { jusqua: 900_000, valeur: 11_050 },
      { jusqua: 1_000_000, valeur: 12_350 },
      { jusqua: null, valeur: 13_000 },
    ],
  },
  { pays: "CM", cle: "CNPS_RETRAITE_SALARIALE", valeur: 0.042, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CLEISS, cotisations au Cameroun au 01/01/2024 (assurance pension)", validePar: null },
  { pays: "CM", cle: "CNPS_RETRAITE_PATRONALE", valeur: 0.042, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CLEISS, cotisations au Cameroun au 01/01/2024 (assurance pension)", validePar: null },
  { pays: "CM", cle: "CNPS_PRESTATIONS_FAMILIALES", valeur: 0.07, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CLEISS, cotisations au Cameroun au 01/01/2024 (régime général)", validePar: null },
  { pays: "CM", cle: "CNPS_PF_ENSEIGNEMENT_PRIVE", valeur: 0.037, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CLEISS, cotisations au Cameroun au 01/01/2024 (personnel de l'enseignement privé)", validePar: null },
  { pays: "CM", cle: "CNPS_AT_GROUPE_A", valeur: 0.0175, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CLEISS, cotisations au Cameroun au 01/01/2024 (accidents du travail, risque faible, sur la totalité du salaire)", validePar: null },
  { pays: "CM", cle: "CNPS_AT_GROUPE_B", valeur: 0.025, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CLEISS, cotisations au Cameroun au 01/01/2024 (accidents du travail, risque moyen)", validePar: null },
  { pays: "CM", cle: "CNPS_AT_GROUPE_C", valeur: 0.05, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CLEISS, cotisations au Cameroun au 01/01/2024 (accidents du travail, risque élevé)", validePar: null },
  { pays: "CM", cle: "CNPS_PLAFOND", valeur: 750_000, unite: "MONTANT", debut: "2026-01-01", fin: null, reference: "CLEISS, cotisations au Cameroun au 01/01/2024 (plafond mensuel, pension et prestations familiales)", validePar: null },

  // ─── Gabon : pack EN PRÉPARATION (niveau COMPTABILITE, aucun calcul servi) ───
  // CGI Gabon 2025 (édition DGI, dgi.ga), vérifié contre la LF 2026 (JO n° 96 quater du 30/12/2025) et la loi n° 002/2026 du 17/07/2026 portant LFR 2026.
  // Cotisations : tableau du CLEISS au 01/01/2026.
  { pays: "GA", cle: "TVA_TAUX_NORMAL", valeur: 0.18, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CGI Gabon 2025 (édition DGI, dgi.ga) art. 221, maintenu par la loi n° 002/2026 du 17/07/2026 portant LFR 2026", validePar: null },
  { pays: "GA", cle: "TVA_TAUX_REDUIT", valeur: 0.1, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CGI Gabon 2025 (édition DGI, dgi.ga) art. 221, liste réduite par la loi n° 002/2026 du 17/07/2026 portant LFR 2026", validePar: null },
  { pays: "GA", cle: "IS_TAUX", valeur: 0.3, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CGI Gabon 2025 (édition DGI, dgi.ga) art. 16 (bénéfice arrondi au millier inférieur)", validePar: null },
  { pays: "GA", cle: "IMPOT_MINIMUM_TAUX", valeur: 0.01, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CGI Gabon 2025 (édition DGI, dgi.ga) art. 24 et 25 (CA global arrondi au millier inférieur)", validePar: null },
  { pays: "GA", cle: "IMPOT_MINIMUM_PLANCHER_PERCEPTION", valeur: 500_000, unite: "MONTANT", debut: "2026-01-01", fin: null, reference: "CGI Gabon 2025 (édition DGI, dgi.ga) art. 24 (minimum de perception)", validePar: null },
  { pays: "GA", cle: "IS_ACOMPTE_PREMIER_FRACTION", valeur: 0.25, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CGI Gabon 2025 (édition DGI, dgi.ga) art. 21 (premier acompte : le quart de l'impôt de l'année précédente)", validePar: null },
  { pays: "GA", cle: "IS_ACOMPTE_SECOND_DIVISEUR", valeur: 3, unite: "NOMBRE", debut: "2026-01-01", fin: null, reference: "CGI Gabon 2025 (édition DGI, dgi.ga) art. 21 (second acompte : le tiers)", validePar: null },
  {
    pays: "GA", cle: "ITS_BAREME_ANNUEL", unite: "BAREME_TAUX", debut: "2026-01-01", fin: null, reference: "CGI Gabon 2025 (édition DGI, dgi.ga) art. 174 (par part, forme progressive équivalente)", validePar: null,
    valeur: [
      { jusqua: 1_500_000, valeur: 0 },
      { jusqua: 1_920_000, valeur: 0.05 },
      { jusqua: 2_700_000, valeur: 0.1 },
      { jusqua: 3_600_000, valeur: 0.15 },
      { jusqua: 5_160_000, valeur: 0.2 },
      { jusqua: 7_500_000, valeur: 0.25 },
      { jusqua: 11_000_000, valeur: 0.3 },
      { jusqua: null, valeur: 0.35 },
    ],
  },
  { pays: "GA", cle: "ITS_ABATTEMENT_FRAIS_PRO", valeur: 0.2, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CGI Gabon 2025 (édition DGI, dgi.ga) art. 94", validePar: null },
  { pays: "GA", cle: "IRPP_FRAIS_PRO_PLAFOND_ANNUEL", valeur: 10_000_000, unite: "MONTANT", debut: "2026-01-01", fin: null, reference: "CGI Gabon 2025 (édition DGI, dgi.ga) art. 94", validePar: null },
  { pays: "GA", cle: "IRPP_ENFANTS_MAX", valeur: 6, unite: "NOMBRE", debut: "2026-01-01", fin: null, reference: "CGI Gabon 2025 (édition DGI, dgi.ga) art. 170 (demi-part par enfant, six enfants au plus)", validePar: null },
  { pays: "GA", cle: "TCS_TAUX", valeur: 0.05, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CGI Gabon 2025 (édition DGI, dgi.ga) art. 349", validePar: null },
  { pays: "GA", cle: "TCS_FRANCHISE_MENSUELLE", valeur: 150_000, unite: "MONTANT", debut: "2026-01-01", fin: null, reference: "CGI Gabon 2025 (édition DGI, dgi.ga) art. 347 (part du revenu net exonérée)", validePar: null },
  { pays: "GA", cle: "FNH_TAUX", valeur: 0.02, unite: "TAUX", debut: "2026-01-01", fin: "2026-07-16", reference: "CGI Gabon 2025 (édition DGI, dgi.ga) art. 403 (dans la limite du plafond CNSS)", validePar: null },
  { pays: "GA", cle: "FNH_TAUX", valeur: 0.03, unite: "TAUX", debut: "2026-07-17", fin: null, reference: "loi n° 002/2026 du 17/07/2026 portant LFR 2026, art. 403 nouveau (date d'effet à confirmer)", validePar: null },
  { pays: "GA", cle: "CNSS_PENSION_SALARIALE", valeur: 0.05, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CLEISS, cotisations au Gabon au 01/01/2026 (pensions)", validePar: null },
  { pays: "GA", cle: "CNSS_PENSION_PATRONALE", valeur: 0.11, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CLEISS, cotisations au Gabon au 01/01/2026 (pensions)", validePar: null },
  { pays: "GA", cle: "CNSS_PRESTATIONS_FAMILIALES", valeur: 0.05, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CLEISS, cotisations au Gabon au 01/01/2026", validePar: null },
  { pays: "GA", cle: "CNSS_ACCIDENT_TRAVAIL", valeur: 0.02, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CLEISS, cotisations au Gabon au 01/01/2026", validePar: null },
  { pays: "GA", cle: "CNSS_PLAFOND", valeur: 1_500_000, unite: "MONTANT", debut: "2026-01-01", fin: null, reference: "CLEISS, cotisations au Gabon au 01/01/2026 (plafond mensuel CNSS)", validePar: null },
  { pays: "GA", cle: "CNAMGS_SALARIALE", valeur: 0.02, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CLEISS, cotisations au Gabon au 01/01/2026 (assurance maladie)", validePar: null },
  { pays: "GA", cle: "CNAMGS_PATRONALE", valeur: 0.041, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CLEISS, cotisations au Gabon au 01/01/2026 (assurance maladie)", validePar: null },
  { pays: "GA", cle: "CNAMGS_PLAFOND", valeur: 2_500_000, unite: "MONTANT", debut: "2026-01-01", fin: null, reference: "CLEISS, cotisations au Gabon au 01/01/2026 (plafond mensuel CNAMGS)", validePar: null },

  // ─── Congo : pack EN PRÉPARATION (niveau COMPTABILITE, aucun calcul servi) ───
  // loi n° 42-2025 du 31/12/2025 portant LF 2026 (JO spécial n° 3-2026) : transposition de la directive CEMAC n° 0119/25 (IS, ITS) ; CGI tome 1 (finances.gouv.cg, 2021) pour la TVA.
  // TUS : PwC Tax Summaries (revu le 07/08/2026) faute de texte officiel lu. Cotisations : CLEISS 2023.
  { pays: "CG", cle: "TVA_TAUX_NORMAL", valeur: 0.18, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CGI Congo tome 1 art. 17 ; loi n° 42-2025 du 31/12/2025 portant LF 2026 (JO spécial n° 3-2026) (mentions des factures)", validePar: null },
  { pays: "CG", cle: "CENTIMES_ADDITIONNELS_TAUX", valeur: 0.05, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "loi n° 42-2025 du 31/12/2025 portant LF 2026 (JO spécial n° 3-2026) (centimes additionnels à la TVA : 5 % du montant de la TVA, taux cumulé 18,9 %)", validePar: null },
  { pays: "CG", cle: "IS_TAUX", valeur: 0.28, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "loi n° 42-2025 du 31/12/2025 portant LF 2026 (JO spécial n° 3-2026), CGI modifié art. 86 A (bénéfice arrondi au millier inférieur)", validePar: null },
  { pays: "CG", cle: "IS_TAUX_REDUIT", valeur: 0.25, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "loi n° 42-2025 du 31/12/2025 portant LF 2026 (JO spécial n° 3-2026), CGI modifié art. 86 A (microfinance, enseignement privé organisé en société)", validePar: null },
  { pays: "CG", cle: "IMPOT_MINIMUM_TAUX", valeur: 0.01, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "loi n° 42-2025 du 31/12/2025 portant LF 2026 (JO spécial n° 3-2026), CGI modifié art. 86 C (minimum de perception : 1 % des produits d'exploitation, financiers et HAO)", validePar: null },
  { pays: "CG", cle: "IMPOT_MINIMUM_NOMBRE_ACOMPTES", valeur: 4, unite: "NOMBRE", debut: "2026-01-01", fin: null, reference: "loi n° 42-2025 du 31/12/2025 portant LF 2026 (JO spécial n° 3-2026), CGI modifié art. 86 C (15 mars, 15 juin, 15 septembre, 15 décembre)", validePar: null },
  { pays: "CG", cle: "ITS_ABATTEMENT_FRAIS_PRO", valeur: 0.2, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "loi n° 42-2025 du 31/12/2025 portant LF 2026 (JO spécial n° 3-2026), CGI modifié art. 116 (après la part salariale de retraite)", validePar: null },
  {
    pays: "CG", cle: "ITS_BAREME_ANNUEL", unite: "BAREME_TAUX", debut: "2026-01-01", fin: null, reference: "loi n° 42-2025 du 31/12/2025 portant LF 2026 (JO spécial n° 3-2026), CGI modifié art. 116 G (par part ; forfait de 1 200 sur la première tranche, paramètre séparé)", validePar: null,
    valeur: [
      { jusqua: 615_000, valeur: 0 },
      { jusqua: 1_500_000, valeur: 0.1 },
      { jusqua: 3_500_000, valeur: 0.15 },
      { jusqua: 5_000_000, valeur: 0.2 },
      { jusqua: null, valeur: 0.3 },
    ],
  },
  { pays: "CG", cle: "ITS_FORFAIT_PREMIERE_TRANCHE", valeur: 1_200, unite: "MONTANT", debut: "2026-01-01", fin: null, reference: "loi n° 42-2025 du 31/12/2025 portant LF 2026 (JO spécial n° 3-2026), CGI modifié art. 116 G (fraction de 0 à 615 000)", validePar: null },
  { pays: "CG", cle: "ITS_IMPOT_MINIMUM_ANNUEL", valeur: 1_200, unite: "MONTANT", debut: "2026-01-01", fin: null, reference: "loi n° 42-2025 du 31/12/2025 portant LF 2026 (JO spécial n° 3-2026), CGI modifié art. 116 G 2) (salaire brut inférieur au SMIG)", validePar: null },
  { pays: "CG", cle: "IR_PARTS_MAX", valeur: 6.5, unite: "NOMBRE", debut: "2026-01-01", fin: null, reference: "loi n° 42-2025 du 31/12/2025 portant LF 2026 (JO spécial n° 3-2026), CGI modifié art. 116 B", validePar: null },
  { pays: "CG", cle: "SMIG_MENSUEL", valeur: 50_400, unite: "MONTANT", debut: "2026-01-01", fin: null, reference: "décret n° 2008-942 du 31/12/2008, cité par le CLEISS", validePar: null },
  { pays: "CG", cle: "TUS_TAUX", valeur: 0.075, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "PwC Tax Summaries Congo, revu le 07/08/2026 (taxe unique sur le salaire brut) ; répartition modifiée par la loi n° 42-2025 du 31/12/2025 portant LF 2026 (JO spécial n° 3-2026)", validePar: null },
  { pays: "CG", cle: "CNSS_PENSION_SALARIALE", valeur: 0.04, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CLEISS, cotisations au Congo au 01/01/2023 (aucun barème 2026 trouvé)", validePar: null },
  { pays: "CG", cle: "CNSS_PENSION_PATRONALE", valeur: 0.08, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CLEISS, cotisations au Congo au 01/01/2023 (aucun barème 2026 trouvé)", validePar: null },
  { pays: "CG", cle: "CNSS_PLAFOND", valeur: 1_200_000, unite: "MONTANT", debut: "2026-01-01", fin: null, reference: "CLEISS, cotisations au Congo au 01/01/2023 (aucun barème 2026 trouvé) (plafond mensuel des pensions)", validePar: null },
  { pays: "CG", cle: "CNSS_PRESTATIONS_FAMILIALES", valeur: 0.1003, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CLEISS, cotisations au Congo au 01/01/2023 (aucun barème 2026 trouvé)", validePar: null },
  { pays: "CG", cle: "CNSS_ACCIDENT_TRAVAIL", valeur: 0.0225, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CLEISS, cotisations au Congo au 01/01/2023 (aucun barème 2026 trouvé)", validePar: null },
  { pays: "CG", cle: "CNSS_PF_AT_PLAFOND", valeur: 600_000, unite: "MONTANT", debut: "2026-01-01", fin: null, reference: "CLEISS, cotisations au Congo au 01/01/2023 (aucun barème 2026 trouvé) (plafond mensuel des prestations familiales et accidents du travail)", validePar: null },
  { pays: "CG", cle: "CAMU_SALARIALE", valeur: 0.0227, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CLEISS, cotisations au Congo au 01/01/2023 (aucun barème 2026 trouvé) (soins de santé, RAMU)", validePar: null },
  { pays: "CG", cle: "CAMU_PATRONALE", valeur: 0.0455, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CLEISS, cotisations au Congo au 01/01/2023 (aucun barème 2026 trouvé) (soins de santé, RAMU)", validePar: null },
  { pays: "CG", cle: "CAMU_PLAFOND", valeur: 600_000, unite: "MONTANT", debut: "2026-01-01", fin: null, reference: "CLEISS, cotisations au Congo au 01/01/2023 (aucun barème 2026 trouvé) (soins de santé, RAMU)", validePar: null },
  // Tchad (en préparation)
  { pays: "TD", cle: "TVA_TAUX_NORMAL", valeur: 0.175, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CGI Tchad édition 2026 (DGI, intègre la LF 2026), art. 238 I 1° (art. 32 LF 2026)", validePar: null },
  { pays: "TD", cle: "TVA_TAUX_REDUIT", valeur: 0.09, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CGI Tchad édition 2026 (DGI, intègre la LF 2026), art. 238 I 2° (sucre, huile, savon, textile, fer à béton, agroalimentaire local, hôtellerie-restauration)", validePar: null },
  { pays: "TD", cle: "CENTIMES_ADDITIONNELS_TAUX", valeur: 0.1, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CGI Tchad édition 2026 (DGI, intègre la LF 2026), art. 14 LF 2024 modifié par l'art. 34 LF 2025 (10 % du principal de la TVA, au profit des provinces et communes)", validePar: null },
  { pays: "TD", cle: "IS_TAUX", valeur: 0.3, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CGI Tchad édition 2026 (DGI, intègre la LF 2026), art. 143 (art. 3 LF 2024)", validePar: null },
  { pays: "TD", cle: "IS_TAUX_REDUIT", valeur: 0.25, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CGI Tchad édition 2026 (DGI, intègre la LF 2026), art. 144 (art. 4 LF 2024) (secteur industriel et de l'énergie)", validePar: null },
  { pays: "TD", cle: "IS_ARRONDI_BASE", valeur: 20_000, unite: "MONTANT", debut: "2026-01-01", fin: null, reference: "CGI Tchad édition 2026 (DGI, intègre la LF 2026), art. 143 (toute fraction du bénéfice imposable inférieure à 20 000 F est négligée)", validePar: null },
  { pays: "TD", cle: "IMPOT_MINIMUM_TAUX", valeur: 0.02, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CGI Tchad édition 2026 (DGI, intègre la LF 2026), art. 151 (art. 5 LF 2024) (minimum fiscal : 2 % du chiffre d'affaires HT mensuel, produits divers compris)", validePar: null },
  { pays: "TD", cle: "IMPOT_MINIMUM_NOMBRE_ACOMPTES", valeur: 12, unite: "NOMBRE", debut: "2026-01-01", fin: null, reference: "CGI Tchad édition 2026 (DGI, intègre la LF 2026), art. 151 I et 842 (versement avant le 15 du mois suivant, réel normal)", validePar: null },
  {
    pays: "TD", cle: "IRPP_BAREME_ANNUEL", unite: "BAREME_TAUX", debut: "2026-01-01", fin: null, reference: "CGI Tchad édition 2026 (DGI, intègre la LF 2026), art. 1 IV ; loi n° 008/AN/SENAT/2025 portant LF 2026, art. 3 (revenus du travail, revenu net annuel)", validePar: null,
    valeur: [
      { jusqua: 800_000, valeur: 0 },
      { jusqua: 6_000_000, valeur: 0.105 },
      { jusqua: 7_500_000, valeur: 0.15 },
      { jusqua: 9_000_000, valeur: 0.2 },
      { jusqua: 12_000_000, valeur: 0.25 },
      { jusqua: null, valeur: 0.3 },
    ],
  },
  { pays: "TD", cle: "TAXE_FORFAITAIRE_TAUX", valeur: 0.075, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CGI Tchad édition 2026 (DGI, intègre la LF 2026), art. 190 (montant brut des salaires et avantages en nature)", validePar: null },
  { pays: "TD", cle: "TAXE_APPRENTISSAGE_TAUX", valeur: 0.012, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CGI Tchad édition 2026 (DGI, intègre la LF 2026), art. 178 (12 pour mille)", validePar: null },
  { pays: "TD", cle: "CNSS_SALARIALE", valeur: 0.035, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CNPS Tchad, part salariale : africarrieres.com, « Charges sociales et impôts employeur au Tchad – Guide 2026 », qui cite les décrets n° 1634 à 1636/PR/PM/MFPT/2009 (aucun texte officiel lu)", validePar: null },
  { pays: "TD", cle: "CNSS_PATRONALE", valeur: 0.165, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CNPS Tchad, part patronale toutes branches : africarrieres.com, « Charges sociales et impôts employeur au Tchad – Guide 2026 », qui cite les décrets n° 1634 à 1636/PR/PM/MFPT/2009 (aucun texte officiel lu)", validePar: null },
  { pays: "TD", cle: "CNSS_PLAFOND", valeur: 500_000, unite: "MONTANT", debut: "2026-01-01", fin: null, reference: "CNPS Tchad, plafond mensuel (décret n° 1137/PR/PM/MFPT/SG/DTSS/07 du 28/12/2007 cité par africarrieres.com, aucun texte officiel lu)", validePar: null },
  // Centrafrique (en préparation)
  { pays: "CF", cle: "TVA_TAUX_NORMAL", valeur: 0.19, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CGI RCA 2017 mis à jour 2023 (DGID, finances.gouv.cf), art. 257 réécrit par la LF 2024 (taux général)", validePar: null },
  { pays: "CF", cle: "TVA_TAUX_REDUIT", valeur: 0.05, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CGI RCA 2017 mis à jour 2023 (DGID, finances.gouv.cf), art. 257 réécrit par la LF 2024 (viandes et poissons locaux, lait, pain, légumes, fruits, livres, etc.)", validePar: null },
  { pays: "CF", cle: "IS_TAUX", valeur: 0.3, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CGI RCA 2017 mis à jour 2023 (DGID, finances.gouv.cf), art. 133 (20 % pour les activités agricoles, non traité)", validePar: null },
  { pays: "CF", cle: "IMPOT_MINIMUM_TAUX", valeur: 0.0185, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CGI RCA 2017 mis à jour 2023 (DGID, finances.gouv.cf), art. 133 bis (chiffre d'affaires global et produits divers HT, arrondi au millier inférieur ; 0,3 % pour l'agriculture)", validePar: null },
  { pays: "CF", cle: "IMPOT_MINIMUM_PLANCHER", valeur: 1_850_000, unite: "MONTANT", debut: "2026-01-01", fin: null, reference: "CGI RCA 2017 mis à jour 2023 (DGID, finances.gouv.cf), art. 133 bis 2) (300 000 pour l'agriculture)", validePar: null },
  { pays: "CF", cle: "IMPOT_MINIMUM_NOMBRE_ACOMPTES", valeur: 3, unite: "NOMBRE", debut: "2026-01-01", fin: null, reference: "CGI RCA 2017 mis à jour 2023 (DGID, finances.gouv.cf), art. 140 (réel normal : trois acomptes du tiers de l'impôt de l'année précédente, 15 février, 15 juin, 15 octobre)", validePar: null },
  {
    pays: "CF", cle: "IRPP_BAREME_ANNUEL", unite: "BAREME_TAUX", debut: "2026-01-01", fin: null, reference: "CGI RCA 2017 mis à jour 2023 (DGID, finances.gouv.cf), art. 86 (salariés, revenu net annuel)", validePar: null,
    valeur: [
      { jusqua: 378_000, valeur: 0 },
      { jusqua: 1_680_000, valeur: 0.08 },
      { jusqua: 3_360_000, valeur: 0.15 },
      { jusqua: 5_040_000, valeur: 0.28 },
      { jusqua: null, valeur: 0.4 },
    ],
  },
  { pays: "CF", cle: "IRPP_ABATTEMENT_FRAIS_PRO", valeur: 0.3, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CGI RCA 2017 mis à jour 2023 (DGID, finances.gouv.cf), art. 38 et 86 (frais professionnels forfaitaires)", validePar: null },
  { pays: "CF", cle: "CONTRIBUTION_DEVELOPPEMENT_SOCIAL_TAUX", valeur: 0.1, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CGI RCA 2017 mis à jour 2023 (DGID, finances.gouv.cf), art. 239 et 243 (rétributions brutes, avantages en nature compris, à la charge de l'employeur)", validePar: null },
  { pays: "CF", cle: "CNSS_PENSION_SALARIALE", valeur: 0.03, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CNSS RCA, page « Les cotisations sociales » (cnssrca.org, lue le 18/12/2026) (part ouvrière, pensions de vieillesse)", validePar: null },
  { pays: "CF", cle: "CNSS_PENSION_PATRONALE", valeur: 0.04, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CNSS RCA, page « Les cotisations sociales » (cnssrca.org, lue le 18/12/2026) (pensions de vieillesse)", validePar: null },
  { pays: "CF", cle: "CNSS_PRESTATIONS_FAMILIALES", valeur: 0.12, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CNSS RCA, page « Les cotisations sociales » (cnssrca.org, lue le 18/12/2026) (prestations familiales et maternité)", validePar: null },
  { pays: "CF", cle: "CNSS_RISQUES_PROFESSIONNELS", valeur: 0.03, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "CNSS RCA, page « Les cotisations sociales » (cnssrca.org, lue le 18/12/2026) (accidents du travail et maladies professionnelles)", validePar: null },
  // Guinée équatoriale (en préparation)
  { pays: "GQ", cle: "TVA_TAUX_NORMAL", valeur: 0.15, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "Ley n° 1/2024, de 19 de noviembre, General Tributaria (BOE de Guinée équatoriale), art. 155-2 ; formulaire IVA régimen real (minhacienda-gob.com)", validePar: null },
  { pays: "GQ", cle: "TVA_TAUX_REDUIT", valeur: 0.05, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "Ley n° 1/2024, de 19 de noviembre, General Tributaria (BOE de Guinée équatoriale), art. 155-3 (produits de première nécessité listés)", validePar: null },
  { pays: "GQ", cle: "IS_TAUX", valeur: 0.25, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "Ley n° 1/2024, de 19 de noviembre, General Tributaria (BOE de Guinée équatoriale), art. 75-2", validePar: null },
  { pays: "GQ", cle: "IMPOT_MINIMUM_TAUX", valeur: 0.015, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "Ley n° 1/2024, de 19 de noviembre, General Tributaria (BOE de Guinée équatoriale), art. 75-3 (Cuota Mínima Fiscal, volume des recettes ; sans plancher ; pas pour les sociétés nouvelles, art. 75-4)", validePar: null },
  { pays: "GQ", cle: "IMPOT_MINIMUM_NOMBRE_ACOMPTES", valeur: 2, unite: "NOMBRE", debut: "2026-01-01", fin: null, reference: "Ley n° 1/2024, de 19 de noviembre, General Tributaria (BOE de Guinée équatoriale), art. 80-2 (15 juillet et 15 janvier, 1,5 % des recettes de chaque semestre)", validePar: null },
  {
    pays: "GQ", cle: "IRPP_BAREME_ANNUEL", unite: "BAREME_TAUX", debut: "2026-01-01", fin: null, reference: "Ley n° 1/2024, de 19 de noviembre, General Tributaria (BOE de Guinée équatoriale), art. 130-1 (Impuesto sobre Sueldos y Salarios, revenu net annuel)", validePar: null,
    valeur: [
      { jusqua: 1_400_000, valeur: 0 },
      { jusqua: 5_000_000, valeur: 0.1 },
      { jusqua: 12_500_000, valeur: 0.15 },
      { jusqua: 20_000_000, valeur: 0.2 },
      { jusqua: null, valeur: 0.25 },
    ],
  },
  { pays: "GQ", cle: "CNSS_SALARIALE", valeur: 0.045, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "INSESO, part salariale. PwC Worldwide Tax Summaries, « Equatorial Guinea, Corporate, Other taxes » (source secondaire ; aucun texte officiel lu)", validePar: null },
  { pays: "GQ", cle: "CNSS_PATRONALE", valeur: 0.215, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "INSESO, part patronale. PwC Worldwide Tax Summaries, « Equatorial Guinea, Corporate, Other taxes » (source secondaire ; aucun texte officiel lu)", validePar: null },
  { pays: "GQ", cle: "FONDS_PROTECTION_TRAVAILLEUR_SALARIAL", valeur: 0.005, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "Fondo de Protección al Trabajador, part salariale (déductible de l'ISS, Ley n° 1/2024, de 19 de noviembre, General Tributaria (BOE de Guinée équatoriale), art. 129-3). PwC Worldwide Tax Summaries, « Equatorial Guinea, Corporate, Other taxes » (source secondaire ; aucun texte officiel lu) ; PwC l'assoit sur le salaire net", validePar: null },
  { pays: "GQ", cle: "FONDS_PROTECTION_TRAVAILLEUR_PATRONAL", valeur: 0.01, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "Fondo de Protección al Trabajador, part patronale. PwC Worldwide Tax Summaries, « Equatorial Guinea, Corporate, Other taxes » (source secondaire ; aucun texte officiel lu)", validePar: null },
];

export class ParametreIndisponible extends Error {}

/** Valeur en vigueur à une date ; erreur si le pays n'a pas de calculs ou si la valeur manque. */
export function parametre(pays: string, cle: CleParametre, date: string, source: ReadonlyArray<ParametreDate> = PARAMETRES): ParametreDate {
  const code = pays.toUpperCase();
  if (!calculsFiscauxAutorises(code)) {
    throw new ParametreIndisponible(`Pas de calcul fiscal pour ${code} : pack pays non validé`);
  }
  return chercher(code, cle, date, source);
}

/**
 * Valeur en vigueur pour un pays dont le pack est EN PRÉPARATION (pas encore au
 * niveau CALCULS). Réservé aux tests des moteurs en préparation : aucune route
 * ni aucun écran ne doit l'appeler.
 */
export function parametreEnPreparation(pays: string, cle: CleParametre, date: string, source: ReadonlyArray<ParametreDate> = PARAMETRES): ParametreDate {
  return chercher(pays.toUpperCase(), cle, date, source);
}

function chercher(code: string, cle: CleParametre, date: string, source: ReadonlyArray<ParametreDate>): ParametreDate {
  const trouves = source.filter((p) => p.pays === code && p.cle === cle && p.debut <= date && (p.fin === null || date <= p.fin));
  if (trouves.length === 0) throw new ParametreIndisponible(`${cle} non renseigné pour ${code} au ${date}`);
  if (trouves.length > 1) throw new ParametreIndisponible(`${cle} a plusieurs valeurs pour ${code} au ${date}`);
  return trouves[0];
}

/** Bornes croissantes, dernière tranche sans limite, valeurs positives (taux ≤ 1). */
export function controlerBareme(tranches: Tranche[], taux: boolean): string[] {
  const e: string[] = [];
  if (tranches.length === 0) return ["barème vide"];
  if (tranches[tranches.length - 1].jusqua !== null) e.push("la dernière tranche doit être sans limite");
  let precedente = 0;
  tranches.forEach((t, i) => {
    if (i < tranches.length - 1) {
      if (t.jusqua === null) e.push(`tranche ${i + 1} sans limite avant la dernière`);
      else if (t.jusqua <= precedente) e.push(`tranche ${i + 1} : bornes non croissantes`);
      else precedente = t.jusqua;
    }
    if (!(t.valeur >= 0) || (taux && t.valeur > 1)) e.push(`tranche ${i + 1} : valeur invalide`);
  });
  return e;
}

/** Valeur numérique (taux, montant ou nombre) en vigueur à une date. */
export function parametreNombre(pays: string, cle: CleParametre, date: string, source: ReadonlyArray<ParametreDate> = PARAMETRES): number {
  const v = parametre(pays, cle, date, source).valeur;
  if (typeof v !== "number") throw new ParametreIndisponible(`${cle} est un barème, pas une valeur simple`);
  return v;
}

/** Barème à tranches en vigueur à une date. */
export function parametreBareme(pays: string, cle: CleParametre, date: string, source: ReadonlyArray<ParametreDate> = PARAMETRES): Tranche[] {
  const v = parametre(pays, cle, date, source).valeur;
  if (!Array.isArray(v)) throw new ParametreIndisponible(`${cle} n'est pas un barème`);
  return v;
}

/** Lecture des paramètres d'un pays, injectée dans son moteur. */
export type LecteurParametres = {
  pays: string;
  nombre(cle: CleParametre, date: string): number;
  bareme(cle: CleParametre, date: string): Tranche[];
};

/**
 * Lecteur des paramètres d'un pays. Par défaut il refuse un pays qui n'est pas au
 * niveau CALCULS ; `preparation: true` lève ce contrôle pour tester un moteur
 * en préparation, jamais en production.
 */
export function lecteurParametres(pays: string, options: { preparation?: boolean; source?: ReadonlyArray<ParametreDate> } = {}): LecteurParametres {
  const code = pays.toUpperCase();
  const source = options.source ?? PARAMETRES;
  const lire = options.preparation ? parametreEnPreparation : parametre;
  return {
    pays: code,
    nombre(cle, date) {
      const v = lire(code, cle, date, source).valeur;
      if (typeof v !== "number") throw new ParametreIndisponible(`${cle} est un barème, pas une valeur simple`);
      return v;
    },
    bareme(cle, date) {
      const v = lire(code, cle, date, source).valeur;
      if (!Array.isArray(v)) throw new ParametreIndisponible(`${cle} n'est pas un barème`);
      return v;
    },
  };
}

/** Barème progressif : chaque tranche est taxée à son taux. */
export function appliquerBaremeProgressif(tranches: Tranche[], base: number): number {
  let impot = 0;
  let bas = 0;
  for (const t of tranches) {
    const haut = t.jusqua ?? Infinity;
    if (base > bas) impot += (Math.min(base, haut) - bas) * t.valeur;
    bas = haut;
  }
  return impot;
}

/** Valeur de la tranche où tombe `montant` (barème par tranche, non progressif). */
export function valeurTranche(tranches: Tranche[], montant: number): number {
  const t = tranches.find((x) => x.jusqua === null || montant <= x.jusqua);
  if (!t) throw new ParametreIndisponible("barème sans tranche finale");
  return t.valeur;
}

/** Contrôle d'un jeu de paramètres : pas de chevauchement de périodes, taux entre 0 et 1, dates cohérentes. */
export function controlerParametres(source: ReadonlyArray<ParametreDate> = PARAMETRES): string[] {
  const erreurs: string[] = [];
  const date = /^\d{4}-\d{2}-\d{2}$/;
  for (const p of source) {
    const id = `${p.pays}/${p.cle}/${p.debut}`;
    if (!date.test(p.debut) || (p.fin !== null && !date.test(p.fin))) erreurs.push(`${id} : date invalide`);
    if (p.fin !== null && p.fin < p.debut) erreurs.push(`${id} : fin avant début`);
    const estBareme = p.unite === "BAREME_TAUX" || p.unite === "BAREME_MONTANT";
    if (estBareme !== Array.isArray(p.valeur)) {
      erreurs.push(`${id} : valeur incompatible avec l'unité ${p.unite}`);
      continue;
    }
    if (Array.isArray(p.valeur)) {
      erreurs.push(...controlerBareme(p.valeur, p.unite === "BAREME_TAUX").map((e) => `${id} : ${e}`));
      continue;
    }
    if (p.unite === "TAUX" && !(p.valeur >= 0 && p.valeur <= 1)) erreurs.push(`${id} : taux hors de 0–1`);
    if ((p.unite === "MONTANT" || p.unite === "NOMBRE") && !(p.valeur >= 0)) erreurs.push(`${id} : valeur négative`);
  }
  for (let i = 0; i < source.length; i++) {
    for (let j = i + 1; j < source.length; j++) {
      const a = source[i];
      const b = source[j];
      if (a.pays !== b.pays || a.cle !== b.cle) continue;
      const finA = a.fin ?? "9999-12-31";
      const finB = b.fin ?? "9999-12-31";
      if (a.debut <= finB && b.debut <= finA) erreurs.push(`${a.pays}/${a.cle} : périodes qui se chevauchent (${a.debut} et ${b.debut})`);
    }
  }
  return erreurs;
}
