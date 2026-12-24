export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { periodeValide } from "@/lib/admin/commercial";
import { calculerGains } from "@/lib/admin/gains";
import { withGuard } from "@/lib/server/with-guard";
import { idsHorsClients } from "@/lib/server/dossiers-hors-clients";
import { prisma } from "@/lib/server/prisma";

/** La table des ventes se crée à la main : tant qu'elle manque (P2021), les abonnements restent lisibles. */
async function lireVentes() {
  try {
    return await prisma.venteFisclens.findMany({
      select: { id: true, type: true, libelle: true, montant: true, moyen: true, dateVente: true },
      orderBy: [{ dateVente: "desc" }, { createdAt: "desc" }],
    });
  } catch (e) {
    if ((e as { code?: string })?.code === "P2021") return null;
    throw e;
  }
}

// GET /api/v1/admin/dashboard-stats?mois=12 — ce que gagne FiscLens. Aucune donnée d'un client n'est renvoyée.
export const GET = withGuard(
  async (req: NextRequest) => {
    const [paiements, ventes, exclus] = await Promise.all([
      prisma.paiementAbonnement.findMany({
        select: { tenantId: true, plan: true, montant: true, statut: true, traiteLe: true, createdAt: true },
      }),
      lireVentes(),
      idsHorsClients(),
    ]);
    const gains = calculerGains({ paiements: paiements.filter((p) => !exclus.includes(p.tenantId)), ventes }, periodeValide(req.nextUrl.searchParams.get("mois")));
    return NextResponse.json(gains, { headers: { "Cache-Control": "no-store" } });
  },
  { requireSuperAdmin: true }
);
