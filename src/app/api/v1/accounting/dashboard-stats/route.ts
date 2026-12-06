export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from "next/server";
import { withGuard } from "@/lib/server/with-guard";
import { prisma } from "@/lib/server/prisma";
import { computeEcheances } from "@/lib/server/echeances";

const STATUTS_RETENUS = ["VALIDE", "CLOTURE"];

export const GET = withGuard(async (req: NextRequest, { tenantId }) => {
  const today = new Date().toISOString().slice(0, 10); // Lomé = UTC
  const currentYear = Number(today.slice(0, 4));

  // ── Exercice : paramètre ?exercice=AAAA, sinon l'année en cours si elle a des
  //    écritures, sinon la plus récente (évite un tableau vide en début d'année).
  const [yearRows, tenant] = await Promise.all([
    prisma.$queryRaw<Array<{ y: string }>>`
      SELECT DISTINCT substring(e.date, 1, 4) AS y
      FROM ecritures e
      WHERE e."tenantId" = ${tenantId} AND e.status IN ('VALIDE', 'CLOTURE')
      ORDER BY y DESC
    `,
    prisma.tenant.findUnique({ where: { id: tenantId }, select: { regime: true } }),
  ]);
  const exercicesDisponibles = yearRows
    .map((r) => Number(r.y))
    .filter((y) => Number.isInteger(y) && y > 1900);
  if (!exercicesDisponibles.includes(currentYear)) exercicesDisponibles.unshift(currentYear);
  exercicesDisponibles.sort((a, b) => b - a);

  const requested = req.nextUrl.searchParams.get("exercice");
  let exercice: number;
  if (requested && /^\d{4}$/.test(requested)) {
    exercice = Number(requested);
  } else {
    const hasCurrent = yearRows.some((r) => Number(r.y) === currentYear);
    exercice = hasCurrent || yearRows.length === 0 ? currentYear : Number(yearRows[0].y);
  }
  const debut = `${exercice}-01-01`;
  const fin = `${exercice}-12-31`;

  // Exécuter l'agrégation comptable, les écritures récentes et le comptage en parallèle.
  // Comptes de gestion (6, 7) et TVA : mouvements de l'exercice.
  // Comptes de bilan (5, 411, 401) : soldes cumulés jusqu'à la fin de l'exercice.
  const [aggRows, recentEcritures, totalEcrituresCount, obligations]: [any[], any[], number, any[]] = await Promise.all([
    prisma.$queryRaw<Array<{
      chiffreAffaires: number;
      totalCharges: number;
      tresorerie: number;
      encoursClientsRaw: number;
      encoursFournisseursRaw: number;
      tvaCollecteeRaw: number;
      tvaDeductibleRaw: number;
      achatsDirects: number;
      chargesStructure: number;
      chargesFinancieres: number;
      amortissements: number;
    }>>`
      SELECT
        COALESCE(SUM(CASE WHEN e.date >= ${debut} AND l."accountCode" LIKE '7%' THEN l.credit - l.debit ELSE 0 END), 0)::float AS "chiffreAffaires",
        COALESCE(SUM(CASE WHEN e.date >= ${debut} AND l."accountCode" LIKE '6%' THEN l.debit - l.credit ELSE 0 END), 0)::float AS "totalCharges",
        COALESCE(SUM(CASE WHEN l."accountCode" LIKE '5%' THEN l.debit - l.credit ELSE 0 END), 0)::float AS "tresorerie",
        COALESCE(SUM(CASE WHEN l."accountCode" LIKE '411%' THEN l.debit - l.credit ELSE 0 END), 0)::float AS "encoursClientsRaw",
        COALESCE(SUM(CASE WHEN l."accountCode" LIKE '401%' THEN l.credit - l.debit ELSE 0 END), 0)::float AS "encoursFournisseursRaw",
        COALESCE(SUM(CASE WHEN e.date >= ${debut} AND l."accountCode" LIKE '443%' THEN l.credit - l.debit ELSE 0 END), 0)::float AS "tvaCollecteeRaw",
        COALESCE(SUM(CASE WHEN e.date >= ${debut} AND (l."accountCode" LIKE '4451%' OR l."accountCode" LIKE '4452%' OR l."accountCode" LIKE '4453%' OR l."accountCode" LIKE '4454%') THEN l.debit - l.credit ELSE 0 END), 0)::float AS "tvaDeductibleRaw",
        COALESCE(SUM(CASE WHEN e.date >= ${debut} AND l."accountCode" LIKE '60%' THEN l.debit - l.credit ELSE 0 END), 0)::float AS "achatsDirects",
        COALESCE(SUM(CASE WHEN e.date >= ${debut} AND l."accountCode" ~ '^(61|62|63|64|65|66)' THEN l.debit - l.credit ELSE 0 END), 0)::float AS "chargesStructure",
        COALESCE(SUM(CASE WHEN e.date >= ${debut} AND l."accountCode" LIKE '67%' THEN l.debit - l.credit ELSE 0 END), 0)::float AS "chargesFinancieres",
        COALESCE(SUM(CASE WHEN e.date >= ${debut} AND l."accountCode" LIKE '68%' THEN l.debit - l.credit ELSE 0 END), 0)::float AS "amortissements"
      FROM ecriture_lines l
      JOIN ecritures e ON l."ecritureId" = e.id
      WHERE e."tenantId" = ${tenantId}
        AND e.status IN ('VALIDE', 'CLOTURE')
        AND e.date <= ${fin}
    `,
    prisma.ecriture.findMany({
      where: { tenantId, date: { gte: debut, lte: fin } },
      include: {
        lines: true,
      },
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
      take: 10,
    }),
    prisma.ecriture.count({
      where: { tenantId, date: { gte: debut, lte: fin }, status: { in: STATUTS_RETENUS } },
    }),
    prisma.calendarObligation.findMany({
      where: { tenantId },
      select: { key: true, label: true, dueDate: true, freq: true, legalRef: true, status: true, regime: true },
    }),
  ]);

  // Échéances réelles calculées depuis le référentiel ; les déclarations marquées
  // « TRANSMIS » et les obligations personnalisées viennent de la base.
  const echeances = computeEcheances({
    regime: tenant?.regime ?? "REEL_NORMAL",
    today,
    transmittedKeys: new Set(obligations.filter((o) => o.status === "TRANSMIS").map((o) => o.key)),
    custom: obligations.filter((o) => !["REEL_NORMAL", "RSI", "TPU"].includes(o.regime)),
  });

  const agg = aggRows[0] || {};
  const chiffreAffaires = Number(agg.chiffreAffaires || 0);
  const totalCharges = Number(agg.totalCharges || 0);
  const achatsDirects = Number(agg.achatsDirects || 0);
  const chargesStructure = Number(agg.chargesStructure || 0);
  const chargesFinancieres = Number(agg.chargesFinancieres || 0);
  const amortissements = Number(agg.amortissements || 0);

  // ── Résultat net RÉEL = CA − Achats − Charges structure − Amortissements − Charges financières
  const margeBrute = chiffreAffaires - achatsDirects;
  const resultatNet = chiffreAffaires - achatsDirects - chargesStructure - amortissements - chargesFinancieres;
  const tauxMargeNette = chiffreAffaires > 0 ? (resultatNet / chiffreAffaires) * 100 : 0;

  const tresorerie = Number(agg.tresorerie || 0);
  const encoursClients = Math.max(0, Number(agg.encoursClientsRaw || 0));
  const encoursFournisseurs = Math.max(0, Number(agg.encoursFournisseursRaw || 0));
  const tvaCollectee = Math.max(0, Number(agg.tvaCollecteeRaw || 0));
  const tvaDeductible = Math.max(0, Number(agg.tvaDeductibleRaw || 0));
  const tvaADeclarer = Math.max(0, tvaCollectee - tvaDeductible);
  const creditTva = Math.max(0, tvaDeductible - tvaCollectee);

  const formattedRecent = recentEcritures.map((e) => {
    const debit = e.lines.reduce((s: number, l: any) => s + Number(l.debit), 0);
    const credit = e.lines.reduce((s: number, l: any) => s + Number(l.credit), 0);
    return {
      id: e.id,
      date: e.date,
      piece: e.piece,
      journal: e.journal,
      libelle: e.libelle || e.lines[0]?.libelle || `Écriture ${e.piece}`,
      debit,
      credit,
      status: e.status,
    };
  });

  return NextResponse.json({
    exercice,
    exercicesDisponibles,
    periode: { debut, fin },
    dateArrete: exercice === currentYear ? today : fin,
    regime: tenant?.regime ?? "REEL_NORMAL",
    echeances,
    chiffreAffaires,
    totalCharges,
    achatsDirects,
    chargesStructure,
    chargesFinancieres,
    amortissements,
    margeBrute,
    resultatNet,
    tauxMargeNette,
    tresorerie,
    encoursClients,
    encoursFournisseurs,
    tvaCollectee,
    tvaDeductible,
    tvaADeclarer,
    creditTva,
    totalEcrituresCount,
    recentEntries: formattedRecent,
  });
});
