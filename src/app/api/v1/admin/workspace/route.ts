export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { periodeValide } from "@/lib/admin/commercial";
import { analyserAbonnements } from "@/lib/admin/workspace-abonnements";
import { withGuard } from "@/lib/server/with-guard";
import { prisma } from "@/lib/server/prisma";

// GET /api/v1/admin/workspace?mois=12 — analyse des paiements d'abonnement, en totaux seulement
export const GET = withGuard(
  async (req: NextRequest) => {
    const [paiements, dossiers] = await Promise.all([
      prisma.paiementAbonnement.findMany({
        select: { tenantId: true, plan: true, mois: true, montant: true, statut: true, traiteLe: true, createdAt: true },
      }),
      prisma.tenant.findMany({ select: { id: true, plan: true, pays: true, abonnementFin: true } }),
    ]);
    const analyse = analyserAbonnements({ paiements, dossiers }, periodeValide(req.nextUrl.searchParams.get("mois")));
    return NextResponse.json(analyse, { headers: { "Cache-Control": "no-store" } });
  },
  { requireSuperAdmin: true }
);
