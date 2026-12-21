import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/server/prisma";
import { withGuard } from "@/lib/server/with-guard";
import { ABONNEMENT_BIBLIOTHEQUE, accesBibliothequeComplet } from "@/lib/bibliotheque/acces";

/** Réponse 402 si l'utilisateur n'a aucun dossier abonné ; null s'il a accès. */
async function refusSansAbonnement(userId: string, isSuperAdmin: boolean): Promise<NextResponse | null> {
  if (isSuperAdmin) return null;
  const liens = await prisma.userTenant.findMany({
    where: { userId },
    select: { tenant: { select: { abonnementFin: true } } },
  });
  if (accesBibliothequeComplet(liens.map((l) => l.tenant))) return null;
  return NextResponse.json(
    { error: "ABONNEMENT_REQUIS", message: "Cette partie de la bibliothèque est réservée aux abonnés." },
    { status: 402 }
  );
}

type Contexte = { params: Record<string, string> };

/**
 * Route de la partie abonnés : connexion et dossier abonné exigés, sauf tant que
 * l'abonnement de la bibliothèque est suspendu (route alors ouverte à tous).
 */
export function reserveAuxAbonnes(handler: (req: NextRequest, ctx: Contexte) => Promise<NextResponse> | NextResponse) {
  if (!ABONNEMENT_BIBLIOTHEQUE) return async (req: NextRequest, ctx: Contexte): Promise<NextResponse> => handler(req, ctx);
  return withGuard(
    async (req, { params, userId, isSuperAdmin }) => (await refusSansAbonnement(userId, isSuperAdmin)) ?? handler(req, { params }),
    { requireTenant: false }
  );
}
