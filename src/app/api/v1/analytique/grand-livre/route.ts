export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { withTenantGuard } from "@/lib/server/with-guard";
import { prisma } from "@/lib/server/prisma";
import { resolveExercice } from "@/lib/server/exercice";
import { lignesGestion } from "@/lib/server/analytique";
import { NON_AFFECTE, montantLigne, montantSigne, natureCompte } from "@/lib/analytique";

const MAX_LIGNES = 5000;

/**
 * GET /api/v1/analytique/grand-livre?axeId=&sectionId=&exercice=&brouillons=1
 * Mouvements imputés à une section (ou, avec sectionId=__NA__, la part non
 * ventilée sur l'axe), regroupés par compte comme un grand livre.
 */
export const GET = withTenantGuard(async (req: NextRequest, { tenantId }) => {
  const url = new URL(req.url);
  const axeId = url.searchParams.get("axeId");
  const sectionId = url.searchParams.get("sectionId");
  const avecBrouillons = url.searchParams.get("brouillons") === "1";
  if (!axeId || !sectionId) {
    return NextResponse.json({ error: "PARAMETRES_MANQUANTS", message: "axeId et sectionId sont requis" }, { status: 400 });
  }
  const axe = await prisma.axeAnalytique.findFirst({ where: { id: axeId, tenantId }, select: { id: true, code: true, libelle: true } });
  if (!axe) return NextResponse.json({ error: "NOT_FOUND", message: "Axe introuvable" }, { status: 404 });

  let section: { id: string; code: string; libelle: string } | null;
  if (sectionId === NON_AFFECTE) {
    section = { id: NON_AFFECTE, code: "NON AFFECTÉ", libelle: `Non ventilé sur l'axe ${axe.libelle}` };
  } else {
    section = await prisma.sectionAnalytique.findFirst({
      where: { id: sectionId, axeId, tenantId },
      select: { id: true, code: true, libelle: true },
    });
    if (!section) return NextResponse.json({ error: "NOT_FOUND", message: "Section introuvable" }, { status: 404 });
  }

  const ex = await resolveExercice(tenantId, url.searchParams.get("exercice"));
  const lignes = await lignesGestion(tenantId, ex.exercice, avecBrouillons);

  type Mouvement = {
    ligneId: string; ecritureId: string; date: string; journal: string; piece: string; status: string;
    accountCode: string; libelle: string; sens: "D" | "C"; montantLigne: number; montant: number;
  };
  const mouvements: Mouvement[] = [];
  for (const l of lignes) {
    const total = montantLigne(l.debit, l.credit);
    if (total <= 0) continue;
    const surAxe = l.ventilations.filter((v) => v.axeId === axeId);
    const m =
      sectionId === NON_AFFECTE
        ? total - surAxe.reduce((s, v) => s + v.montant, 0)
        : surAxe.filter((v) => v.sectionId === sectionId).reduce((s, v) => s + v.montant, 0);
    if (m === 0) continue;
    mouvements.push({
      ligneId: l.id,
      ecritureId: l.ecriture.id,
      date: l.ecriture.date,
      journal: l.ecriture.journal,
      piece: l.ecriture.piece,
      status: l.ecriture.status,
      accountCode: l.accountCode,
      libelle: l.libelle,
      sens: l.debit > 0 ? "D" : "C",
      montantLigne: total,
      montant: montantSigne(l.accountCode, l.debit, l.credit, m),
    });
  }
  mouvements.sort((a, b) => a.accountCode.localeCompare(b.accountCode) || a.date.localeCompare(b.date) || a.piece.localeCompare(b.piece));

  const comptesCodes = Array.from(new Set(mouvements.map((m) => m.accountCode)));
  const plan = await prisma.comptePlan.findMany({
    where: { tenantId, code: { in: comptesCodes } },
    select: { code: true, libelle: true },
  });
  const libelles = Object.fromEntries(plan.map((c) => [c.code, c.libelle]));
  const comptes = comptesCodes.map((code) => {
    const mv = mouvements.filter((m) => m.accountCode === code);
    return { code, libelle: libelles[code] ?? null, nature: natureCompte(code), total: mv.reduce((s, m) => s + m.montant, 0), nbMouvements: mv.length };
  });

  const charges = comptes.filter((c) => c.nature === "CHARGE").reduce((s, c) => s + c.total, 0);
  const produits = comptes.filter((c) => c.nature === "PRODUIT").reduce((s, c) => s + c.total, 0);

  return NextResponse.json({
    exercice: ex.exercice,
    exercicesDisponibles: ex.exercicesDisponibles,
    avecBrouillons,
    axe,
    section,
    comptes,
    mouvements: mouvements.slice(0, MAX_LIGNES),
    tronque: mouvements.length > MAX_LIGNES,
    totaux: { charges, produits, resultat: produits - charges, nbMouvements: mouvements.length },
  });
});
