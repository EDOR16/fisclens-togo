import { prisma } from "@/lib/server/prisma";
import { lignesGestion } from "@/lib/server/analytique";
import { resultatParSection, type ResultatAnalytique } from "@/lib/analytique";
import { controleBudgetaire, prorataExercice, type BudgetSaisi } from "@/lib/analytique-budget";

/** Date du jour (UTC) au format YYYY-MM-DD. */
export function aujourdhui(): string {
  return new Date().toISOString().slice(0, 10);
}

export async function budgetsAxe(tenantId: string, sectionIds: string[], exercice: number): Promise<BudgetSaisi[]> {
  if (sectionIds.length === 0) return [];
  const rows = await prisma.budgetAnalytique.findMany({
    where: { tenantId, exercice, sectionId: { in: sectionIds } },
    select: { sectionId: true, rubrique: true, montant: true },
  });
  return rows.map((r) => ({ sectionId: r.sectionId, rubrique: r.rubrique, montant: Number(r.montant) }));
}

type LignesGestion = Awaited<ReturnType<typeof lignesGestion>>;

/** Contrôle budgétaire d'un axe : réalisé (écritures validées) vs budget à date. */
export async function controleAxe(params: {
  tenantId: string;
  axeId: string;
  sectionIds: string[];
  exercice: number;
  dateArrete: string;
  lignes?: LignesGestion;
}) {
  const { tenantId, axeId, sectionIds, exercice, dateArrete } = params;
  const [budgets, lignes] = await Promise.all([
    budgetsAxe(tenantId, sectionIds, exercice),
    params.lignes ? Promise.resolve(params.lignes) : lignesGestion(tenantId, exercice, false),
  ]);
  const realise: ResultatAnalytique = resultatParSection(lignes, axeId, sectionIds);
  const prorata = prorataExercice(exercice, dateArrete);
  return { budgets, realise, prorata, ...controleBudgetaire({ sectionIds, budgets, realise, prorata }) };
}
