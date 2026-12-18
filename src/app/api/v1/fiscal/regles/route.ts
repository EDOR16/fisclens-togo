export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { prisma } from "@/lib/server/prisma";
import { withGuard } from "@/lib/server/with-guard";
import { reglesDuPays } from "@/lib/pays/regles-pays";

/**
 * Règles fiscales et sociales enregistrées pour le pays du dossier : taux,
 * barèmes, références légales et statut de validation. Consultation seule,
 * aucun impôt n'est calculé : la route est ouverte à tous les pays préparés.
 */
export const GET = withGuard(async (req, { tenantId }) => {
  if (!tenantId) {
    return NextResponse.json({ error: "NO_TENANT", message: "Aucun dossier sélectionné" }, { status: 400 });
  }
  const tenant = await prisma.tenant.findUnique({ where: { id: tenantId }, select: { pays: true } });
  const demandee = new URL(req.url).searchParams.get("date");
  const date = demandee && /^\d{4}-\d{2}-\d{2}$/.test(demandee) ? demandee : new Date().toISOString().slice(0, 10);
  return NextResponse.json(reglesDuPays(tenant?.pays ?? "TG", date));
});
