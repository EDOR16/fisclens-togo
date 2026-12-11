export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { withGuard } from "@/lib/server/with-guard";
import { prisma } from "@/lib/server/prisma";

// GET /api/v1/admin/paiements?statut=EN_ATTENTE — paiements T-Money déclarés par les clients
export const GET = withGuard(
  async (req: NextRequest) => {
    const statut = req.nextUrl.searchParams.get("statut");
    const where = statut && ["EN_ATTENTE", "VALIDE", "REFUSE"].includes(statut) ? { statut } : {};
    const [paiements, enAttente] = await Promise.all([
      prisma.paiementAbonnement.findMany({
        where,
        orderBy: { createdAt: "desc" },
        take: 100,
        include: { tenant: { select: { name: true, plan: true, abonnementFin: true } } },
      }),
      prisma.paiementAbonnement.count({ where: { statut: "EN_ATTENTE" } }),
    ]);
    return NextResponse.json({ paiements, enAttente });
  },
  { requireSuperAdmin: true }
);
