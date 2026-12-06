export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { withTenantGuard, WRITE_ROLES } from "@/lib/server/with-guard";
import { prisma } from "@/lib/server/prisma";
import { montantLigne, validerVentilationLigne, type PartSaisie } from "@/lib/analytique";
import { PartsSchema, auditAnalytique, badRequest, loadSections } from "@/lib/server/analytique";

async function findLigne(tenantId: string, ligneId: string | undefined) {
  if (!ligneId) return null;
  return prisma.ecritureLine.findFirst({
    where: { id: ligneId, ecriture: { tenantId } },
    include: {
      ecriture: { select: { id: true, piece: true, date: true, status: true, journal: true } },
      ventilations: { include: { section: { select: { code: true, libelle: true, axeId: true } } } },
    },
  });
}

/** GET /api/v1/analytique/ventilations/:ligneId — ventilation actuelle d'une ligne. */
export const GET = withTenantGuard(async (_req: NextRequest, { tenantId, params }) => {
  const ligne = await findLigne(tenantId, params?.ligneId);
  if (!ligne) return NextResponse.json({ error: "NOT_FOUND", message: "Ligne introuvable" }, { status: 404 });
  return NextResponse.json({
    ligne: {
      id: ligne.id,
      accountCode: ligne.accountCode,
      libelle: ligne.libelle,
      montant: montantLigne(Number(ligne.debit), Number(ligne.credit)),
      ecriture: ligne.ecriture,
    },
    ventilations: ligne.ventilations.map((v) => ({
      sectionId: v.sectionId,
      axeId: v.axeId,
      montant: Number(v.montant),
      section: v.section,
    })),
  });
});

const PutSchema = z.object({ parts: PartsSchema });

/** PUT /api/v1/analytique/ventilations/:ligneId — remplace la ventilation (parts vides = non affectée). */
export const PUT = withTenantGuard(
  async (req: NextRequest, { tenantId, userId, params }) => {
    try {
      const { parts } = PutSchema.parse(await req.json());
      const ligne = await findLigne(tenantId, params?.ligneId);
      if (!ligne) return NextResponse.json({ error: "NOT_FOUND", message: "Ligne introuvable" }, { status: 404 });
      if (ligne.ecriture.status === "CLOTURE") {
        return NextResponse.json(
          { error: "EXERCICE_CLOTURE", message: "Exercice clôturé : la ventilation ne peut plus être modifiée" },
          { status: 409 }
        );
      }

      const validees = validerVentilationLigne({
        accountCode: ligne.accountCode,
        montant: montantLigne(Number(ligne.debit), Number(ligne.credit)),
        parts: parts as PartSaisie[],
        sections: await loadSections(tenantId),
      });

      await prisma.$transaction([
        prisma.ventilation.deleteMany({ where: { ligneId: ligne.id, tenantId } }),
        prisma.ventilation.createMany({
          data: validees.map((v) => ({ tenantId, ligneId: ligne.id, axeId: v.axeId, sectionId: v.sectionId, montant: BigInt(v.montant) })),
        }),
      ]);
      await auditAnalytique(tenantId, userId, "ANALYTIQUE_VENTILATION", ligne.id, {
        piece: ligne.ecriture.piece,
        compte: ligne.accountCode,
        avant: ligne.ventilations.map((v) => ({ section: v.section.code, montant: Number(v.montant) })),
        apres: validees,
      });
      return NextResponse.json({ success: true, ventilations: validees });
    } catch (err) {
      const res = badRequest(err);
      if (res) return res;
      throw err;
    }
  },
  { roles: WRITE_ROLES }
);
