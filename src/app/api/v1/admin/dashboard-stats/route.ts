export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { withGuard } from "@/lib/server/with-guard";
import { prisma } from "@/lib/server/prisma";
import { DOSSIER_INTERNE } from "@/lib/admin/commercial";

/**
 * Compteurs de la plateforme pour le tableau de bord de l'administrateur.
 * Aucune donnée d'un client n'est lue ici : ni nom, ni NIF, ni écriture, ni montant.
 */
export const GET = withGuard(
  async () => {
    const [totalTenants, totalUsers] = await Promise.all([
      prisma.tenant.count({ where: { id: { not: DOSSIER_INTERNE } } }),
      prisma.user.count(),
    ]);
    return NextResponse.json({ platformStats: { totalTenants, totalUsers } });
  },
  { requireSuperAdmin: true }
);
