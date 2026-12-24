export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { withGuard } from "@/lib/server/with-guard";
import { idsHorsClients } from "@/lib/server/dossiers-hors-clients";
import { prisma } from "@/lib/server/prisma";
import { estCompteEssai } from "@/lib/admin/comptes-essai";
import { donneesCommerciales, periodeValide } from "@/lib/admin/commercial";

// GET /api/v1/admin/commercial?mois=12 — clients, abonnements et chiffre d'affaires de FiscLens
export const GET = withGuard(
  async (req: NextRequest) => {
    const [dossiers, utilisateurs, paiements, exclus] = await Promise.all([
      prisma.tenant.findMany({
        orderBy: { createdAt: "desc" },
        select: { id: true, name: true, plan: true, pays: true, abonnementFin: true, createdAt: true },
      }),
      prisma.user.findMany({
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          name: true,
          email: true,
          isSuperAdmin: true,
          createdAt: true,
          userTenants: { select: { role: true, tenantId: true } },
        },
      }),
      prisma.paiementAbonnement.findMany({
        select: { tenantId: true, plan: true, montant: true, statut: true, traiteLe: true, createdAt: true },
      }),
      idsHorsClients(),
    ]);
    const donnees = donneesCommerciales(
      {
        dossiers: dossiers.filter((d) => !exclus.includes(d.id)),
        utilisateurs: utilisateurs.filter((u) => u.isSuperAdmin || !estCompteEssai(u.email)),
        paiements,
      },
      periodeValide(req.nextUrl.searchParams.get("mois"))
    );
    return NextResponse.json(donnees, { headers: { "Cache-Control": "no-store" } });
  },
  { requireSuperAdmin: true }
);
