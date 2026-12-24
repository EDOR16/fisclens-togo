import type { NextRequest } from "next/server";
import { prisma } from "@/lib/server/prisma";
import { clientIp } from "@/lib/server/rate-limit";

export type MoyenConnexion = "MOT_DE_PASSE" | "GOOGLE" | "DOUBLE_AUTH" | "INSCRIPTION" | "INVITATION";

/**
 * Inscrit l'ouverture d'une session au journal d'audit. À appeler partout où le
 * cookie fl_token est posé. Une panne du journal n'empêche pas de se connecter.
 */
export async function journaliserConnexion(
  req: NextRequest,
  { userId, tenantId, moyen }: { userId: string; tenantId: string; moyen: MoyenConnexion }
): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        tenantId: tenantId || null,
        userId,
        action: "CONNEXION",
        entity: "USER",
        entityId: userId,
        details: JSON.stringify({ moyen, ip: clientIp(req) }),
      },
    });
  } catch (e) {
    console.error("[JOURNAL_CONNEXION_ERROR]", e);
  }
}
