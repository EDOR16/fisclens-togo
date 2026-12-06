/**
 * Comptabilité analytique — budgets et contrôle budgétaire (fonctions pures).
 *
 * Le budget est annuel, par section et par rubrique SYSCOHADA à 2 chiffres.
 * Le « budget à date » est calculé au prorata du temps écoulé dans l'exercice
 * (répartition linéaire), ce qui permet de détecter un rythme de dépense trop
 * rapide avant que le budget annuel ne soit épuisé.
 */
import { natureCompte, RUBRIQUES_SYSCOHADA, type Nature, type ResultatAnalytique } from "@/lib/analytique";

export type StatutBudget = "OK" | "ATTENTION" | "DEPASSE" | "HORS_BUDGET";

/** Seuils par défaut : alerte quand une charge dépasse de 10 % son budget à date. */
export const SEUILS_PAR_DEFAUT = { rythmeCharges: 0.1, retardProduits: 0.1 };

export function isRubriqueGestion(rubrique: string): boolean {
  return Object.prototype.hasOwnProperty.call(RUBRIQUES_SYSCOHADA, rubrique);
}

/**
 * Part de l'exercice écoulée à la date d'arrêté, entre 0 et 1 (jours révolus,
 * jour d'arrêté inclus). Exercice passé → 1 ; futur → 0.
 */
export function prorataExercice(exercice: number, dateArrete: string): number {
  const debut = Date.UTC(exercice, 0, 1);
  const fin = Date.UTC(exercice + 1, 0, 1);
  const [y, m, d] = dateArrete.split("-").map(Number);
  const arrete = Date.UTC(y, m - 1, d) + 86_400_000; // fin de journée
  if (arrete <= debut) return 0;
  if (arrete >= fin) return 1;
  return (arrete - debut) / (fin - debut);
}

export type BudgetSaisi = { sectionId: string; rubrique: string; montant: number };

export type LigneControle = {
  rubrique: string;
  libelle: string;
  nature: Nature;
  budget: number; // annuel
  budgetADate: number;
  realise: number;
  /** Réalisé − budget à date (pour un produit, négatif = en retard). */
  ecart: number;
  /** Réalisé / budget annuel (null sans budget). */
  consommation: number | null;
  statut: StatutBudget;
};

export type ControleSection = {
  sectionId: string;
  lignes: LigneControle[];
  charges: { budget: number; budgetADate: number; realise: number };
  produits: { budget: number; budgetADate: number; realise: number };
  resultat: { budget: number; budgetADate: number; realise: number };
  statut: StatutBudget;
};

export type Alerte = {
  sectionId: string;
  rubrique: string;
  libelle: string;
  nature: Nature;
  statut: "ATTENTION" | "DEPASSE";
  budget: number;
  budgetADate: number;
  realise: number;
  message: string;
};

const fcfa = (n: number) => `${Math.round(n).toLocaleString("fr-FR")} FCFA`;

function statutLigne(nature: Nature, budget: number, budgetADate: number, realise: number, seuils = SEUILS_PAR_DEFAUT): StatutBudget {
  if (budget === 0) return realise !== 0 && nature === "CHARGE" ? "HORS_BUDGET" : "OK";
  if (nature === "CHARGE") {
    if (realise > budget) return "DEPASSE";
    if (realise > budgetADate * (1 + seuils.rythmeCharges)) return "ATTENTION";
    return "OK";
  }
  // Produits : on signale seulement un retard significatif sur l'objectif à date
  if (budgetADate > 0 && realise < budgetADate * (1 - seuils.retardProduits)) return "ATTENTION";
  return "OK";
}

const GRAVITE: Record<StatutBudget, number> = { OK: 0, HORS_BUDGET: 1, ATTENTION: 2, DEPASSE: 3 };

/**
 * Compare budgets et réalisé (issu de `resultatParSection`) pour chaque section.
 * Une rubrique présente d'un seul côté (budget sans réalisé ou l'inverse) est incluse.
 */
export function controleBudgetaire(params: {
  sectionIds: string[];
  budgets: BudgetSaisi[];
  realise: ResultatAnalytique;
  prorata: number;
  seuils?: typeof SEUILS_PAR_DEFAUT;
}): { sections: ControleSection[]; alertes: Alerte[] } {
  const { sectionIds, budgets, realise, prorata, seuils = SEUILS_PAR_DEFAUT } = params;
  const sections: ControleSection[] = [];
  const alertes: Alerte[] = [];

  for (const sectionId of sectionIds) {
    const budgetsSection = new Map<string, number>();
    for (const b of budgets) if (b.sectionId === sectionId) budgetsSection.set(b.rubrique, (budgetsSection.get(b.rubrique) ?? 0) + b.montant);

    const rubriques = new Set<string>(budgetsSection.keys());
    for (const r of realise.rubriques) if ((r.parSection[sectionId] ?? 0) !== 0) rubriques.add(r.compte);

    const lignes: LigneControle[] = Array.from(rubriques)
      .map((rubrique) => {
        const nature = natureCompte(rubrique);
        const budget = budgetsSection.get(rubrique) ?? 0;
        const budgetADate = Math.round(budget * prorata);
        const reel = realise.rubriques.find((r) => r.compte === rubrique)?.parSection[sectionId] ?? 0;
        return {
          rubrique,
          libelle: RUBRIQUES_SYSCOHADA[rubrique] ?? `Comptes ${rubrique}`,
          nature,
          budget,
          budgetADate,
          realise: reel,
          ecart: reel - budgetADate,
          consommation: budget > 0 ? reel / budget : null,
          statut: statutLigne(nature, budget, budgetADate, reel, seuils),
        };
      })
      .sort((a, b) => (a.nature === b.nature ? a.rubrique.localeCompare(b.rubrique) : a.nature === "PRODUIT" ? -1 : 1));

    const somme = (nature: Nature) => {
      const ls = lignes.filter((l) => l.nature === nature);
      return {
        budget: ls.reduce((s, l) => s + l.budget, 0),
        budgetADate: ls.reduce((s, l) => s + l.budgetADate, 0),
        realise: ls.reduce((s, l) => s + l.realise, 0),
      };
    };
    const charges = somme("CHARGE");
    const produits = somme("PRODUIT");
    const resultat = {
      budget: produits.budget - charges.budget,
      budgetADate: produits.budgetADate - charges.budgetADate,
      realise: produits.realise - charges.realise,
    };

    for (const l of lignes) {
      if (l.statut !== "ATTENTION" && l.statut !== "DEPASSE") continue;
      let message: string;
      if (l.nature === "CHARGE" && l.statut === "DEPASSE") {
        message = `Budget annuel dépassé de ${fcfa(l.realise - l.budget)} (${Math.round((l.consommation ?? 0) * 100)} % consommé)`;
      } else if (l.nature === "CHARGE") {
        message = `Dépenses en avance sur le budget à date de ${fcfa(l.realise - l.budgetADate)} (${Math.round((l.consommation ?? 0) * 100)} % du budget annuel consommé)`;
      } else {
        message = `Chiffre en retard de ${fcfa(l.budgetADate - l.realise)} sur l'objectif à date`;
      }
      alertes.push({
        sectionId,
        rubrique: l.rubrique,
        libelle: l.libelle,
        nature: l.nature,
        statut: l.statut,
        budget: l.budget,
        budgetADate: l.budgetADate,
        realise: l.realise,
        message,
      });
    }

    const statut = lignes.reduce<StatutBudget>((pire, l) => (GRAVITE[l.statut] > GRAVITE[pire] ? l.statut : pire), "OK");
    sections.push({ sectionId, lignes, charges, produits, resultat, statut });
  }

  alertes.sort((a, b) => GRAVITE[b.statut] - GRAVITE[a.statut] || b.realise - b.budgetADate - (a.realise - a.budgetADate));
  return { sections, alertes };
}

/** Budget proposé à partir d'une base (budget ou réalisé N-1), majoré d'un pourcentage et arrondi au millier. */
export function budgetDepuisBase(base: BudgetSaisi[], majorationPct: number): BudgetSaisi[] {
  return base
    .filter((b) => isRubriqueGestion(b.rubrique) && b.montant > 0)
    .map((b) => ({ ...b, montant: Math.round((b.montant * (1 + majorationPct / 100)) / 1000) * 1000 }));
}
