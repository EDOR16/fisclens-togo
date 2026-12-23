/** Lignes et mise en forme du dossier bancaire, communes à l'écran et au PDF. */

import { capaciteEmprunt, type ChiffresExercice, type HypothesesEmprunt } from "@/lib/comptabilite/dossier-bancaire";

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
  { cle: "excedentBrutExploitation", libelle: "Excédent brut d'exploitation (EBE)", aide: "Résultat d'exploitation avant dotations et reprises" },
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

/** Vert et jaune pour les séries ; rouge pour ce qui va mal (valeur négative, mensualité non couverte). */
export const COULEURS = { vert: "#16a34a", jaune: "#eab308", rouge: "#dc2626" } as const;

/**
 * Couleur d'une barre. Une valeur négative est en rouge. Sur le graphique de la
 * mensualité, quand une mensualité est recherchée : vert si elle est couverte,
 * rouge sinon.
 */
export function couleurBarre(serie: { cle: string; couleur: string }, valeur: number, mensualiteCible?: number | null): string {
  if (valeur < 0) return COULEURS.rouge;
  if (serie.cle === "mensualiteMax" && mensualiteCible && mensualiteCible > 0) {
    return valeur >= mensualiteCible ? COULEURS.vert : COULEURS.rouge;
  }
  return serie.couleur;
}

export type Graphe = {
  titre: string;
  explication: string;
  series: { cle: string; libelle: string; couleur: string }[];
  /** Du plus ancien au plus récent, comme sur un graphique d'évolution. */
  points: ({ exercice: string } & Record<string, number | string | null>)[];
};

/**
 * Les trois graphiques du dossier bancaire, sur le modèle du tableau de bord
 * ORTELA. Un exercice sans écriture garde sa place, sans barre.
 */
export function grapheDossier(exercices: ChiffresExercice[], h: HypothesesEmprunt): Graphe[] {
  const chrono = [...exercices].sort((a, b) => a.exercice - b.exercice);
  const point = (e: ChiffresExercice, valeurs: Record<string, number | null>) => ({
    exercice: String(e.exercice),
    ...Object.fromEntries(Object.entries(valeurs).map(([k, v]) => [k, e.disponible ? v : null])),
  });
  return [
    {
      titre: "Capitaux propres et fonds de roulement",
      explication: "Ce que les propriétaires ont laissé dans l'entreprise, et les ressources durables qui restent une fois les immobilisations financées.",
      series: [
        { cle: "capitauxPropres", libelle: "Capitaux propres", couleur: COULEURS.vert },
        { cle: "fondsDeRoulement", libelle: "Fonds de roulement", couleur: COULEURS.jaune },
      ],
      points: chrono.map((e) => point(e, { capitauxPropres: e.capitauxPropres, fondsDeRoulement: e.fondsDeRoulement })),
    },
    {
      titre: "Chiffre d'affaires et excédent brut d'exploitation",
      explication: "Les ventes, et ce que l'activité dégage avant les amortissements, les intérêts et l'impôt.",
      series: [
        { cle: "chiffreAffaires", libelle: "Chiffre d'affaires", couleur: COULEURS.vert },
        { cle: "excedentBrutExploitation", libelle: "EBE", couleur: COULEURS.jaune },
      ],
      points: chrono.map((e) => point(e, { chiffreAffaires: e.chiffreAffaires, excedentBrutExploitation: e.excedentBrutExploitation })),
    },
    {
      titre: "Mensualité de prêt supportable",
      explication: `EBE ÷ 12 ÷ ${h.couverture.toLocaleString("fr-FR")} : la mensualité que l'activité couvre avec la marge de sécurité choisie.`,
      series: [{ cle: "mensualiteMax", libelle: "Mensualité maximale", couleur: COULEURS.jaune }],
      points: chrono.map((e) => point(e, { mensualiteMax: capaciteEmprunt(e.excedentBrutExploitation, h)?.mensualiteMax ?? null })),
    },
  ];
}

export type EntreeLegende = { libelle: string; couleur: string; ligne?: boolean };

/** Légende d'un graphique : séries, puis ce que signifient le rouge et la ligne de référence. */
export function legendeGraphe(g: Graphe, mensualiteCible?: number | null): EntreeLegende[] {
  const cible = mensualiteCible && mensualiteCible > 0 && g.series.some((s) => s.cle === "mensualiteMax") ? mensualiteCible : null;
  const entrees: EntreeLegende[] = cible
    ? [
        { libelle: "Couvre la mensualité recherchée", couleur: COULEURS.vert },
        { libelle: "Ne la couvre pas", couleur: COULEURS.rouge },
      ]
    : g.series.map((s) => ({ libelle: s.libelle, couleur: s.couleur }));
  const negatif = g.points.some((p) => g.series.some((s) => typeof p[s.cle] === "number" && (p[s.cle] as number) < 0));
  if (negatif && !cible) entrees.push({ libelle: "Valeur négative", couleur: COULEURS.rouge });
  if (cible) entrees.push({ libelle: `Mensualité recherchée : ${Math.round(cible).toLocaleString("fr-FR").replace(/[\u202f\u00a0]/g, " ")} F`, couleur: COULEURS.rouge, ligne: true });
  return entrees;
}
