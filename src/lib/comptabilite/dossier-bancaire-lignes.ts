/** Lignes et mise en forme du dossier bancaire, communes à l'écran et au PDF. */

import type { ChiffresExercice } from "@/lib/comptabilite/dossier-bancaire";

type CleMontant = {
  [K in keyof ChiffresExercice]: ChiffresExercice[K] extends number ? K : never;
}[keyof ChiffresExercice];

export type LigneDossier = { cle: Exclude<CleMontant, "exercice">; libelle: string; aide?: string; total?: boolean };

export const LIGNES_DOSSIER: LigneDossier[] = [
  { cle: "chiffreAffaires", libelle: "Chiffre d'affaires", aide: "Ventes et prestations (comptes 70)" },
  { cle: "totalProduits", libelle: "Total des produits" },
  { cle: "totalCharges", libelle: "Total des charges" },
  { cle: "chargesFinancieres", libelle: "dont charges financières", aide: "Intérêts et frais bancaires" },
  { cle: "resultatNet", libelle: "Résultat net", total: true },
  { cle: "capaciteAutofinancement", libelle: "Capacité d'autofinancement", aide: "Résultat net + dotations aux amortissements et provisions" },
  { cle: "actifImmobilise", libelle: "Actif immobilisé net", total: true },
  { cle: "stocks", libelle: "Stocks" },
  { cle: "creances", libelle: "Créances" },
  { cle: "tresorerieActif", libelle: "Trésorerie à l'actif", aide: "Banque et caisse" },
  { cle: "totalBilan", libelle: "Total du bilan", total: true },
  { cle: "capitauxPropres", libelle: "Capitaux propres", aide: "Capital, réserves, résultats" },
  { cle: "dettesFinancieres", libelle: "Dettes financières", aide: "Emprunts (comptes 16 à 19)" },
  { cle: "dettesCirculantes", libelle: "Dettes à court terme", aide: "Fournisseurs, État, personnel" },
  { cle: "tresoreriePassif", libelle: "Trésorerie au passif", aide: "Découverts bancaires" },
  { cle: "fondsDeRoulement", libelle: "Fonds de roulement", aide: "Ressources durables − actif immobilisé", total: true },
  { cle: "besoinFondsDeRoulement", libelle: "Besoin en fonds de roulement", aide: "Stocks + créances − dettes à court terme" },
  { cle: "tresorerieNette", libelle: "Trésorerie nette", aide: "Trésorerie à l'actif − trésorerie au passif" },
];

/** Ratio lisible ; « — » quand le calcul est impossible. */
export function formatRatio(v: number | null, unite: "%" | "x" | "ans"): string {
  if (v === null || !Number.isFinite(v)) return "—";
  const nombre = (n: number, d: number) => n.toFixed(d).replace(".", ",");
  if (unite === "%") return `${nombre(v * 100, 1)} %`;
  if (unite === "ans") return `${nombre(v, 1)} an${v >= 2 ? "s" : ""}`;
  return nombre(v, 2);
}
