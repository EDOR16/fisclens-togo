import { prisma } from "@/lib/server/prisma";

/** Statuts d'écriture retenus pour les états et déclarations (les brouillons sont exclus). */
export const STATUTS_COMPTABILISES = ["VALIDE", "CLOTURE"];

export type ExerciceResolu = {
  exercice: number;
  debut: string; // YYYY-01-01
  fin: string; // YYYY-12-31
  exercicesDisponibles: number[];
};

/**
 * Résout l'exercice comptable demandé (exercice = année civile, usage SYSCOHADA courant).
 * Sans paramètre valide : l'année en cours si elle a des écritures validées,
 * sinon la plus récente qui en a (évite un état vide en début d'année).
 */
export async function resolveExercice(tenantId: string, requested?: string | null): Promise<ExerciceResolu> {
  const currentYear = new Date().getUTCFullYear();
  const rows = await prisma.$queryRaw<Array<{ y: string }>>`
    SELECT DISTINCT substring(e.date, 1, 4) AS y
    FROM ecritures e
    WHERE e."tenantId" = ${tenantId} AND e.status IN ('VALIDE', 'CLOTURE')
    ORDER BY y DESC
  `;
  const years = rows.map((r) => Number(r.y)).filter((y) => Number.isInteger(y) && y > 1900);

  let exercice: number;
  if (requested && /^\d{4}$/.test(requested) && Number(requested) > 1900 && Number(requested) <= currentYear + 1) {
    exercice = Number(requested);
  } else {
    exercice = years.includes(currentYear) || years.length === 0 ? currentYear : years[0];
  }

  const exercicesDisponibles = Array.from(new Set([currentYear, exercice, ...years])).sort((a, b) => b - a);
  return { exercice, debut: `${exercice}-01-01`, fin: `${exercice}-12-31`, exercicesDisponibles };
}
