export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { withTenantGuard, MANAGER_ROLES } from "@/lib/server/with-guard";
import { prisma } from "@/lib/server/prisma";
import { CodeSchema, LibelleSchema, auditAnalytique, badRequest, isUniqueViolation } from "@/lib/server/analytique";

const CreateSectionSchema = z.object({ axeId: z.string().min(1), code: CodeSchema, libelle: LibelleSchema });

/** POST /api/v1/analytique/sections — ajouter une section à un axe du dossier. */
export const POST = withTenantGuard(
  async (req: NextRequest, { tenantId, userId }) => {
    try {
      const data = CreateSectionSchema.parse(await req.json());
      const axe = await prisma.axeAnalytique.findFirst({ where: { id: data.axeId, tenantId } });
      if (!axe) return NextResponse.json({ error: "NOT_FOUND", message: "Axe introuvable" }, { status: 404 });
      if (axe.archived) {
        return NextResponse.json({ error: "AXE_ARCHIVE", message: "Réactivez l'axe avant d'y ajouter une section" }, { status: 400 });
      }
      const section = await prisma.sectionAnalytique.create({
        data: { tenantId, axeId: axe.id, code: data.code, libelle: data.libelle },
      });
      await auditAnalytique(tenantId, userId, "ANALYTIQUE_SECTION_CREEE", section.id, {
        axe: axe.code, code: section.code, libelle: section.libelle,
      });
      return NextResponse.json({ section }, { status: 201 });
    } catch (err) {
      if (isUniqueViolation(err)) {
        return NextResponse.json({ error: "CODE_EXISTANT", message: "Une section de cet axe porte déjà ce code" }, { status: 409 });
      }
      const res = badRequest(err);
      if (res) return res;
      throw err;
    }
  },
  { roles: MANAGER_ROLES }
);
