export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { withGuard } from "@/lib/server/with-guard";
import { prisma } from "@/lib/server/prisma";
import { STATUTS_COMPTABILISES } from "@/lib/server/exercice";
import { moteurFiscal, tauxSalariaux } from "@/lib/fiscal/moteur";

const PayrollInputSchema = z.object({
  salaireBrut: z.coerce.number().int().positive("Le salaire brut doit être supérieur à 0"),
  nombreChargesFamille: z.coerce.number().int().min(0).max(6).optional().default(0),
});

export const POST = withGuard(async (req: NextRequest, { tenantId }) => {
  const body = await req.json();
  const parsed = PayrollInputSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "VALIDATION_ERROR", details: parsed.error.format() },
      { status: 400 }
    );
  }

  const tenant = await prisma.tenant.findUnique({ where: { id: tenantId }, select: { pays: true } });
  const { synthese, detail } = moteurFiscal(tenant?.pays).paie({
    salaireBrut: parsed.data.salaireBrut,
    nombreChargesFamille: parsed.data.nombreChargesFamille,
  });

  return NextResponse.json({ ...detail, synthese });
}, { calculsFiscaux: true });

export const GET = withGuard(async (req: NextRequest, { tenantId }) => {
  const url = new URL(req.url);
  const exercice = url.searchParams.get("exercice") || new Date().getFullYear().toString();
  const periode = url.searchParams.get("periode"); // Optionnel YYYY-MM

  const tenant = await prisma.tenant.findUnique({
    where: { id: tenantId },
  });
  const taux = tauxSalariaux(moteurFiscal(tenant?.pays));

  // Filtrer les écritures sur l'exercice ou la période
  const dateFilter = periode
    ? { startsWith: periode }
    : { startsWith: exercice };

  const lines = await prisma.ecritureLine.findMany({
    where: {
      ecriture: {
        tenantId,
        status: { in: STATUTS_COMPTABILISES }, // brouillons exclus
        date: dateFilter,
      },
    },
    include: {
      ecriture: {
        select: {
          date: true,
          journal: true,
          piece: true,
          libelle: true,
        },
      },
    },
  });

  // 1. Salaires bruts (Compte 661xxx)
  const brutLines = lines.filter((l) => l.accountCode.startsWith("661") || l.accountCode.startsWith("662") || l.accountCode.startsWith("663"));
  const totalBrut = brutLines.reduce((s, l) => s + (Number(l.debit) - Number(l.credit)), 0);

  // 2. Charges patronales CNSS & AMU (Compte 664xxx)
  const patronalesLines = lines.filter((l) => l.accountCode.startsWith("664"));
  const totalCnssPatronale = patronalesLines.reduce((s, l) => s + (Number(l.debit) - Number(l.credit)), 0);

  // ✅ IRPP retenu à la source (Compte 447100 spécifiquement + fallback 4471xx)
  const irppLines = lines.filter((l) =>
    l.accountCode === "447100" ||
    l.accountCode.startsWith("4471") ||
    l.accountCode === "442100" // Fallback temporaire pour les anciennes écritures mal mappées
  );
  const totalIrpp = irppLines.reduce((s, l) => s + (Number(l.credit) - Number(l.debit)), 0);

  // 4. Sécurité sociale CNSS globale (Compte 431xxx)
  const cnssLines = lines.filter((l) => l.accountCode.startsWith("431") || l.accountCode.startsWith("438"));
  const totalCnss = cnssLines.reduce((s, l) => s + (Number(l.credit) - Number(l.debit)), 0);
  // CNSS salariale estimée = Total CNSS due - CNSS patronale (ou brut × taux salarial de la caisse principale)
  const totalCnssSalariale = Math.max(0, totalCnss - totalCnssPatronale) || Math.round(totalBrut * taux.principal);

  // 5. Salaires nets versés (Compte 421xxx)
  // Le compte 421 est crédité lors de la constatation du salaire dû,
  // et débité lors du paiement effectif. Quand les deux écritures sont
  // enregistrées dans la même période, le solde net (crédit − débit) = 0,
  // ce qui rendait "totalNet" à 0 à l'affichage.
  //
  // Stratégie corrigée :
  //   1. Priorité : débit brut du 421 (= montants réellement mis en paiement)
  //   2. Fallback : calcul théorique brut − cotisations salariales − IRPP
  const netLines = lines.filter((l) => l.accountCode.startsWith("421"));
  const net421Debit  = netLines.reduce((s, l) => s + Number(l.debit),  0); // paiements sortants
  const net421Credit = netLines.reduce((s, l) => s + Number(l.credit), 0); // constatations
  // Si le 421 a été débité (= salaires payés), on prend ce montant.
  // Sinon (écritures non encore soldées), on prend la constatation brute.
  const net421 = net421Debit > 0 ? net421Debit : net421Credit;
  // Fallback théorique : brut − cotisations salariales (taux du pays) − IRPP retenu
  const netTheorique = Math.max(0, totalBrut - Math.round(totalBrut * taux.total) - totalIrpp);
  const totalNet = net421 > 0 ? net421 : netTheorique;

  // Regroupement par mois pour l'historique
  const monthlyMap = new Map<string, {
    mois: string;
    brut: number;
    cnssPatronale: number;
    irpp: number;
    net: number;
    nbEcritures: number;
  }>();

  for (const l of lines) {
    const mois = l.ecriture.date.slice(0, 7);
    const existing = monthlyMap.get(mois) || {
      mois,
      brut: 0,
      cnssPatronale: 0,
      irpp: 0,
      net: 0,
      nbEcritures: 0,
    };

    if (l.accountCode.startsWith("661") || l.accountCode.startsWith("662")) {
      existing.brut += (Number(l.debit) - Number(l.credit));
    }
    if (l.accountCode.startsWith("664")) {
      existing.cnssPatronale += (Number(l.debit) - Number(l.credit));
    }
    if (l.accountCode === "447100" || l.accountCode.startsWith("4471") || l.accountCode === "442100") {
      existing.irpp += (Number(l.credit) - Number(l.debit));
    }
    if (l.accountCode.startsWith("421")) {
      existing.net += (Number(l.credit) - Number(l.debit));
    }
    existing.nbEcritures += 1;
    monthlyMap.set(mois, existing);
  }

  const monthlyHistory = Array.from(monthlyMap.values()).sort((a, b) => b.mois.localeCompare(a.mois));

  return NextResponse.json({
    tenant: {
      name: tenant?.name || "Entreprise",
      nif: tenant?.nif || "",
      regime: tenant?.regime || "REEL_NORMAL",
    },
    exercice,
    periode: periode || null,
    hasEcritures: lines.length > 0,
    hasPayrollEcritures: (totalBrut > 0 || totalIrpp > 0 || totalCnss > 0),
    totals: {
      totalBrut: Math.max(0, totalBrut),
      totalCnssSalariale: Math.max(0, totalCnssSalariale),
      totalCnssPatronale: Math.max(0, totalCnssPatronale),
      totalIrpp: Math.max(0, totalIrpp),
      totalNet: Math.max(0, totalNet),
      coutTotalEmployeur: Math.max(0, totalBrut + totalCnssPatronale),
      nbEcritures: lines.length,
    },
    monthlyHistory,
  });
}, { calculsFiscaux: true });
