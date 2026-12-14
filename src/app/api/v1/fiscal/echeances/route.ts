export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { withTenantGuard, WRITE_ROLES } from "@/lib/server/with-guard";
import { prisma } from "@/lib/server/prisma";
import { computeEcheances, occurrenceByKey } from "@/lib/server/echeances";

const STANDARD_REGIMES = ["REEL_NORMAL", "RSI", "TPU"];

/**
 * GET /api/v1/fiscal/echeances
 * Échéancier du dossier calculé depuis le référentiel fiscal (60 jours passés → 13 mois à venir).
 */
export const GET = withTenantGuard(async (_req: NextRequest, { tenantId }) => {
  const today = new Date().toISOString().slice(0, 10); // Lomé = UTC

  const [tenant, obligations] = await Promise.all([
    prisma.tenant.findUnique({ where: { id: tenantId }, select: { regime: true } }),
    prisma.calendarObligation.findMany({
      where: { tenantId },
      select: { key: true, label: true, dueDate: true, freq: true, legalRef: true, status: true, regime: true },
    }),
  ]);
  const regime = tenant?.regime ?? "REEL_NORMAL";

  const echeances = computeEcheances({
    regime,
    today,
    transmittedKeys: new Set(obligations.filter((o) => o.status === "TRANSMIS").map((o) => o.key)),
    custom: obligations.filter((o) => !STANDARD_REGIMES.includes(o.regime)),
    pastDays: 60,
    horizonDays: 400,
    limit: 500,
    keepPastTransmitted: true,
  });

  return NextResponse.json({ today, regime, echeances });
}, { calculsFiscaux: true });

const MarkSchema = z.object({
  key: z.string().trim().min(1).max(100),
  transmise: z.boolean(),
});

/**
 * POST /api/v1/fiscal/echeances
 * Marque une échéance comme transmise à l'OTR / la CNSS (ou annule ce marquage).
 */
export const POST = withTenantGuard(
  async (req: NextRequest, { tenantId, userId }) => {
    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: "INVALID_JSON" }, { status: 400 });
    }
    const parsed = MarkSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "VALIDATION_ERROR", details: parsed.error.format() }, { status: 400 });
    }
    const { key, transmise } = parsed.data;
    const status = transmise ? "TRANSMIS" : "A_JOUR";

    const updated = await prisma.calendarObligation.updateMany({
      where: { tenantId, key },
      data: { status },
    });

    if (updated.count === 0) {
      // Échéance du référentiel jamais enregistrée en base : on la crée.
      const tenant = await prisma.tenant.findUnique({ where: { id: tenantId }, select: { regime: true } });
      const regime = tenant?.regime ?? "REEL_NORMAL";
      const occ = occurrenceByKey(regime, key);
      if (!occ) {
        return NextResponse.json({ error: "NOT_FOUND", message: "Échéance inconnue pour ce dossier" }, { status: 404 });
      }
      await prisma.calendarObligation.create({
        data: {
          tenantId,
          key: occ.key,
          label: occ.label,
          regime,
          freq: occ.freq,
          dueDate: occ.dueDate,
          legalRef: occ.legalRef,
          status,
        },
      });
    }

    await prisma.auditLog.create({
      data: {
        tenantId,
        userId,
        action: transmise ? "ECHEANCE_TRANSMISE" : "ECHEANCE_REOUVERTE",
        entity: "CALENDAR_OBLIGATION",
        entityId: key,
        details: JSON.stringify({ key, status }),
      },
    });

    return NextResponse.json({ success: true, key, status });
  },
  { roles: WRITE_ROLES, calculsFiscaux: true }
);
