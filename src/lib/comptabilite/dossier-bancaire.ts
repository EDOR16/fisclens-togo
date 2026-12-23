/**
 * Dossier bancaire : les chiffres clés et les ratios qu'une banque regarde
 * avant d'accorder un prêt, sur trois exercices.
 *
 * Fonction pure. Tout vient des états financiers calculés sur les écritures
 * validées (voir `calculerEtats`). Aucune norme bancaire n'est fixée par un
 * texte : les ratios sont des indicateurs, présentés sans seuil « bon » ou
 * « mauvais ». Quand un calcul est impossible (exercice sans écriture,
 * dénominateur nul ou négatif), la valeur est `null` et l'écran affiche « — ».
 */

import type { EtatsFinanciers } from "@/lib/comptabilite/etats-financiers";

export type ChiffresExercice = {
  exercice: number;
  /** Faux si aucune écriture validée n'est datée de cet exercice. */
  disponible: boolean;
  chiffreAffaires: number;
  totalProduits: number;
  totalCharges: number;
  chargesFinancieres: number;
  resultatNet: number;
  /** Résultat d'exploitation + dotations (68, 69) − reprises et transferts de charges (78, 79). */
  excedentBrutExploitation: number;
  capaciteAutofinancement: number;
  actifImmobilise: number;
  stocks: number;
  creances: number;
  tresorerieActif: number;
  totalBilan: number;
  capitauxPropres: number;
  dettesFinancieres: number;
  dettesCirculantes: number;
  tresoreriePassif: number;
  fondsDeRoulement: number;
  besoinFondsDeRoulement: number;
  tresorerieNette: number;
  bilanEquilibre: boolean;
};

export type CleRatio =
  | "margeNette"
  | "autonomieFinanciere"
  | "endettement"
  | "capaciteRemboursement"
  | "liquiditeGenerale"
  | "poidsFraisFinanciers";

export type DefinitionRatio = {
  cle: CleRatio;
  libelle: string;
  formule: string;
  explication: string;
  unite: "%" | "x" | "ans";
};

export const RATIOS: DefinitionRatio[] = [
  {
    cle: "margeNette",
    libelle: "Marge nette",
    formule: "Résultat net ÷ chiffre d'affaires",
    explication: "Ce qui reste en bénéfice sur 100 F de ventes.",
    unite: "%",
  },
  {
    cle: "autonomieFinanciere",
    libelle: "Autonomie financière",
    formule: "Capitaux propres ÷ total du bilan",
    explication: "La part de l'entreprise financée par ses propriétaires plutôt que par des dettes.",
    unite: "%",
  },
  {
    cle: "endettement",
    libelle: "Endettement",
    formule: "Dettes financières ÷ capitaux propres",
    explication: "Combien l'entreprise a emprunté pour 1 F apporté par ses propriétaires.",
    unite: "x",
  },
  {
    cle: "capaciteRemboursement",
    libelle: "Capacité de remboursement",
    formule: "Dettes financières ÷ capacité d'autofinancement",
    explication: "Le nombre d'années qu'il faudrait pour rembourser les emprunts avec l'argent dégagé chaque année.",
    unite: "ans",
  },
  {
    cle: "liquiditeGenerale",
    libelle: "Liquidité générale",
    formule: "(Stocks + créances + trésorerie) ÷ (dettes à court terme + trésorerie passive)",
    explication: "Ce que l'entreprise peut mobiliser à court terme pour 1 F de dettes à court terme.",
    unite: "x",
  },
  {
    cle: "poidsFraisFinanciers",
    libelle: "Poids des frais financiers",
    formule: "Charges financières ÷ chiffre d'affaires",
    explication: "La part des ventes absorbée par les intérêts et frais bancaires.",
    unite: "%",
  },
];

/** Chiffre d'affaires SYSCOHADA : ventes et prestations, comptes 70. */
function chiffreAffaires(etats: EtatsFinanciers): number {
  return etats.compteResultat.produits
    .flatMap((s) => s.lignes)
    .filter((l) => l.code.startsWith("70"))
    .reduce((s, l) => s + l.montantNet, 0);
}

const somme = (sections: { lignes: { code: string; montantNet: number }[] }[], prefixes: string[]) =>
  sections
    .flatMap((s) => s.lignes)
    .filter((l) => prefixes.some((p) => l.code.startsWith(p)))
    .reduce((t, l) => t + l.montantNet, 0);

/**
 * Excédent brut d'exploitation : résultat d'exploitation, sans les dotations
 * (68, 69) ni les reprises et transferts de charges (78, 79).
 */
function excedentBrut(etats: EtatsFinanciers): number {
  const { charges, produits } = etats.compteResultat;
  const resultatExploitation = (produits[0]?.total ?? 0) - (charges[0]?.total ?? 0);
  return resultatExploitation + somme([charges[0]], ["68", "69"]) - somme([produits[0]], ["78", "79"]);
}

const total = (sections: { titre: string; total: number }[], i: number) => sections[i]?.total ?? 0;

export function chiffresExercice(exercice: number, etats: EtatsFinanciers): ChiffresExercice {
  const { bilan, compteResultat, tafire } = etats;
  const actifImmobilise = total(bilan.actif, 0);
  const stocks = total(bilan.actif, 1);
  const creances = total(bilan.actif, 2);
  const tresorerieActif = total(bilan.actif, 3);
  const capitauxPropres = total(bilan.passif, 0);
  const dettesFinancieres = total(bilan.passif, 1);
  const dettesCirculantes = total(bilan.passif, 2);
  const tresoreriePassif = total(bilan.passif, 3);
  const fondsDeRoulement = capitauxPropres + dettesFinancieres - actifImmobilise;
  const besoinFondsDeRoulement = stocks + creances - dettesCirculantes;
  return {
    exercice,
    disponible: etats.hasData,
    chiffreAffaires: chiffreAffaires(etats),
    totalProduits: compteResultat.totalProduits,
    totalCharges: compteResultat.totalCharges,
    chargesFinancieres: total(compteResultat.charges, 1),
    resultatNet: compteResultat.resultatNet,
    excedentBrutExploitation: excedentBrut(etats),
    capaciteAutofinancement: tafire.capaciteAutofinancement,
    actifImmobilise,
    stocks,
    creances,
    tresorerieActif,
    totalBilan: bilan.totalActif,
    capitauxPropres,
    dettesFinancieres,
    dettesCirculantes,
    tresoreriePassif,
    fondsDeRoulement,
    besoinFondsDeRoulement,
    tresorerieNette: tresorerieActif - tresoreriePassif,
    bilanEquilibre: bilan.equilibre,
  };
}

/** Division seulement si le dénominateur est strictement positif. */
const div = (a: number, b: number): number | null => (b > 0 && Number.isFinite(a) ? a / b : null);

export function ratios(c: ChiffresExercice): Record<CleRatio, number | null> {
  if (!c.disponible) {
    return { margeNette: null, autonomieFinanciere: null, endettement: null, capaciteRemboursement: null, liquiditeGenerale: null, poidsFraisFinanciers: null };
  }
  return {
    margeNette: div(c.resultatNet, c.chiffreAffaires),
    autonomieFinanciere: div(c.capitauxPropres, c.totalBilan),
    endettement: div(c.dettesFinancieres, c.capitauxPropres),
    // Sans dette, il n'y a rien à rembourser : 0 an, et non « — ».
    capaciteRemboursement: c.dettesFinancieres === 0 ? 0 : div(c.dettesFinancieres, c.capaciteAutofinancement),
    liquiditeGenerale: div(c.stocks + c.creances + c.tresorerieActif, c.dettesCirculantes + c.tresoreriePassif),
    poidsFraisFinanciers: div(c.chargesFinancieres, c.chiffreAffaires),
  };
}

/** Évolution en pourcentage d'un exercice à l'autre ; null si la base est nulle ou négative. */
export function evolution(actuel: number, precedent: number): number | null {
  return precedent > 0 ? (actuel - precedent) / precedent : null;
}

export type DossierBancaire = {
  exercices: (ChiffresExercice & { ratios: Record<CleRatio, number | null> })[];
  evolutionChiffreAffaires: (number | null)[];
  evolutionResultat: (number | null)[];
  avertissements: string[];
};

/** `exercices` : du plus récent au plus ancien. */
export function dossierBancaire(exercices: { exercice: number; etats: EtatsFinanciers }[]): DossierBancaire {
  const chiffres = exercices.map(({ exercice, etats }) => chiffresExercice(exercice, etats));
  const lignes = chiffres.map((c) => ({ ...c, ratios: ratios(c) }));
  const suivant = (i: number) => chiffres[i + 1];
  const evo = (pick: (c: ChiffresExercice) => number) =>
    chiffres.map((c, i) => (c.disponible && suivant(i)?.disponible ? evolution(pick(c), pick(suivant(i))) : null));

  const avertissements: string[] = [];
  const manquants = chiffres.filter((c) => !c.disponible).map((c) => c.exercice);
  if (manquants.length) {
    avertissements.push(
      `Aucune écriture validée pour ${manquants.length > 1 ? "les exercices" : "l'exercice"} ${manquants.join(", ")} : ${manquants.length > 1 ? "ces colonnes restent vides" : "cette colonne reste vide"}.`
    );
  }
  const desequilibres = chiffres.filter((c) => c.disponible && !c.bilanEquilibre).map((c) => c.exercice);
  if (desequilibres.length) {
    avertissements.push(`Le bilan n'est pas équilibré pour ${desequilibres.join(", ")} : vérifiez les écritures avant de remettre ce dossier.`);
  }
  return {
    exercices: lignes,
    evolutionChiffreAffaires: evo((c) => c.chiffreAffaires),
    evolutionResultat: evo((c) => c.resultatNet),
    avertissements,
  };
}

/**
 * Hypothèses de la banque pour estimer ce que l'entreprise peut emprunter.
 * Ce sont des choix de l'utilisateur, pas des règles : chaque banque fixe les siens.
 */
export type HypothesesEmprunt = {
  /** Couverture exigée : EBE ÷ annuité (DSCR). */
  couverture: number;
  /** Taux d'intérêt annuel, en fraction (0,075 pour 7,5 %). */
  tauxAnnuel: number;
  dureeMois: number;
};

/** Valeurs de départ, reprises du fichier d'analyse ORTELA ; modifiables à l'écran. */
export const HYPOTHESES_PAR_DEFAUT: HypothesesEmprunt = { couverture: 1.25, tauxAnnuel: 0.075, dureeMois: 60 };

/**
 * Mensualité que l'EBE permet de rembourser avec la couverture demandée, et
 * montant empruntable correspondant (prêt à mensualités constantes).
 * Les échéances des emprunts déjà en cours ne sont pas déduites.
 */
export function capaciteEmprunt(ebe: number, h: HypothesesEmprunt): { mensualiteMax: number; pretMax: number } | null {
  if (!Number.isFinite(ebe) || !(h.couverture > 0) || !(h.dureeMois > 0) || !(h.tauxAnnuel >= 0)) return null;
  const mensualiteMax = Math.max(0, ebe / 12 / h.couverture);
  const t = h.tauxAnnuel / 12;
  const pretMax = t === 0 ? mensualiteMax * h.dureeMois : (mensualiteMax * (1 - Math.pow(1 + t, -h.dureeMois))) / t;
  return { mensualiteMax, pretMax };
}
