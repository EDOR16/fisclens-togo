export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { withGuard } from "@/lib/server/with-guard";
import { prisma } from "@/lib/server/prisma";
import { resolveExercice, STATUTS_COMPTABILISES } from "@/lib/server/exercice";
import { normaliserSysteme, termesEtats } from "@/lib/systeme-comptable";
import { calculerEtats } from "@/lib/comptabilite/etats-financiers";
import { dossierBancaire } from "@/lib/comptabilite/dossier-bancaire";

/** Nombre d'exercices présentés : l'exercice choisi et les deux précédents. */
const NB_EXERCICES = 3;

export const GET = withGuard(async (req: NextRequest, { tenantId }) => {
  const { exercice, fin, exercicesDisponibles } = await resolveExercice(tenantId, req.nextUrl.searchParams.get("exercice"));

  const [ecritureLines, planComptes, tenant] = await Promise.all([
    prisma.ecritureLine.findMany({
      where: { ecriture: { tenantId, status: { in: STATUTS_COMPTABILISES }, date: { lte: fin } } },
      select: { accountCode: true, libelle: true, debit: true, credit: true, ecriture: { select: { date: true } } },
    }),
    prisma.comptePlan.findMany({ where: { tenantId }, select: { code: true, libelle: true } }),
    prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { name: true, nif: true, rccm: true, formeJuridique: true, regime: true, systemeComptable: true, secteurActivite: true, city: true },
    }),
  ]);

  const termes = termesEtats(normaliserSysteme(tenant?.systemeComptable));
  const planMap = new Map(planComptes.map((c) => [c.code, c.libelle]));
  const lignes = ecritureLines.map((l) => ({ ...l, date: l.ecriture.date }));

  const annees = Array.from({ length: NB_EXERCICES }, (_, i) => exercice - i);
  const dossier = dossierBancaire(
    annees.map((a) => ({ exercice: a, etats: calculerEtats(lignes, `${a}-01-01`, `${a}-12-31`, planMap, termes) }))
  );

  return NextResponse.json({
    exercice,
    exercicesDisponibles,
    entreprise: {
      nom: tenant?.name ?? null,
      nif: tenant?.nif ?? null,
      rccm: tenant?.rccm ?? null,
      formeJuridique: tenant?.formeJuridique ?? null,
      regime: tenant?.regime ?? null,
      secteurActivite: tenant?.secteurActivite ?? null,
      ville: tenant?.city ?? null,
    },
    ...dossier,
  });
});
