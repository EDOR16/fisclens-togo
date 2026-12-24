import { dossiersHorsClients } from "@/lib/admin/comptes-essai";
import { prisma } from "@/lib/server/prisma";

/** Identifiants des dossiers d'essai, de démonstration ou du propriétaire. */
export async function idsHorsClients(): Promise<string[]> {
  return dossiersHorsClients(
    await prisma.tenant.findMany({
      select: { id: true, userTenants: { select: { user: { select: { email: true, isSuperAdmin: true } } } } },
    })
  );
}
