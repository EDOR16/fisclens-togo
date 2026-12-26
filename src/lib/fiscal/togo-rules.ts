/**
 * MOTEUR FISCAL ET SOCIAL DE LA RÉPUBLIQUE TOGOLAISE (CGI Togo / LPF / CNSS / AMU)
 * ─────────────────────────────────────────────────────────────────────────────
 * Source officielle de référence :
 * OFFICE TOGOLAIS DES RECETTES (OTR) — COMMISSARIAT DES IMPÔTS
 * LIVRE PRATIQUE DU CGI ET DU LPF — ÉDITION 2026
 * 
 * Tous les impôts, droits, taxes, retenues à la source, prélèvements et régimes
 * sont indexés avec leurs références exactes d'articles CGI et LPF.
 *
 * Les taux de TVA, d'IS, de MFP et de cotisations sociales sont lus dans les
 * paramètres datés du pack pays (src/lib/pays/parametres.ts), à la date
 * `dateEffet` (AAAA-MM-JJ, défaut : aujourd'hui).
 */

import { calculerPenaliteRetard } from "@/lib/fiscal/sanctions-lpf";
import { parametreBareme, parametreNombre, valeurTranche, type CleParametre, type Tranche } from "@/lib/pays/parametres";

/** Date du jour au format AAAA-MM-JJ. */
const aujourdhui = () => new Date().toISOString().slice(0, 10);

/** Valeur d'un paramètre du Togo en vigueur à la date donnée. */
export function parametreTogo(cle: CleParametre, dateEffet?: string): number {
  return parametreNombre("TG", cle, dateEffet ?? aujourdhui());
}

/** Barème à tranches du Togo en vigueur à la date donnée. */
export function baremeTogo(cle: CleParametre, dateEffet?: string): Tranche[] {
  return parametreBareme("TG", cle, dateEffet ?? aujourdhui());
}

const fcfa = (n: number) => n.toLocaleString("fr-FR").replace(/\u202f|\u00a0/g, " ");

/** Barème IRPP annuel au format { min, max, taux, label } à partir des paramètres datés. */
export function baremeIrppAnnuel(dateEffet?: string) {
  let min = 0;
  return baremeTogo("IRPP_BAREME_ANNUEL", dateEffet).map((t) => {
    const max = t.jusqua ?? Infinity;
    const pct = `${Math.round(t.valeur * 10_000) / 100}%`;
    const label =
      max === Infinity
        ? `Au-delà de ${fcfa(min)} FCFA : ${pct}`
        : `${min === 0 ? "0" : fcfa(min + 1)} à ${fcfa(max)} FCFA : ${t.valeur === 0 ? "Exonéré" : pct}`;
    const tranche = { min, max, taux: t.valeur, label };
    min = max;
    return tranche;
  });
}

/** Barème IRPP mensuel : bornes annuelles divisées par 12 et arrondies. */
export function baremeIrppMensuel(dateEffet?: string) {
  return baremeIrppAnnuel(dateEffet).map((t) => ({
    min: Math.round(t.min / 12),
    max: t.max === Infinity ? Infinity : Math.round(t.max / 12),
    taux: t.taux,
  }));
}

/** Arrondi à 6 décimales : évite 0.22499999999999998 pour 0,175 + 0,05. */
const arrondiTaux = (x: number) => Math.round(x * 1e6) / 1e6;

// ═════════════════════════════════════════════════════════════════════════════
// 1. IMPÔTS DIRECTS
// ═════════════════════════════════════════════════════════════════════════════

// ─── 1.1 IRPP (Impôt sur le Revenu des Personnes Physiques) ───────────────────
// CGI art. 74 : Barème progressif officiel 2026 (8 tranches)
/** Barèmes en vigueur aujourd'hui (affichage). Les calculs passent par baremeIrppMensuel(dateEffet). */
export const BAREME_IRPP_ANNUEL = baremeIrppAnnuel();
export const BAREME_IRPP_MENSUEL = baremeIrppMensuel();

// Taux de cotisations sociales Togo 2026 — CONFIRMÉS
// Sources : CNSS Togo (cnss.tg) + CLEISS (cleiss.fr/docs/cotisations/togo.html)
//   CNSS patronale  : 17.50% = 3% Prestations Familiales
//                            + 2% Risques Professionnels
//                            + 12.50% Pension de Vieillesse
//   CNSS ouvrière   :  4.00% = Pension de Vieillesse
//   AMU patronale   :  5.00% (Décret 2023-096/PR, INAM)
//   AMU salariale   :  5.00%
//   Total salarial  :  9.00%
//   Total patronal  : 22.50%
export function tauxSociauxTogo(dateEffet?: string) {
  const CNSS_SALARIALE = parametreTogo("CNSS_SALARIALE", dateEffet);
  const CNSS_PATRONALE = parametreTogo("CNSS_PATRONALE", dateEffet);
  const AMU_SALARIALE = parametreTogo("AMU_SALARIALE", dateEffet);
  const AMU_PATRONALE = parametreTogo("AMU_PATRONALE", dateEffet);
  return {
    CNSS_SALARIALE,
    CNSS_PATRONALE,
    AMU_SALARIALE,
    AMU_PATRONALE,
    TOTAL_SALARIAL: arrondiTaux(CNSS_SALARIALE + AMU_SALARIALE),
    TOTAL_PATRONAL: arrondiTaux(CNSS_PATRONALE + AMU_PATRONALE),
  };
}

/** Taux en vigueur aujourd'hui (affichage). Les calculs passent par tauxSociauxTogo(dateEffet). */
export const TAUX_SOCIAUX_TOGO = tauxSociauxTogo();

export type PayrollCalculationInput = {
  salaireBrut: number;
  /** Date des paramètres à appliquer (AAAA-MM-JJ), défaut : aujourd'hui. */
  dateEffet?: string;
  avantagesEnNature?: number;
  nombreChargesFamille?: number; // CGI art. 72-73 : 10 000 FCFA/pers/mois déduits du revenu, max 6
};

export type PayrollCalculationResult = {
  salaireBrut: number;
  cnssSalariale: number;
  cnssPatronale: number;
  amuSalariale: number;
  amuPatronale: number;
  totalRetenueSalariale: number; // 9%
  totalChargePatronale: number;  // 22.5%
  coutTotalEmployeur: number;
  brutApresCotisations: number;
  abattementFraisPro: number;    // 28% sur fraction ≤ 10M FCFA/an (CGI art. 26)
  reductionChargeFamille: number; // déduite du revenu, avant le barème (CGI art. 72-73)
  baseImposableIrpp: number;
  irppNet: number;
  netAPayer: number;
};

export function calculateTogoPayroll(input: PayrollCalculationInput): PayrollCalculationResult {
  const { salaireBrut } = input;
  const taux = tauxSociauxTogo(input.dateEffet);
  const cnssSalariale = Math.round(salaireBrut * taux.CNSS_SALARIALE);
  const amuSalariale = Math.round(salaireBrut * taux.AMU_SALARIALE);
  const totalRetenueSalariale = cnssSalariale + amuSalariale;

  const cnssPatronale = Math.round(salaireBrut * taux.CNSS_PATRONALE);
  const amuPatronale = Math.round(salaireBrut * taux.AMU_PATRONALE);
  const totalChargePatronale = cnssPatronale + amuPatronale;
  const coutTotalEmployeur = salaireBrut + totalChargePatronale;

  const brutApresCotisations = salaireBrut - totalRetenueSalariale;
  // CGI art. 26 : 28 % « sur la fraction du revenu n'excédant pas 10 000 000 F ».
  // Le plafond porte sur le revenu, pas sur la déduction (2 800 000 F par an au plus).
  const revenuPlafonne = Math.min(brutApresCotisations, parametreTogo("IRPP_ABATTEMENT_PLAFOND_ANNUEL", input.dateEffet) / 12);
  const abattementFraisPro = Math.round(revenuPlafonne * parametreTogo("IRPP_ABATTEMENT_FRAIS_PRO", input.dateEffet));

  // CGI art. 72-73 : « avant le calcul de l'impôt », le revenu net est réduit de
  // 10 000 F par personne à charge et par mois. C'est le revenu qui baisse, pas l'impôt.
  const charges = Math.min(input.nombreChargesFamille || 0, parametreTogo("IRPP_CHARGES_MAX", input.dateEffet));
  const reductionChargeFamille = charges * parametreTogo("IRPP_REDUCTION_PAR_CHARGE_MENSUELLE", input.dateEffet);
  const baseImposableIrpp = Math.max(0, Math.floor((brutApresCotisations - abattementFraisPro - reductionChargeFamille) / 1000) * 1000);

  let irppNet = 0;
  for (const t of baremeIrppMensuel(input.dateEffet)) {
    if (baseImposableIrpp > t.min) {
      const taxable = Math.min(baseImposableIrpp, t.max) - t.min;
      irppNet += taxable * t.taux;
    }
  }
  irppNet = Math.round(irppNet);
  const netAPayer = salaireBrut - totalRetenueSalariale - irppNet;

  return {
    salaireBrut,
    cnssSalariale,
    cnssPatronale,
    amuSalariale,
    amuPatronale,
    totalRetenueSalariale,
    totalChargePatronale,
    coutTotalEmployeur,
    brutApresCotisations,
    abattementFraisPro,
    reductionChargeFamille,
    baseImposableIrpp,
    irppNet,
    netAPayer,
  };
}

// ─── 1.2 IS (Impôt sur les Sociétés) & IMF ────────────────────────────────────
// CGI art. 92, 113 (IS 27%), art. 120 (MFP 1%, plancher 20 000 FCFA)
export type IsCalculationInput = {
  chiffreAffairesHt: number;
  totalProduits: number;
  totalCharges: number;
  reintegrationsFiscales?: number;
  deductionsFiscales?: number;
  impotExercicePrecedent?: number;
  /** Date des paramètres à appliquer (AAAA-MM-JJ), défaut : aujourd'hui. */
  dateEffet?: string;
};

export type IsCalculationResult = {
  chiffreAffairesHt: number;
  resultatComptable: number;
  reintegrations: number;
  deductions: number;
  resultatFiscal: number;
  tauxIs: number;
  isTheorique: number;
  tauxMfp: number;
  mfpTheorique: number;
  impotRetenu: "IS" | "MFP";
  impotExigible: number;
  acompte1: number;
  acompte2: number;
  acompte3: number;
  acompte4: number;
};

export function calculateTogoIS(input: IsCalculationInput): IsCalculationResult {
  const resultatComptable = input.totalProduits - input.totalCharges;
  const reintegrations = input.reintegrationsFiscales || 0;
  const deductions = input.deductionsFiscales || 0;
  const resultatFiscal = Math.max(0, resultatComptable + reintegrations - deductions);

  const tauxIs = parametreTogo("IS_TAUX", input.dateEffet); // CGI art. 113
  const isTheorique = Math.floor((resultatFiscal * tauxIs) / 1000) * 1000;

  const tauxMfp = parametreTogo("MFP_TAUX", input.dateEffet); // CGI art. 120 (% du CA HT)
  const mfpMinimum = parametreTogo("MFP_MINIMUM", input.dateEffet);
  const mfpTheorique = Math.max(mfpMinimum, Math.round(input.chiffreAffairesHt * tauxMfp));

  const impotRetenu = isTheorique >= mfpTheorique ? "IS" : "MFP";
  const impotExigible = Math.max(isTheorique, mfpTheorique);

  const baseAcompte = input.impotExercicePrecedent ?? impotExigible;
  const acompteUnitaire = Math.floor(baseAcompte / 4 / 1000) * 1000;

  return {
    chiffreAffairesHt: input.chiffreAffairesHt,
    resultatComptable,
    reintegrations,
    deductions,
    resultatFiscal,
    tauxIs: arrondiTaux(tauxIs * 100),
    isTheorique,
    tauxMfp: arrondiTaux(tauxMfp * 100),
    mfpTheorique,
    impotRetenu,
    impotExigible,
    acompte1: acompteUnitaire,
    acompte2: acompteUnitaire,
    acompte3: acompteUnitaire,
    acompte4: acompteUnitaire,
  };
}

// ─── 1.3 TPV (Taxe sur les Plus-Values) — CGI art. 82-90 ──────────────────────
export type TpvInput = {
  nature: "IMMEUBLE" | "ACTION" | "TITRE_MINIER";
  prixCession: number;
  prixAcquisition: number;
  fraisAcquisition?: number;
  dureeDetentionAnnees?: number;
};

export type TpvResult = {
  plusValueBrute: number;
  abattement: number;
  plusValueNette: number;
  tauxApplique: number;
  impotTpv: number;
  article: string;
};

export function calculateTogoTPV(input: TpvInput): TpvResult {
  const coutAcquisition = input.prixAcquisition + (input.fraisAcquisition || 0);
  const plusValueBrute = Math.max(0, input.prixCession - coutAcquisition);

  // Taux : 7% pour immeubles et actions, 15% pour titres miniers (CGI art. 90)
  const taux = input.nature === "TITRE_MINIER" ? 0.15 : 0.07;
  const article = input.nature === "TITRE_MINIER" ? "CGI art. 90 (15% Titres miniers)" : "CGI art. 90 (7% Immeubles / Actions)";

  // Abattement pour durée de détention sur immeubles (CGI art. 85-89)
  let abattementPct = 0;
  if (input.nature === "IMMEUBLE" && input.dureeDetentionAnnees) {
    if (input.dureeDetentionAnnees > 10) abattementPct = 0.50;
    else if (input.dureeDetentionAnnees > 5) abattementPct = 0.30;
    else if (input.dureeDetentionAnnees > 2) abattementPct = 0.15;
  }

  const abattement = Math.round(plusValueBrute * abattementPct);
  const plusValueNette = plusValueBrute - abattement;
  const impotTpv = Math.round(plusValueNette * taux);

  return {
    plusValueBrute,
    abattement,
    plusValueNette,
    tauxApplique: taux * 100,
    impotTpv,
    article,
  };
}

// ─── 1.4 TPU (Taxe Professionnelle Unique) — CGI art. 131-139 ─────────────────
export type TpuInput = {
  typeRegime: "FORFAITAIRE" | "DECLARATIF";
  secteur: "COMMERCE" | "SERVICES" | "PRODUCTION";
  chiffreAffairesHt: number;
  anneeActivite?: number; // Exonération 24 premiers mois si enregistré au CFE (CGI art. 128)
  /** Date des paramètres à appliquer (AAAA-MM-JJ), défaut : aujourd'hui. */
  dateEffet?: string;
};

export type TpuResult = {
  chiffreAffairesHt: number;
  regime: string;
  tauxOuTarif: string;
  montantAnnuel: number;
  montantTrimestriel: number;
  exonerationAppliquee: boolean;
  repartition: { collectivites: number; otr: number };
  article: string;
};

export function calculateTogoTPU(input: TpuInput): TpuResult {
  const isExonere = (input.anneeActivite ?? 3) <= 2;

  let montantAnnuel = 0;
  let tauxOuTarif = "";

  const d = input.dateEffet;
  if (input.typeRegime === "FORFAITAIRE" || input.chiffreAffairesHt <= parametreTogo("TPU_SEUIL_FORFAIT", d)) {
    // Régime forfaitaire : barème par tranche de chiffre d'affaires
    tauxOuTarif = "Barème forfaitaire sectoriel";
    montantAnnuel = valeurTranche(baremeTogo("TPU_BAREME_FORFAIT", d), input.chiffreAffairesHt);
  } else {
    // Régime déclaratif : taux commerce/production ou services (CGI art. 134), avec un minimum
    const commerce = input.secteur === "COMMERCE" || input.secteur === "PRODUCTION";
    const taux = parametreTogo(commerce ? "TPU_TAUX_COMMERCE_PRODUCTION" : "TPU_TAUX_SERVICES", d);
    const pct = `${arrondiTaux(taux * 100)}%`;
    tauxOuTarif = commerce ? `${pct} (Commerce/Production)` : `${pct} (Services)`;
    montantAnnuel = Math.max(parametreTogo("TPU_MINIMUM", d), Math.round(input.chiffreAffairesHt * taux));
  }

  if (isExonere) montantAnnuel = 0;

  const montantTrimestriel = Math.round(montantAnnuel / 4);

  return {
    chiffreAffairesHt: input.chiffreAffairesHt,
    regime: input.typeRegime,
    tauxOuTarif,
    montantAnnuel,
    montantTrimestriel,
    exonerationAppliquee: isExonere,
    repartition: {
      collectivites: Math.round(montantAnnuel * 0.90), // 90% collectivités (CGI art. 139)
      otr: Math.round(montantAnnuel * 0.10),          // 10% OTR
    },
    article: "CGI art. 131-139",
  };
}

// ═════════════════════════════════════════════════════════════════════════════
// 2. IMPÔTS SYNTHÉTIQUES ET LOCAUX
// ═════════════════════════════════════════════════════════════════════════════

// ─── 2.1 Droit de Patente — CGI art. 250-255 ──────────────────────────────────
export const BAREME_PATENTE_TOGO = [
  { max: 500_000_000, tauxMin: 0.0055, tauxMax: 0.0085, label: "≤ 500M FCFA : 0,55% à 0,85%" },
  { max: 10_000_000_000, tauxMin: 0.0060, tauxMax: 0.0095, label: "500M à 10 Mrds FCFA : 0,60% à 0,95%" },
  { max: 50_000_000_000, tauxMin: 0.0065, tauxMax: 0.0100, label: "10 Mrds à 50 Mrds FCFA : 0,65% à 1,00%" },
  { max: Infinity, tauxMin: 0.0070, tauxMax: 0.0120, label: "> 50 Mrds FCFA : 0,70% à 1,20%" },
] as const;

export type PatenteInput = {
  chiffreAffairesHt: number;
  secteur?: "COMMERCE" | "SERVICES" | "INDUSTRIE" | "REVENDEDEUR_TISSUS";
  anneeActivite?: number; // Exonération 24 premiers mois (CGI art. 253)
  /** Date des paramètres à appliquer (AAAA-MM-JJ), défaut : aujourd'hui. */
  dateEffet?: string;
};

export type PatenteResult = {
  chiffreAffairesHt: number;
  tauxMoyen: number;
  montantBrut: number;
  reductionRevendeurTissus: number; // 60% réduction revendeurs tissus (CGI art. 254)
  montantNet: number;
  exonerationNouvelleEntite: boolean;
  repartition: {
    etat: number;           // 30%
    collectivites: number;  // 50%
    habitat: number;        // 5%
    apprentissage: number;  // 5%
    otr: number;            // 10%
  };
  article: string;
};

export function calculateTogoPatente(input: PatenteInput): PatenteResult {
  const isExonere = (input.anneeActivite ?? 3) <= 2;
  const ca = input.chiffreAffairesHt;

  const taux = valeurTranche(baremeTogo("PATENTE_BAREME", input.dateEffet), ca);

  let montantBrut = Math.round(ca * taux);
  let reduction = 0;
  if (input.secteur === "REVENDEDEUR_TISSUS") {
    reduction = Math.round(montantBrut * parametreTogo("PATENTE_REDUCTION_REVENDEUR_TISSUS", input.dateEffet)); // CGI art. 254
  }

  let montantNet = isExonere ? 0 : Math.max(0, montantBrut - reduction);

  return {
    chiffreAffairesHt: ca,
    tauxMoyen: arrondiTaux(taux * 100),
    montantBrut,
    reductionRevendeurTissus: reduction,
    montantNet,
    exonerationNouvelleEntite: isExonere,
    repartition: {
      etat: Math.round(montantNet * 0.30),
      collectivites: Math.round(montantNet * 0.50),
      habitat: Math.round(montantNet * 0.05),
      apprentissage: Math.round(montantNet * 0.05),
      otr: Math.round(montantNet * 0.10),
    },
    article: "CGI art. 250-255",
  };
}

// ─── 2.2 Taxes Foncières (TFPB & TFPNB) — CGI art. 258-276 ───────────────────
export type TaxesFoncieresInput = {
  typePropriete: "BATIE" | "NON_BATIE";
  valeurLocativeCadastrale?: number; // Pour bâti (VLC)
  valeurVenale?: number;             // Pour non bâti ou bâti inscrit bilan
  isHabitationPrincipaleUnique?: boolean; // Exonération (CGI art. 261)
  isConstructionNeuveAnnees?: number;     // Exonération 2 à 5 ans (CGI art. 262)
};

export type TaxesFoncieresResult = {
  type: string;
  baseImposable: number;
  abattementGestionFrais: number; // 50% déduction pour frais (CGI art. 270)
  tauxApplicable: number;         // 7,5% du net cadastral = 3,75% de VLC (TFPB), 0,5% valeur vénale (TFPNB)
  montantTaxe: number;
  exoneration: boolean;
  motifExoneration?: string;
  article: string;
};

export function calculateTaxesFoncieres(input: TaxesFoncieresInput): TaxesFoncieresResult {
  if (input.isHabitationPrincipaleUnique) {
    return {
      type: input.typePropriete === "BATIE" ? "TFPB (Propriété Bâtie)" : "TFPNB (Non Bâtie)",
      baseImposable: 0,
      abattementGestionFrais: 0,
      tauxApplicable: 0,
      montantTaxe: 0,
      exoneration: true,
      motifExoneration: "Habitation principale unique (CGI art. 261)",
      article: "CGI art. 261",
    };
  }

  if (input.isConstructionNeuveAnnees && input.isConstructionNeuveAnnees <= 5) {
    return {
      type: "TFPB (Construction nouvelle)",
      baseImposable: 0,
      abattementGestionFrais: 0,
      tauxApplicable: 0,
      montantTaxe: 0,
      exoneration: true,
      motifExoneration: `Construction neuve (${input.isConstructionNeuveAnnees} ans / max 5 ans) — CGI art. 262`,
      article: "CGI art. 262",
    };
  }

  if (input.typePropriete === "BATIE") {
    // TFPB : 7,5% × (50% × VLC) = 3,75% × VLC (CGI art. 270, 275)
    const vlc = input.valeurLocativeCadastrale ?? (input.valeurVenale ? input.valeurVenale * 0.06 : 0);
    const abattement = Math.round(vlc * 0.50);
    const netCadastral = vlc - abattement;
    const montant = Math.round(netCadastral * 0.075);
    return {
      type: "TFPB (Taxe Foncière Propriétés Bâties)",
      baseImposable: vlc,
      abattementGestionFrais: abattement,
      tauxApplicable: 7.5,
      montantTaxe: montant,
      exoneration: false,
      article: "CGI art. 258, 270, 275 (7,5% × 50% VLC = 3,75%)",
    };
  } else {
    // TFPNB : 0,5% de la valeur vénale (CGI art. 259, 276)
    const valVenale = input.valeurVenale || 0;
    const montant = Math.round(valVenale * 0.005);
    return {
      type: "TFPNB (Taxe Foncière Propriétés Non Bâties)",
      baseImposable: valVenale,
      abattementGestionFrais: 0,
      tauxApplicable: 0.5,
      montantTaxe: montant,
      exoneration: false,
      article: "CGI art. 259, 276 (0,5% valeur vénale)",
    };
  }
}

// ─── 2.3 Taxe d'Habitation — CGI art. 296 ─────────────────────────────────────
export const TARIFS_TAXE_HABITATION = [
  { type: "CONCESSION", label: "Concession (par ménage)", montant: 4_000 },
  { type: "STUDIO", label: "Studio (appartement 1 pièce)", montant: 2_000 },
  { type: "DEUX_PIECES", label: "Appartement 2 pièces", montant: 6_000 },
  { type: "TROIS_PIECES_PLUS", label: "Appartement 3 pièces et plus", montant: 9_000 },
  { type: "VILLA", label: "Villa (concession individuelle)", montant: 30_000 },
  { type: "ETAGE_1", label: "Étage à 1 niveau", montant: 40_000 },
  { type: "ETAGE_2", label: "Étage à 2 niveaux", montant: 75_000 },
  { type: "ETAGE_PLUS", label: "Étage +2 niveaux ou > 600 m²", montant: 100_000 },
] as const;

export function calculateTaxeHabitation(typeLogement: string, isExonere = false): number {
  if (isExonere) return 0; // Exonérations : < 18 ans, retraités 60 ans+, indigents (CGI art. 292)
  const tarif = TARIFS_TAXE_HABITATION.find((t) => t.type === typeLogement);
  return tarif ? tarif.montant : 4_000;
}

// ═════════════════════════════════════════════════════════════════════════════
// 3. TAXES SUR LE CHIFFRE D'AFFAIRES
// ═════════════════════════════════════════════════════════════════════════════

// ─── 3.1 TVA (18%) & Précompte TVA 50% — CGI art. 172-201 ─────────────────────
export type TvaCalculationInput = {
  ventesTaxablesHt: number;
  ventesExonereesHt?: number;
  achatsImmoTva: number;
  achatsBiensServicesTva: number;
  creditReportePrecedent?: number;
  prorataDeductionPct?: number;
  marchesPublicsTvaFacturee?: number; // Pour précompte 50% marchés publics (CGI art. 201)
  /** Date des paramètres à appliquer (AAAA-MM-JJ), défaut : aujourd'hui. */
  dateEffet?: string;
};

export type TvaCalculationResult = {
  tauxTva: number;
  tvaCollectee: number;
  tvaDeductibleImmo: number;
  tvaDeductibleBiensServices: number;
  tvaDeductibleTotale: number;
  prorataApplique: number;
  tvaDeductibleApresProrata: number;
  creditReportePrecedent: number;
  precompteMarchesPublics: number; // 50% retenu à la source par l'État
  tvaNetteDue: number;
  creditReportable: number;
};

export function calculateTogoTva(input: TvaCalculationInput): TvaCalculationResult {
  const tauxTva = parametreTogo("TVA_TAUX_NORMAL", input.dateEffet); // CGI art. 195

  const tvaDeductibleImmo = Math.round(input.achatsImmoTva);
  const tvaDeductibleBiensServices = Math.round(input.achatsBiensServicesTva);
  const tvaDeductibleTotale = tvaDeductibleImmo + tvaDeductibleBiensServices;
  const tvaCollectee = Math.round(input.ventesTaxablesHt * tauxTva);

  const prorata = input.prorataDeductionPct !== undefined ? input.prorataDeductionPct : 100;
  const tvaDeductibleApresProrata = Math.round((tvaDeductibleTotale * prorata) / 100);
  const creditReporte = input.creditReportePrecedent || 0;

  const precompte = input.marchesPublicsTvaFacturee ? Math.round(input.marchesPublicsTvaFacturee * 0.50) : 0;

  const totalDeductionsEtCredits = tvaDeductibleApresProrata + creditReporte + precompte;

  const tvaNetteDue = Math.max(0, tvaCollectee - totalDeductionsEtCredits);
  const creditReportable = Math.max(0, totalDeductionsEtCredits - tvaCollectee);

  return {
    tauxTva: arrondiTaux(tauxTva * 100),
    tvaCollectee,
    tvaDeductibleImmo,
    tvaDeductibleBiensServices,
    tvaDeductibleTotale,
    prorataApplique: prorata,
    tvaDeductibleApresProrata,
    creditReportePrecedent: creditReporte,
    precompteMarchesPublics: precompte,
    tvaNetteDue,
    creditReportable,
  };
}

// ─── 3.2 TAF (Taxe sur les Activités Financières) — CGI art. 214-220 ──────────
export function calculateTogoTAF(profitsBrutsBancaires: number): { base: number; taux: number; montantTaf: number; article: string } {
  const taux = 0.10; // 10% CGI art. 220
  const montantTaf = Math.round(profitsBrutsBancaires * taux);
  return {
    base: profitsBrutsBancaires,
    taux: 10,
    montantTaf,
    article: "CGI art. 214, 220 (10% sur profits bancaires bruts)",
  };
}

// ─── 3.3 TCA (Taxe sur les Conventions d'Assurance) — CGI art. 222-228 ────────
export const TAUX_TCA_TOGO = {
  NAVIGATION: { taux: 0.05, label: "Risques maritimes, fluviaux, aériens (5%)" },
  INCENDIE_BIENS_PRO: { taux: 0.20, label: "Incendie biens professionnels / activités (20%)" },
  INCENDIE_AUTRES: { taux: 0.25, label: "Incendie autres biens (25%)" },
  VIE: { taux: 0.03, label: "Assurance vie hors épargne (3%)" },
  AUTRES_TRANSPORTS: { taux: 0.06, label: "Autres transports terrestres, etc. (6%)" },
  CREDIT_EXPORT: { taux: 0.0020, label: "Crédit export (0,20%)" },
} as const;

export function calculateTogoTCA(primesAssurance: number, categorie: keyof typeof TAUX_TCA_TOGO): { primes: number; tauxPct: number; montantTca: number; article: string } {
  const cat = TAUX_TCA_TOGO[categorie] || TAUX_TCA_TOGO.AUTRES_TRANSPORTS;
  const montantTca = Math.round(primesAssurance * cat.taux);
  return {
    primes: primesAssurance,
    tauxPct: cat.taux * 100,
    montantTca,
    article: "CGI art. 222, 228",
  };
}

// ═════════════════════════════════════════════════════════════════════════════
// 4. IMPÔTS SPÉCIFIQUES & ACCISES
// ═════════════════════════════════════════════════════════════════════════════

// ─── 4.1 TVM (Taxe sur les Véhicules à Moteur) — CGI art. 162-170 ─────────────
export const TARIFS_TVM_TOGO = [
  { type: "MOTO_SUP_125", label: "Motocyclette > 125 cm³", tarif: 15_000 },
  { type: "MOTO_3_ROUES", label: "Motocyclette 3 roues", tarif: 40_000 },
  { type: "AUTO_INF_5_CV", label: "Véhicule < 5 CV", tarif: 5_000 },
  { type: "AUTO_5_7_CV", label: "Véhicule 5 à 7 CV", tarif: 10_000 },
  { type: "AUTO_8_11_CV", label: "Véhicule 8 à 11 CV", tarif: 15_000 },
  { type: "AUTO_12_15_CV", label: "Véhicule 12 à 15 CV", tarif: 20_000 },
  { type: "AUTO_SUP_20_CV", label: "Véhicule > 20 CV", tarif: 40_000 },
] as const;

export function calculateTogoTVM(typeVehicule: string): { tarif: number; repartition: { safer: number; tresor: number; otr: number }; article: string } {
  const item = TARIFS_TVM_TOGO.find((t) => t.type === typeVehicule) || TARIFS_TVM_TOGO[3];
  return {
    tarif: item.tarif,
    repartition: {
      safer: Math.round(item.tarif * 0.78),  // 78% SAFER entretien routier (CGI art. 170)
      tresor: Math.round(item.tarif * 0.10), // 10% Trésor
      otr: Math.round(item.tarif * 0.12),    // 12% OTR
    },
    article: "CGI art. 162, 170",
  };
}

// ─── 4.2 TETTIC, TEBA & Jeux de Hasard ─────────────────────────────────────────
export function calculateTETTIC(caServicesMobilesHt: number) {
  // 5% CGI art. 171 bis-quater (admise en déduction de la base IS)
  return {
    base: caServicesMobilesHt,
    taux: 5,
    montant: Math.round(caServicesMobilesHt * 0.05),
    deductibleIs: true,
    article: "CGI art. 171 bis-quater",
  };
}

export function calculateTEBA(nombreBilletsAvion: number) {
  // 2 000 FCFA par billet (CGI art. 235, 238)
  return {
    nombreBillets: nombreBilletsAvion,
    tarifUnitaire: 2_000,
    montant: nombreBilletsAvion * 2_000,
    article: "CGI art. 235, 238",
  };
}

export function calculateJeuxHasard(recettesBrutesOuMarge: number) {
  // 7% sur recettes brutes ou marge brute (CGI art. 230, 233)
  return {
    base: recettesBrutesOuMarge,
    taux: 7,
    montant: Math.round(recettesBrutesOuMarge * 0.07),
    article: "CGI art. 230, 233",
  };
}

// ─── 4.3 Droits d'Accises — CGI art. 241, 243 ─────────────────────────────────
export const ACCISES_PRODUITS_TOGO = [
  { code: "BIERES", label: "Bières et boissons alcoolisées", tauxPct: 20, type: "POURCENTAGE" },
  { code: "AUTRES_ALCOOLS", label: "Autres alcools (vins, spiritueux)", tauxPct: 60, type: "POURCENTAGE" },
  { code: "TABACS", label: "Produits du tabac", tauxPct: 50, type: "POURCENTAGE" },
  { code: "COSMETIQUES", label: "Parfumerie et cosmétiques", tauxPct: 15, type: "POURCENTAGE" },
  { code: "VEHICULES_13CV", label: "Véhicules de tourisme ≥ 13 CV", tauxPct: 5, type: "POURCENTAGE" },
  { code: "SUPERCARBURANT", label: "Supercarburant (par litre)", tarifFcfa: 57.76, type: "SPECIFIQUE" },
  { code: "GASOIL", label: "Gas-oil (par litre)", tarifFcfa: 48.06, type: "SPECIFIQUE" },
  { code: "PETROLE_LAMPANT", label: "Pétrole lampant (domestique)", tarifFcfa: 0.0, type: "EXONERE" },
] as const;

// ═════════════════════════════════════════════════════════════════════════════
// 5. RETENUES À LA SOURCE ET PRÉLÈVEMENTS (LIVRE IV LPF / CGI)
// ═════════════════════════════════════════════════════════════════════════════

// ─── 5.1 Retenues sur Prestations de Services (RSR & RSNR) ────────────────────
export type RsrStatus = "AVEC_ATTESTATION" | "AVEC_NIF_SANS_ATTESTATION" | "SANS_NIF";

export function calculateRSR(montantBrutPrestation: number, statut: RsrStatus, dateEffet?: string): { base: number; tauxPct: number; retenueRSR: number; article: string } {
  // LPF art. 99 : taux selon l'attestation de régularité fiscale et le NIF
  const cle: CleParametre =
    statut === "AVEC_ATTESTATION" ? "RSR_TAUX_AVEC_ATTESTATION" : statut === "SANS_NIF" ? "RSR_TAUX_SANS_NIF" : "RSR_TAUX_NIF_SANS_ATTESTATION";
  const taux = parametreTogo(cle, dateEffet);

  return {
    base: montantBrutPrestation,
    tauxPct: arrondiTaux(taux * 100),
    retenueRSR: Math.round(montantBrutPrestation * taux),
    article: "LPF art. 99 (RSR)",
  };
}

export function calculateRSNR(montantBrutNonResident: number, dateEffet?: string): { base: number; tauxPct: number; retenueRSNR: number; article: string } {
  // LPF art. 98 : sommes brutes versées aux non-résidents
  const taux = parametreTogo("RSNR_TAUX", dateEffet);
  return {
    base: montantBrutNonResident,
    tauxPct: arrondiTaux(taux * 100),
    retenueRSNR: Math.round(montantBrutNonResident * taux),
    article: "LPF art. 98 (RSNR 20%)",
  };
}

// ─── 5.2 Retenue sur Revenus Locatifs — LPF art. 100 ──────────────────────────
export function calculateRetenueLoyers(montantLoyerBrut: number, dateEffet?: string): { base: number; tauxPct: number; retenueTotale: number; ventilationTfpb: number; ventilationIrpp: number; article: string } {
  // LPF art. 100 : retenue sur le montant brut des loyers, ventilée entre TFPB et IRPP
  const taux = parametreTogo("RETENUE_LOYERS_TAUX", dateEffet);
  const total = Math.round(montantLoyerBrut * taux);
  const partTfpb = Math.round(montantLoyerBrut * parametreTogo("RETENUE_LOYERS_PART_TFPB", dateEffet));
  const partIrpp = total - partTfpb;

  return {
    base: montantLoyerBrut,
    tauxPct: arrondiTaux(taux * 100),
    retenueTotale: total,
    ventilationTfpb: partTfpb,
    ventilationIrpp: partIrpp,
    article: "LPF art. 100 (Retenue loyers 8,75% : 3,75% TFPB + 5% IRPP)",
  };
}

// ─── 5.3 Prélèvement BIC Douanier & Achats en Gros — LPF art. 102, 103 ─────────
export function calculatePrelevementBIC(valeurCafOuAchatGros: number, statut: "CARTE_IMMATRICULATION" | "NIF_SEUL" | "SANS_NIF", dateEffet?: string) {
  // LPF art. 103 : taux selon la carte d'importateur et le NIF
  const cle: CleParametre =
    statut === "CARTE_IMMATRICULATION" ? "PRELEVEMENT_BIC_TAUX_CARTE" : statut === "SANS_NIF" ? "PRELEVEMENT_BIC_TAUX_SANS_NIF" : "PRELEVEMENT_BIC_TAUX_NIF";
  const taux = parametreTogo(cle, dateEffet);

  return {
    base: valeurCafOuAchatGros,
    tauxPct: arrondiTaux(taux * 100),
    montantPrelevement: Math.round(valeurCafOuAchatGros * taux),
    article: "LPF art. 102, 103 (Prélèvement BIC 1%, 5%, 20%)",
  };
}

// ═════════════════════════════════════════════════════════════════════════════
// 6. SANCTIONS DU RETARD DE PAIEMENT (LPF TITRE III)
// ═════════════════════════════════════════════════════════════════════════════
export function calculatePenalitesRetard(montantDu: number, moisDeRetard = 1, titreNonRegle = false) {
  // LPF art. 115 : 10 % le premier mois, + 1 % par mois suivant, 1 000 FCFA au moins au total
  // LPF art. 116 : 10 % si le titre reste impayé 15 jours après son exigibilité, sans cumul avec l'art. 115
  const p = calculerPenaliteRetard(montantDu, moisDeRetard, titreNonRegle);
  return {
    montantPrincipal: montantDu,
    majoration10Pct: p.premierMois,
    interet1PctParMois: p.moisSuivants,
    penaliteArt115: p.penaliteArt115,
    majorationArt116: p.majorationArt116,
    totalPenalites: p.total,
    totalExigible: montantDu + p.total,
    article: p.article,
  };
}
