/**
 * Agrégation mensuelle de la TVA à partir des lignes d'écritures validées,
 * et report du crédit de TVA d'un mois sur l'autre (CGI Togo : le crédit non
 * imputé est reporté sur les déclarations suivantes).
 */

import { parametreTogo } from "./togo-rules";

export type LigneTva = { mois: string; accountCode: string; debit: number; credit: number };

export type TvaMois = {
  ventesHt: number;
  tvaCollectee: number;
  tvaComptabilisee: boolean; // true si la TVA collectée vient des comptes 443
  tvaImmo: number;
  tvaBiensServices: number;
  tvaDeductible: number;
};


export function tvaMensuelle(lignes: LigneTva[]): TvaMois {
  let ventes = 0, col = 0, immo = 0, bs = 0;
  let has443 = false;
  for (const l of lignes) {
    const c = l.accountCode;
    if (c.startsWith("70")) ventes += l.credit - l.debit;
    else if (c.startsWith("443")) { col += l.credit - l.debit; has443 = true; }
    else if (c.startsWith("4451")) immo += l.debit - l.credit;
    else if (c.startsWith("4452") || c.startsWith("4453") || c.startsWith("4454")) bs += l.debit - l.credit;
  }
  const ventesHt = Math.max(0, ventes);
  const tvaCollectee = has443 ? Math.max(0, Math.round(col)) : Math.round(ventesHt * parametreTogo("TVA_TAUX_NORMAL"));
  const tvaImmo = Math.max(0, Math.round(immo));
  const tvaBiensServices = Math.max(0, Math.round(bs));
  return { ventesHt, tvaCollectee, tvaComptabilisee: has443, tvaImmo, tvaBiensServices, tvaDeductible: tvaImmo + tvaBiensServices };
}

/** Crédit de TVA reporté à l'ouverture de `periode` (YYYY-MM), calculé mois par mois. */
export function creditTvaReporte(lignes: LigneTva[], periode: string): number {
  const parMois = new Map<string, LigneTva[]>();
  for (const l of lignes) {
    if (l.mois >= periode) continue;
    parMois.set(l.mois, [...(parMois.get(l.mois) ?? []), l]);
  }
  let credit = 0;
  for (const mois of Array.from(parMois.keys()).sort()) {
    const m = tvaMensuelle(parMois.get(mois)!);
    credit = Math.max(0, credit + m.tvaDeductible - m.tvaCollectee);
  }
  return credit;
}
