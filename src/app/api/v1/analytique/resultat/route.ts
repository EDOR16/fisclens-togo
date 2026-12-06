export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { withTenantGuard } from "@/lib/server/with-guard";
import { prisma } from "@/lib/server/prisma";
import { resolveExercice } from "@/lib/server/exercice";
import { lignesGestion } from "@/lib/server/analytique";
import { resultatParSection } from "@/lib/analytique";

/**
 * GET /api/v1/analytique/resultat?axeId=&exercice=&brouillons=1
 * Compte de résultat analytique d'un axe : charges, produits et résultat par
 * section, avec la colonne « Non affecté ». Par défaut, écritures validées seulement.
 */
export const GET = withTenantGuard(async (req: NextRequest, { tenantId }) => {
  const url = new URL(req.url);
  const avecBrouillons = url.searchParams.get("brouillons") === "1";
  const ex = await resolveExercice(tenantId, url.searchParams.get("exercice"));

  const axes = await prisma.axeAnalytique.findMany({
    where: { tenantId },
    orderBy: [{ archived: "asc" }, { ordre: "asc" }, { createdAt: "asc" }],
    include: { sections: { orderBy: [{ archived: "asc" }, { code: "asc" }] } },
  });
  const base = {
    exercice: ex.exercice,
    exercicesDisponibles: ex.exercicesDisponibles,
    periode: { debut: ex.debut, fin: ex.fin },
    avecBrouillons,
    axes: axes.map((a) => ({ id: a.id, code: a.code, libelle: a.libelle, archived: a.archived })),
  };
  if (axes.length === 0) return NextResponse.json({ ...base, axeId: null, sections: {}, resultat: null });

  const demande = url.searchParams.get("axeId");
  const axe = axes.find((a) => a.id === demande) ?? axes.find((a) => !a.archived) ?? axes[0];

  const lignes = await lignesGestion(tenantId, ex.exercice, avecBrouillons);
  const resultat = resultatParSection(
    lignes,
    axe.id,
    axe.sections.filter((s) => !s.archived).map((s) => s.id)
  );

  return NextResponse.json({
    ...base,
    axeId: axe.id,
    sections: Object.fromEntries(
      axe.sections.map((s) => [s.id, { code: s.code, libelle: s.libelle, archived: s.archived }])
    ),
    resultat,
  });
});
