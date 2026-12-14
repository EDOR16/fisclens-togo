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
  | "PRELEVEMENT_BIC_TAUX_SANS_NIF";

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
];

export class ParametreIndisponible extends Error {}

/** Valeur en vigueur à une date ; erreur si le pays n'a pas de calculs ou si la valeur manque. */
export function parametre(pays: string, cle: CleParametre, date: string, source: ReadonlyArray<ParametreDate> = PARAMETRES): ParametreDate {
  const code = pays.toUpperCase();
  if (!calculsFiscauxAutorises(code)) {
    throw new ParametreIndisponible(`Pas de calcul fiscal pour ${code} : pack pays non validé`);
  }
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
