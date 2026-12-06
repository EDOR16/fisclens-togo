export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { withTenantGuard, MANAGER_ROLES } from "@/lib/server/with-guard";
import { prisma } from "@/lib/server/prisma";
import { MAX_AXES_PAR_DOSSIER } from "@/lib/analytique";
import { LibelleSchema, auditAnalytique, badRequest } from "@/lib/server/analytique";

const PatchAxeSchema = z.object({ libelle: LibelleSchema.optional(), archived: z.boolean().optional() });

/** PATCH /api/v1/analytique/axes/:id — renommer, archiver ou réactiver un axe. */
export const PATCH = withTenantGuard(
  async (req: NextRequest, { tenantId, userId, params }) => {
    try {
      const data = PatchAxeSchema.parse(await req.json());
      const axe = await prisma.axeAnalytique.findFirst({ where: { id: params?.id, tenantId } });
      if (!axe) return NextResponse.json({ error: "NOT_FOUND", message: "Axe introuvable" }, { status: 404 });

      if (data.archived === false && axe.archived) {
        const actifs = await prisma.axeAnalytique.count({ where: { tenantId, archived: false } });
        if (actifs >= MAX_AXES_PAR_DOSSIER) {
          return NextResponse.json(
            { error: "LIMITE_AXES", message: `${MAX_AXES_PAR_DOSSIER} axes actifs au maximum par dossier` },
            { status: 400 }
          );
        }
      }

      const updated = await prisma.axeAnalytique.update({ where: { id: axe.id }, data });
      await auditAnalytique(tenantId, userId, "ANALYTIQUE_AXE_MODIFIE", axe.id, data);
      return NextResponse.json({ axe: updated });
    } catch (err) {
      const res = badRequest(err);
      if (res) return res;
      throw err;
    }
  },
  { roles: MANAGER_ROLES }
);
