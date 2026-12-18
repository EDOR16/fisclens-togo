export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from "next/server";
import { withGuard } from "@/lib/server/with-guard";
import { prisma } from "@/lib/server/prisma";
import { moteurFiscal } from "@/lib/fiscal/moteur";
import { STATUTS_COMPTABILISES } from "@/lib/server/exercice";
import { tvaMensuelle, creditTvaReporte, type LigneTva } from "@/lib/fiscal/tva-report";

export const GET = withGuard(async (req: NextRequest, { tenantId }) => {
  const url = new URL(req.url);
  const requested = url.searchParams.get("periode"); // YYYY-MM
  const periode = requested && /^\d{4}-(0[1-9]|1[0-2])$/.test(requested) ? requested : new Date().toISOString().slice(0, 7);
  const finPeriode = `${periode}-31`; // comparaison de chaînes YYYY-MM-DD

  const tenant = await prisma.tenant.findUnique({
    where: { id: tenantId },
  });

  // Écritures validées jusqu'à la fin de la période (brouillons exclus) :
  // la période elle-même, plus l'historique pour reporter le crédit de TVA.
  const rows = await prisma.ecritureLine.findMany({
    where: {
      ecriture: { tenantId, status: { in: STATUTS_COMPTABILISES }, date: { lte: finPeriode } },
      OR: [
        { accountCode: { startsWith: "70" } },
        { accountCode: { startsWith: "443" } },
        { accountCode: { startsWith: "4451" } },
        { accountCode: { startsWith: "4452" } },
        { accountCode: { startsWith: "4453" } },
        { accountCode: { startsWith: "4454" } },
      ],
    },
    select: { accountCode: true, debit: true, credit: true, ecriture: { select: { date: true } } },
  });
  const lignes: LigneTva[] = rows.map((r) => ({
    mois: r.ecriture.date.slice(0, 7),
    accountCode: r.accountCode,
    debit: Number(r.debit),
    credit: Number(r.credit),
  }));

  const courant = tvaMensuelle(lignes.filter((l) => l.mois === periode));
  const creditReportePrecedent = creditTvaReporte(lignes, periode);

  const { synthese, detail } = moteurFiscal(tenant?.pays).tva({
    ventesTaxablesHt: courant.ventesHt,
    tvaDeductibleImmobilisations: courant.tvaImmo,
    tvaDeductibleBiensServices: courant.tvaBiensServices,
    creditReportePrecedent,
    prorataDeductionPct: 100,
  });

  // TVA collectée : montant comptabilisé en 443 s'il existe, sinon ventes × taux normal.
  const tvaCollectee = courant.tvaCollectee;
  const totalDeductions = synthese.tvaDeductibleApresProrata + creditReportePrecedent;
  const tvaNetteDue = Math.max(0, tvaCollectee - totalDeductions);
  const creditReportable = Math.max(0, totalDeductions - tvaCollectee);

  return NextResponse.json({
    tenant: {
      name: tenant?.name || "Entreprise",
      nif: tenant?.nif || "",
      regime: tenant?.regime || "REEL_NORMAL",
    },
    periode,
    synthese: { ...synthese, tvaCollectee, tvaNetteDue, creditReportable },
    calculation: {
      ...detail,
      ventesTaxablesHt: courant.ventesHt,
      tvaCollectee,
      tvaCollecteeComptabilisee: courant.tvaComptabilisee,
      creditReportePrecedent,
      tvaNetteDue,
      creditReportable,
    },
  });
}, { calculsFiscaux: true });
