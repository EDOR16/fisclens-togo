export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { periodeValide } from "@/lib/admin/commercial";
import { analyserAbonnements } from "@/lib/admin/workspace-abonnements";
import { withGuard } from "@/lib/server/with-guard";
import { idsHorsClients } from "@/lib/server/dossiers-hors-clients";
import { prisma } from "@/lib/server/prisma";

// GET /api/v1/admin/workspace?mois=12 — analyse des paiements d'abonnement, en totaux seulement
export const GET = withGuard(
  async (req: NextRequest) => {
    const [paiements, dossiers, exclus] = await Promise.all([
      prisma.paiementAbonnement.findMany({
        select: { tenantId: true, plan: true, mois: true, montant: true, statut: true, traiteLe: true, createdAt: true },
      }),
      prisma.tenant.findMany({ select: { id: true, plan: true, pays: true, abonnementFin: true } }),
      idsHorsClients(),
    ]);
    const client = (id: string) => !exclus.includes(id);
    const analyse = analyserAbonnements({ paiements: paiements.filter((p) => client(p.tenantId)), dossiers: dossiers.filter((d) => client(d.id)) }, periodeValide(req.nextUrl.searchParams.get("mois")));
    return NextResponse.json(analyse, { headers: { "Cache-Control": "no-store" } });
  },
  { requireSuperAdmin: true }
);
