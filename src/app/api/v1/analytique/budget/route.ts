export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { withTenantGuard, MANAGER_ROLES } from "@/lib/server/with-guard";
import { prisma } from "@/lib/server/prisma";
import { resolveExercice } from "@/lib/server/exercice";
import { auditAnalytique, badRequest } from "@/lib/server/analytique";
import { aujourdhui, controleAxe } from "@/lib/server/analytique-budget";
import { isRubriqueGestion } from "@/lib/analytique-budget";

/**
 * GET /api/v1/analytique/budget?axeId=&exercice=
 * Budget annuel, budget à date (prorata temporis), réalisé et alertes par section.
 */
export const GET = withTenantGuard(async (req: NextRequest, { tenantId }) => {
  const url = new URL(req.url);
  const ex = await resolveExercice(tenantId, url.searchParams.get("exercice"));
  // Le budget se prépare aussi pour l'exercice suivant
  const exercicesDisponibles = Array.from(new Set([new Date().getUTCFullYear() + 1, ...ex.exercicesDisponibles])).sort((a, b) => b - a);

  const axes = await prisma.axeAnalytique.findMany({
    where: { tenantId, archived: false },
    orderBy: [{ ordre: "asc" }, { createdAt: "asc" }],
    include: { sections: { where: { archived: false }, orderBy: { code: "asc" } } },
  });
  const base = {
    exercice: ex.exercice,
    exercicesDisponibles,
    axes: axes.map((a) => ({ id: a.id, code: a.code, libelle: a.libelle })),
  };
  if (axes.length === 0) return NextResponse.json({ ...base, axeId: null, sections: [], controle: null });

  const axe = axes.find((a) => a.id === url.searchParams.get("axeId")) ?? axes[0];
  const sectionIds = axe.sections.map((s) => s.id);
  const dateArrete = aujourdhui();
  const c = await controleAxe({ tenantId, axeId: axe.id, sectionIds, exercice: ex.exercice, dateArrete });

  return NextResponse.json({
    ...base,
    axeId: axe.id,
    sections: axe.sections.map((s) => ({ id: s.id, code: s.code, libelle: s.libelle })),
    dateArrete,
    prorata: c.prorata,
    aBudget: c.budgets.length > 0,
    controle: { sections: c.sections, alertes: c.alertes },
  });
});

const PutSchema = z.object({
  sectionId: z.string().min(1),
  exercice: z.number().int().min(2000).max(2100),
  lignes: z
    .array(
      z.object({
        rubrique: z.string().refine(isRubriqueGestion, "Rubrique SYSCOHADA de gestion à 2 chiffres (60 à 89)"),
        montant: z.number().int().min(0).max(1e15),
      })
    )
    .max(40),
});

/** PUT /api/v1/analytique/budget — remplace le budget d'une section pour un exercice. */
export const PUT = withTenantGuard(
  async (req: NextRequest, { tenantId, userId }) => {
    try {
      const { sectionId, exercice, lignes } = PutSchema.parse(await req.json()) as {
        sectionId: string; exercice: number; lignes: Array<{ rubrique: string; montant: number }>;
      };
      const section = await prisma.sectionAnalytique.findFirst({ where: { id: sectionId, tenantId }, select: { id: true, code: true } });
      if (!section) return NextResponse.json({ error: "NOT_FOUND", message: "Section introuvable" }, { status: 404 });
      const rubriques = lignes.map((l) => l.rubrique);
      if (new Set(rubriques).size !== rubriques.length) {
        return NextResponse.json({ error: "VALIDATION_ERROR", message: "Une rubrique apparaît deux fois" }, { status: 400 });
      }

      const aGarder = lignes.filter((l) => l.montant > 0);
      await prisma.$transaction(async (tx) => {
        await tx.budgetAnalytique.deleteMany({ where: { tenantId, sectionId, exercice } });
        if (aGarder.length > 0) {
          await tx.budgetAnalytique.createMany({
            data: aGarder.map((l) => ({ tenantId, sectionId, exercice, rubrique: l.rubrique, montant: BigInt(l.montant) })),
          });
        }
      });
      await auditAnalytique(tenantId, userId, "SET_BUDGET_ANALYTIQUE", sectionId, { section: section.code, exercice, lignes: aGarder });
      return NextResponse.json({ ok: true, lignes: aGarder.length });
    } catch (err) {
      const res = badRequest(err);
      if (res) return res;
      throw err;
    }
  },
  { roles: MANAGER_ROLES }
);
