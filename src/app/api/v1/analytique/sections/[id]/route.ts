export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { withTenantGuard, MANAGER_ROLES } from "@/lib/server/with-guard";
import { prisma } from "@/lib/server/prisma";
import { LibelleSchema, auditAnalytique, badRequest } from "@/lib/server/analytique";

const PatchSectionSchema = z.object({ libelle: LibelleSchema.optional(), archived: z.boolean().optional() });

/** PATCH /api/v1/analytique/sections/:id — renommer, archiver ou réactiver. */
export const PATCH = withTenantGuard(
  async (req: NextRequest, { tenantId, userId, params }) => {
    try {
      const data = PatchSectionSchema.parse(await req.json());
      const section = await prisma.sectionAnalytique.findFirst({ where: { id: params?.id, tenantId } });
      if (!section) return NextResponse.json({ error: "NOT_FOUND", message: "Section introuvable" }, { status: 404 });
      const updated = await prisma.sectionAnalytique.update({ where: { id: section.id }, data });
      await auditAnalytique(tenantId, userId, "ANALYTIQUE_SECTION_MODIFIEE", section.id, data);
      return NextResponse.json({ section: updated });
    } catch (err) {
      const res = badRequest(err);
      if (res) return res;
      throw err;
    }
  },
  { roles: MANAGER_ROLES }
);

/** DELETE /api/v1/analytique/sections/:id — uniquement si aucune ligne n'y est ventilée (sinon : archiver). */
export const DELETE = withTenantGuard(
  async (_req: NextRequest, { tenantId, userId, params }) => {
    const section = await prisma.sectionAnalytique.findFirst({
      where: { id: params?.id, tenantId },
      include: { _count: { select: { ventilations: true } } },
    });
    if (!section) return NextResponse.json({ error: "NOT_FOUND", message: "Section introuvable" }, { status: 404 });
    if (section._count.ventilations > 0) {
      return NextResponse.json(
        { error: "SECTION_UTILISEE", message: "Des écritures sont ventilées sur cette section : archivez-la plutôt" },
        { status: 409 }
      );
    }
    await prisma.sectionAnalytique.delete({ where: { id: section.id } });
    await auditAnalytique(tenantId, userId, "ANALYTIQUE_SECTION_SUPPRIMEE", section.id, { code: section.code });
    return NextResponse.json({ success: true });
  },
  { roles: MANAGER_ROLES }
);
