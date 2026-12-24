export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { withGuard } from "@/lib/server/with-guard";
import { idsHorsClients } from "@/lib/server/dossiers-hors-clients";
import { prisma } from "@/lib/server/prisma";

// GET /api/v1/admin/paiements?statut=EN_ATTENTE — paiements T-Money déclarés par les clients
export const GET = withGuard(
  async (req: NextRequest) => {
    const statut = req.nextUrl.searchParams.get("statut");
    const filtre = statut && ["EN_ATTENTE", "VALIDE", "REFUSE"].includes(statut) ? { statut } : {};
    const exclus = await idsHorsClients();
    const clients = req.nextUrl.searchParams.get("essai") === "1" ? {} : { tenantId: { notIn: exclus } };
    const [paiements, enAttente, essais] = await Promise.all([
      prisma.paiementAbonnement.findMany({
        where: { ...filtre, ...clients },
        orderBy: { createdAt: "desc" },
        take: 100,
        include: { tenant: { select: { name: true, plan: true, abonnementFin: true } } },
      }),
      prisma.paiementAbonnement.count({ where: { statut: "EN_ATTENTE", ...clients } }),
      prisma.paiementAbonnement.count({ where: { ...filtre, tenantId: { in: exclus } } }),
    ]);
    return NextResponse.json({ paiements, enAttente, essais });
  },
  { requireSuperAdmin: true }
);
