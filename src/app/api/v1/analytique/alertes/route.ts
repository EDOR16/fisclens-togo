export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { withTenantGuard } from "@/lib/server/with-guard";
import { prisma } from "@/lib/server/prisma";
import { lignesGestion } from "@/lib/server/analytique";
import { aujourdhui, controleAxe } from "@/lib/server/analytique-budget";

/**
 * GET /api/v1/analytique/alertes — alertes budgétaires de l'exercice en cours,
 * tous axes confondus (pour le tableau de bord). Vide si aucun budget n'est saisi.
 */
export const GET = withTenantGuard(async (_req: NextRequest, { tenantId }) => {
  const dateArrete = aujourdhui();
  const exercice = Number(dateArrete.slice(0, 4));

  const axes = await prisma.axeAnalytique.findMany({
    where: { tenantId, archived: false, sections: { some: { archived: false, budgets: { some: { exercice } } } } },
    include: { sections: { where: { archived: false }, select: { id: true, code: true, libelle: true } } },
  });
  if (axes.length === 0) return NextResponse.json({ exercice, total: 0, depassements: 0, alertes: [] });

  const lignes = await lignesGestion(tenantId, exercice, false);
  const alertes = [];
  for (const axe of axes) {
    const c = await controleAxe({ tenantId, axeId: axe.id, sectionIds: axe.sections.map((s) => s.id), exercice, dateArrete, lignes });
    for (const a of c.alertes) {
      const s = axe.sections.find((x) => x.id === a.sectionId);
      alertes.push({ ...a, axe: { id: axe.id, code: axe.code }, section: { code: s?.code ?? "?", libelle: s?.libelle ?? "" } });
    }
  }
  alertes.sort((a, b) => (a.statut === b.statut ? 0 : a.statut === "DEPASSE" ? -1 : 1));

  return NextResponse.json({
    exercice,
    total: alertes.length,
    depassements: alertes.filter((a) => a.statut === "DEPASSE").length,
    alertes: alertes.slice(0, 10),
  });
});
