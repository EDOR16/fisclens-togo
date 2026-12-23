export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { withGuard } from "@/lib/server/with-guard";
import { prisma } from "@/lib/server/prisma";
import { resolveExercice, STATUTS_COMPTABILISES } from "@/lib/server/exercice";
import { normaliserSysteme, termesEtats } from "@/lib/systeme-comptable";
import { calculerEtats } from "@/lib/comptabilite/etats-financiers";

export const GET = withGuard(async (req: NextRequest, { tenantId }) => {
  // Exercice demandé (?exercice=AAAA). Seules les écritures validées ou clôturées comptent.
  // Compte de résultat (classes 6–8) : mouvements de l'exercice.
  // Bilan (classes 1–5) : soldes cumulés jusqu'à la clôture de l'exercice.
  const { exercice, debut, fin, exercicesDisponibles } = await resolveExercice(
    tenantId,
    req.nextUrl.searchParams.get("exercice")
  );

  const ecritureLines = await prisma.ecritureLine.findMany({
    where: { ecriture: { tenantId, status: { in: STATUTS_COMPTABILISES }, date: { lte: fin } } },
    select: { accountCode: true, libelle: true, debit: true, credit: true, ecriture: { select: { date: true } } },
  });

  const planComptes = await prisma.comptePlan.findMany({ where: { tenantId } });
  const tenantInfo = await prisma.tenant.findUnique({ where: { id: tenantId }, select: { systemeComptable: true } });
  const systemeComptable = normaliserSysteme(tenantInfo?.systemeComptable);
  const termes = termesEtats(systemeComptable);
  const planMap = new Map(planComptes.map((c) => [c.code, c.libelle]));

  const lignes = ecritureLines.map((l) => ({ ...l, date: l.ecriture.date }));
  const etats = calculerEtats(lignes, debut, fin, planMap, termes);

  return NextResponse.json({
    exercice: String(exercice),
    systemeComptable,
    termes,
    exercicesDisponibles,
    periode: { debut, fin },
    ...etats,
  });
});
