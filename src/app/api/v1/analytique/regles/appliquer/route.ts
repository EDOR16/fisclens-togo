export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { withTenantGuard, WRITE_ROLES } from "@/lib/server/with-guard";
import { prisma } from "@/lib/server/prisma";
import { appliquerRegles, auditAnalytique, badRequest, loadRegles, loadSections, ventilationsDepuisRegles } from "@/lib/server/analytique";

const BodySchema = z.object({
  exercice: z.string().regex(/^\d{4}$/, "Exercice sur 4 chiffres"),
  simulation: z.boolean().optional(),
});

/**
 * POST /api/v1/analytique/regles/appliquer — ventilation en lot : applique les
 * règles aux lignes de l'exercice encore non ventilées (axe par axe). Les
 * ventilations existantes et les écritures clôturées ne sont jamais modifiées.
 * `simulation: true` compte les lignes concernées sans rien écrire.
 */
export const POST = withTenantGuard(
  async (req: NextRequest, { tenantId, userId }) => {
    try {
      const { exercice, simulation } = BodySchema.parse(await req.json()) as { exercice: string; simulation?: boolean };
      const [regles, sections] = await Promise.all([loadRegles(tenantId), loadSections(tenantId)]);
      if (regles.length === 0) return NextResponse.json({ lignesConcernees: 0, lignesVentilees: 0, simulation: !!simulation });

      const lignes = await prisma.ecritureLine.findMany({
        where: {
          ecriture: { tenantId, status: { not: "CLOTURE" }, date: { startsWith: exercice } },
          OR: [{ accountCode: { startsWith: "6" } }, { accountCode: { startsWith: "7" } }, { accountCode: { startsWith: "8" } }],
        },
        select: { id: true, accountCode: true, debit: true, credit: true, ventilations: { select: { axeId: true } } },
      });
      const aVentiler = lignes.map((l) => ({
        id: l.id,
        accountCode: l.accountCode,
        debit: l.debit,
        credit: l.credit,
        axesDejaVentiles: Array.from(new Set(l.ventilations.map((v) => v.axeId))),
      }));

      if (simulation) {
        const { lignesTouchees } = ventilationsDepuisRegles(tenantId, aVentiler, regles, sections);
        return NextResponse.json({ lignesConcernees: lignesTouchees, lignesVentilees: 0, simulation: true });
      }

      const n = await prisma.$transaction((tx) => appliquerRegles(tx, tenantId, aVentiler, regles, sections), { timeout: 30_000 });
      await auditAnalytique(tenantId, userId, "APPLIQUER_REGLES_VENTILATION", exercice, { lignesVentilees: n });
      return NextResponse.json({ lignesConcernees: n, lignesVentilees: n, simulation: false });
    } catch (err) {
      const res = badRequest(err);
      if (res) return res;
      throw err;
    }
  },
  { roles: WRITE_ROLES }
);
