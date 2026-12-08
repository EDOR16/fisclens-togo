/**
 * Rentabilité (Workspace BI) — fonctions pures, sans estimation forfaitaire.
 */

export type LigneMarge = { ca: number; costAchat: number };

/** Marge d'une ligne : null si le coût d'achat n'est pas renseigné (évite les « 100 % de marge »). */
export function margeLigne(l: LigneMarge): { margin: number | null; marginPercent: number | null; coutRenseigne: boolean } {
  const ca = Number(l.ca) || 0;
  const cout = Number(l.costAchat) || 0;
  if (cout <= 0) return { margin: null, marginPercent: null, coutRenseigne: false };
  const margin = ca - cout;
  return { margin, marginPercent: ca > 0 ? Math.round((margin / ca) * 1000) / 10 : null, coutRenseigne: true };
}

export type SeuilInput = {
  caDouzeMois: number; // CA HT des ventes des 12 derniers mois
  coutDouzeMois: number | null; // coût d'achat correspondant (articles vendus, sinon achats) ; null si inconnu
  chargesFixes: number | null; // charges de structure comptabilisées sur 12 mois ; null si aucune écriture
};

export type SeuilResult = {
  tauxMargeContributive: number | null; // %
  seuilRentabilite: number | null; // CA annuel nécessaire
  atteint: boolean | null;
  raison: "OK" | "COUT_INCONNU" | "CHARGES_FIXES_INCONNUES" | "SANS_VENTES" | "MARGE_NEGATIVE";
};

export function seuilRentabilite({ caDouzeMois, coutDouzeMois, chargesFixes }: SeuilInput): SeuilResult {
  if (!(caDouzeMois > 0)) return { tauxMargeContributive: null, seuilRentabilite: null, atteint: null, raison: "SANS_VENTES" };
  if (coutDouzeMois === null) return { tauxMargeContributive: null, seuilRentabilite: null, atteint: null, raison: "COUT_INCONNU" };
  const taux = (caDouzeMois - coutDouzeMois) / caDouzeMois;
  const tauxPct = Math.round(taux * 1000) / 10;
  if (taux <= 0) return { tauxMargeContributive: tauxPct, seuilRentabilite: null, atteint: false, raison: "MARGE_NEGATIVE" };
  if (chargesFixes === null) return { tauxMargeContributive: tauxPct, seuilRentabilite: null, atteint: null, raison: "CHARGES_FIXES_INCONNUES" };
  const seuil = Math.round(chargesFixes / taux);
  return { tauxMargeContributive: tauxPct, seuilRentabilite: seuil, atteint: caDouzeMois >= seuil, raison: "OK" };
}
