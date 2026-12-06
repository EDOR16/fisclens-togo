export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { withTenantGuard, MANAGER_ROLES } from "@/lib/server/with-guard";
import { prisma } from "@/lib/server/prisma";
import { auditAnalytique, badRequest, lignesGestion } from "@/lib/server/analytique";
import { budgetsAxe } from "@/lib/server/analytique-budget";
import { resultatParSection } from "@/lib/analytique";
import { budgetDepuisBase, type BudgetSaisi } from "@/lib/analytique-budget";

const BodySchema = z.object({
  axeId: z.string().min(1),
  exercice: z.number().int().min(2000).max(2100),
  source: z.enum(["BUDGET", "REALISE"]),
  depuis: z.number().int().min(2000).max(2100),
  majoration: z.number().min(-90).max(500).default(0),
  ecraser: z.boolean().default(false),
});

/**
 * POST /api/v1/analytique/budget/initialiser — prépare le budget d'un exercice
 * pour toutes les sections actives d'un axe, à partir du budget ou du réalisé
 * (écritures validées) d'un autre exercice, majoré d'un pourcentage.
 * Sans `ecraser`, les sections qui ont déjà un budget sont laissées telles quelles.
 */
export const POST = withTenantGuard(
  async (req: NextRequest, { tenantId, userId }) => {
    try {
      const body = BodySchema.parse(await req.json()) as {
        axeId: string; exercice: number; source: "BUDGET" | "REALISE"; depuis: number; majoration: number; ecraser: boolean;
      };
      if (body.depuis === body.exercice) {
        return NextResponse.json({ error: "VALIDATION_ERROR", message: "Choisissez un exercice source différent" }, { status: 400 });
      }
      const axe = await prisma.axeAnalytique.findFirst({
        where: { id: body.axeId, tenantId, archived: false },
        include: { sections: { where: { archived: false }, select: { id: true } } },
      });
      if (!axe) return NextResponse.json({ error: "NOT_FOUND", message: "Axe introuvable" }, { status: 404 });
      const sectionIds = axe.sections.map((s) => s.id);

      let base: BudgetSaisi[];
      if (body.source === "BUDGET") {
        base = await budgetsAxe(tenantId, sectionIds, body.depuis);
      } else {
        const r = resultatParSection(await lignesGestion(tenantId, body.depuis, false), axe.id, sectionIds);
        base = sectionIds.flatMap((sectionId) =>
          r.rubriques.map((x) => ({ sectionId, rubrique: x.compte, montant: x.parSection[sectionId] ?? 0 }))
        );
      }
      const propose = budgetDepuisBase(base, body.majoration);

      const existants = new Set(
        (await prisma.budgetAnalytique.findMany({
          where: { tenantId, exercice: body.exercice, sectionId: { in: sectionIds } },
          select: { sectionId: true },
          distinct: ["sectionId"],
        })).map((b) => b.sectionId)
      );
      const cibles = sectionIds.filter((id) => propose.some((p) => p.sectionId === id) && (body.ecraser || !existants.has(id)));

      await prisma.$transaction(async (tx) => {
        if (cibles.length === 0) return;
        await tx.budgetAnalytique.deleteMany({ where: { tenantId, exercice: body.exercice, sectionId: { in: cibles } } });
        await tx.budgetAnalytique.createMany({
          data: propose
            .filter((p) => cibles.includes(p.sectionId))
            .map((p) => ({ tenantId, sectionId: p.sectionId, exercice: body.exercice, rubrique: p.rubrique, montant: BigInt(p.montant) })),
        });
      });
      await auditAnalytique(tenantId, userId, "INIT_BUDGET_ANALYTIQUE", axe.id, { ...body, sections: cibles.length });

      return NextResponse.json({
        sectionsInitialisees: cibles.length,
        sectionsIgnorees: sectionIds.filter((id) => existants.has(id) && !cibles.includes(id)).length,
        sansDonnees: sectionIds.filter((id) => !propose.some((p) => p.sectionId === id)).length,
      });
    } catch (err) {
      const res = badRequest(err);
      if (res) return res;
      throw err;
    }
  },
  { roles: MANAGER_ROLES }
);
