export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { withTenantGuard, MANAGER_ROLES } from "@/lib/server/with-guard";
import { prisma } from "@/lib/server/prisma";
import { MAX_AXES_PAR_DOSSIER } from "@/lib/analytique";
import { CodeSchema, LibelleSchema, auditAnalytique, badRequest, isUniqueViolation } from "@/lib/server/analytique";

/** GET /api/v1/analytique/axes — axes du dossier, leurs sections et le nombre de ventilations. */
export const GET = withTenantGuard(async (_req: NextRequest, { tenantId }) => {
  const axes = await prisma.axeAnalytique.findMany({
    where: { tenantId },
    orderBy: [{ archived: "asc" }, { ordre: "asc" }, { createdAt: "asc" }],
    include: {
      sections: {
        orderBy: [{ archived: "asc" }, { code: "asc" }],
        include: { _count: { select: { ventilations: true } } },
      },
    },
  });

  return NextResponse.json({
    maxAxes: MAX_AXES_PAR_DOSSIER,
    axes: axes.map((a) => ({
      id: a.id,
      code: a.code,
      libelle: a.libelle,
      archived: a.archived,
      sections: a.sections.map((s) => ({
        id: s.id,
        code: s.code,
        libelle: s.libelle,
        archived: s.archived,
        nbVentilations: s._count.ventilations,
      })),
    })),
  });
});

const CreateAxeSchema = z.object({ code: CodeSchema, libelle: LibelleSchema });

/** POST /api/v1/analytique/axes — créer un axe (3 axes actifs au maximum). */
export const POST = withTenantGuard(
  async (req: NextRequest, { tenantId, userId }) => {
    try {
      const data = CreateAxeSchema.parse(await req.json());
      const actifs = await prisma.axeAnalytique.count({ where: { tenantId, archived: false } });
      if (actifs >= MAX_AXES_PAR_DOSSIER) {
        return NextResponse.json(
          { error: "LIMITE_AXES", message: `${MAX_AXES_PAR_DOSSIER} axes actifs au maximum par dossier` },
          { status: 400 }
        );
      }
      const axe = await prisma.axeAnalytique.create({
        data: { tenantId, code: data.code, libelle: data.libelle, ordre: actifs + 1 },
      });
      await auditAnalytique(tenantId, userId, "ANALYTIQUE_AXE_CREE", axe.id, { code: axe.code, libelle: axe.libelle });
      return NextResponse.json({ axe }, { status: 201 });
    } catch (err) {
      if (isUniqueViolation(err)) {
        return NextResponse.json({ error: "CODE_EXISTANT", message: "Un axe porte déjà ce code" }, { status: 409 });
      }
      const res = badRequest(err);
      if (res) return res;
      throw err;
    }
  },
  { roles: MANAGER_ROLES }
);
