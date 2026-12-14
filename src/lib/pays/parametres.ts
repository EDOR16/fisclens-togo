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
  | "AMU_PATRONALE";

export type ParametreDate = {
  pays: string;
  cle: CleParametre;
  /** Taux en fraction (0.18 = 18 %) ou montant en monnaie locale. */
  valeur: number;
  unite: "TAUX" | "MONTANT";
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

/** Contrôle d'un jeu de paramètres : pas de chevauchement de périodes, taux entre 0 et 1, dates cohérentes. */
export function controlerParametres(source: ReadonlyArray<ParametreDate> = PARAMETRES): string[] {
  const erreurs: string[] = [];
  const date = /^\d{4}-\d{2}-\d{2}$/;
  for (const p of source) {
    const id = `${p.pays}/${p.cle}/${p.debut}`;
    if (!date.test(p.debut) || (p.fin !== null && !date.test(p.fin))) erreurs.push(`${id} : date invalide`);
    if (p.fin !== null && p.fin < p.debut) erreurs.push(`${id} : fin avant début`);
    if (p.unite === "TAUX" && !(p.valeur >= 0 && p.valeur <= 1)) erreurs.push(`${id} : taux hors de 0–1`);
    if (p.unite === "MONTANT" && !(p.valeur >= 0)) erreurs.push(`${id} : montant négatif`);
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
