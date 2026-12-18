import { NextResponse } from "next/server";
import { prisma } from "@/lib/server/prisma";
import { accesBibliothequeComplet } from "@/lib/bibliotheque/acces";

/** Réponse 402 si l'utilisateur n'a aucun dossier abonné ; null s'il a accès. */
export async function refusSansAbonnement(userId: string, isSuperAdmin: boolean): Promise<NextResponse | null> {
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
