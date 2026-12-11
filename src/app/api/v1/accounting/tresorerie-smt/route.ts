export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { withGuard } from "@/lib/server/with-guard";
import { prisma } from "@/lib/server/prisma";
import { resolveExercice, STATUTS_COMPTABILISES } from "@/lib/server/exercice";
import { comptesRequisSmt, normaliserSysteme, syntheseTresorerie, verifierEligibiliteSmt, type EcritureLue } from "@/lib/systeme-comptable";

// Livre des recettes et des dépenses (système minimal de trésorerie) pour un exercice.
export const GET = withGuard(async (req: NextRequest, { tenantId }) => {
  // Les comptes du livre (caisse, banque, T-Money, natures) doivent exister dans le plan
  // du dossier pour que la saisie soit acceptée. Création non destructive des manquants ;
  // un compte archivé par l'utilisateur n'est pas réactivé.
  const requis = comptesRequisSmt();
  const existants = await prisma.comptePlan.findMany({
    where: { tenantId, code: { in: requis.map((c) => c.code) } },
    select: { code: true },
  });
  const presents = new Set(existants.map((c) => c.code));
  const manquants = requis.filter((c) => !presents.has(c.code));
  if (manquants.length) {
    await prisma.comptePlan.createMany({
      data: manquants.map((c) => ({
        tenantId,
        code: c.code,
        libelle: c.libelle,
        classe: c.classe,
        postable: true,
        isRoot: false,
        type: "STANDARD",
      })),
      skipDuplicates: true,
    });
  }

  const { exercice, debut, fin, exercicesDisponibles } = await resolveExercice(
    tenantId,
    req.nextUrl.searchParams.get("exercice")
  );

  const [tenant, ecritures] = await Promise.all([
    prisma.tenant.findUnique({ where: { id: tenantId }, select: { systemeComptable: true, secteurActivite: true } }),
    prisma.ecriture.findMany({
      where: { tenantId, status: { in: STATUTS_COMPTABILISES }, date: { lte: fin } },
      select: {
        id: true,
        date: true,
        piece: true,
        libelle: true,
        lines: { select: { accountCode: true, libelle: true, debit: true, credit: true } },
      },
    }),
  ]);

  const lues: EcritureLue[] = ecritures.map((e) => ({
    id: e.id,
    date: e.date,
    piece: e.piece,
    libelle: e.libelle,
    lines: e.lines.map((l) => ({ accountCode: l.accountCode, libelle: l.libelle, debit: Number(l.debit), credit: Number(l.credit) })),
  }));
  const synthese = syntheseTresorerie(
    lues.filter((e) => e.date < debut),
    lues.filter((e) => e.date >= debut)
  );

  return NextResponse.json({
    exercice: String(exercice),
    exercicesDisponibles,
    periode: { debut, fin },
    systemeComptable: normaliserSysteme(tenant?.systemeComptable),
    eligibilite: verifierEligibiliteSmt(synthese.chiffreAffaires, tenant?.secteurActivite),
    ...synthese,
  });
});
