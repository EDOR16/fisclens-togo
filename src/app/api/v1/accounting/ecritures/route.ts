export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { withGuard, WRITE_ROLES } from "@/lib/server/with-guard";
import { prisma } from "@/lib/server/prisma";
import { jsonSafe } from "@/lib/server/json";
import { validerVentilationLigne, VentilationError, type PartSaisie, type VentilationValidee } from "@/lib/analytique";
import { PartsSchema, appliquerRegles, loadRegles, loadSections } from "@/lib/server/analytique";

const LineSchema = z.object({
  accountCode: z.string().regex(/^\d{3,8}$/, "Code compte SYSCOHADA (3-8 chiffres)"),
  libelle: z.string().min(1, "Libellé requis"),
  debit: z.coerce.number().int().nonnegative(),
  credit: z.coerce.number().int().nonnegative(),
  // Ventilation analytique facultative (lignes de classes 6, 7, 8)
  ventilations: PartsSchema.optional(),
}).refine(
  (l) => (l.debit > 0 && l.credit === 0) || (l.credit > 0 && l.debit === 0),
  { message: "Une ligne doit comporter soit un débit, soit un crédit, mais pas les deux" }
);

const EntryFormSchema = z.object({
  journal: z.enum(["ACHATS", "VENTES", "BANQUE", "CAISSE", "OD", "PAIE"]),
  date: z.string().min(1, "Date requise"),
  piece: z.string().min(1, "N° de pièce requis"),
  documentUrl: z.string().optional(),
  documentName: z.string().optional(),
  lines: z.array(LineSchema).min(2, "Minimum 2 lignes"),
});

// GET: Récupérer les écritures du tenant
export const GET = withGuard(async (req: NextRequest, { tenantId }) => {
  const ecritures = await prisma.ecriture.findMany({
    where: { tenantId },
    include: {
      lines: true,
    },
    orderBy: {
      date: "desc",
    },
    take: 100,
  });

  return NextResponse.json(jsonSafe({ ecritures }));
});

// POST: Enregistrer une nouvelle écriture comptable SYSCOHADA
export const POST = withGuard(async (req: NextRequest, { tenantId, user }) => {
  const body = await req.json();
  const parsed = EntryFormSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "VALIDATION_ERROR", details: parsed.error.format() },
      { status: 400 }
    );
  }

  const { journal, date, piece, documentUrl, documentName, lines } = parsed.data;

  // 1. Contrôle strict d'équilibre comptable SYSCOHADA : Σ Débit === Σ Crédit
  const totalDebit = lines.reduce((acc, l) => acc + l.debit, 0);
  const totalCredit = lines.reduce((acc, l) => acc + l.credit, 0);

  if (totalDebit <= 0 || totalDebit !== totalCredit) {
    return NextResponse.json(
      {
        error: "UNBALANCED_ENTRY",
        message: `Écriture comptable déséquilibrée : Total Débit (${totalDebit} FCFA) ≠ Total Crédit (${totalCredit} FCFA). Écart : ${Math.abs(totalDebit - totalCredit)} FCFA`,
        totalDebit,
        totalCredit,
        diff: Math.abs(totalDebit - totalCredit),
      },
      { status: 422 }
    );
  }

  // 2. Vérifier si l'exercice du tenant est ouvert
  const tenant = await prisma.tenant.findUnique({
    where: { id: tenantId },
  });

  if (!tenant || !tenant.exerciceOuvert) {
    return NextResponse.json(
      { error: "EXERCICE_LOCKED", message: "L'exercice comptable est clôturé ou verrouillé" },
      { status: 423 }
    );
  }

  // 3. Un compte doit appartenir au tenant, ne pas être archivé et être saisissable.
  const accountCodes = [...new Set(lines.map((line) => line.accountCode))];
  const accounts = await prisma.comptePlan.findMany({
    where: { tenantId, code: { in: accountCodes } },
    select: { code: true, postable: true, archived: true },
  });
  const byCode = new Map(accounts.map((account) => [account.code, account]));
  const unavailable = accountCodes.find((code) => !byCode.has(code) || byCode.get(code)?.archived);
  if (unavailable) {
    return NextResponse.json({ error: "COMPTE_INDISPONIBLE", message: `Compte ${unavailable} introuvable ou archivé` }, { status: 422 });
  }
  const root = accountCodes.find((code) => !byCode.get(code)?.postable);
  if (root) {
    return NextResponse.json({ error: "COMPTE_NON_POSTABLE", message: `Le compte racine ${root} ne peut pas recevoir d'écriture` }, { status: 422 });
  }

  // 4. Ventilation analytique facultative : validée avant toute écriture en base
  const ventilationsParLigne: VentilationValidee[][] = lines.map(() => []);
  if (lines.some((l) => l.ventilations && l.ventilations.length > 0)) {
    const sections = await loadSections(tenantId);
    try {
      lines.forEach((l, i) => {
        ventilationsParLigne[i] = validerVentilationLigne({
          accountCode: l.accountCode,
          montant: Math.max(l.debit, l.credit),
          parts: (l.ventilations ?? []) as PartSaisie[],
          sections,
        });
      });
    } catch (err) {
      if (err instanceof VentilationError) {
        return NextResponse.json({ error: "VENTILATION_INVALIDE", message: err.message }, { status: 422 });
      }
      throw err;
    }
  }

  // Règles automatiques : appliquées aux lignes sans ventilation explicite
  // (`ventilations` absent ; une liste vide signifie « ne pas ventiler »).
  const autoIdx = lines.map((l, i) => (l.ventilations === undefined && /^[678]/.test(l.accountCode) ? i : -1)).filter((i) => i >= 0);
  const regles = autoIdx.length > 0 ? await loadRegles(tenantId) : [];
  const sectionsAuto = regles.length > 0 ? await loadSections(tenantId) : new Map();

  // 5. Enregistrer l'écriture, ses lignes et leur ventilation dans une transaction
  const ecriture = await prisma.$transaction(async (tx) => {
    const created = await tx.ecriture.create({
      data: {
        tenantId,
        journal,
        date,
        piece,
        libelle: lines[0]?.libelle ?? `Écriture ${piece}`,
        documentUrl: documentUrl || null,
        documentName: documentName || null,
        status: "VALIDE",
      },
    });

    // Lignes créées une à une pour rattacher chaque ventilation à la bonne ligne
    const createdLines = [];
    for (let i = 0; i < lines.length; i++) {
      const l = lines[i];
      const ligne = await tx.ecritureLine.create({
        data: { ecritureId: created.id, accountCode: l.accountCode, libelle: l.libelle, debit: l.debit, credit: l.credit },
      });
      if (ventilationsParLigne[i].length > 0) {
        await tx.ventilation.createMany({
          data: ventilationsParLigne[i].map((v) => ({
            tenantId, ligneId: ligne.id, axeId: v.axeId, sectionId: v.sectionId, montant: BigInt(v.montant),
          })),
        });
      }
      createdLines.push(ligne);
    }

    if (regles.length > 0) {
      await appliquerRegles(
        tx,
        tenantId,
        autoIdx.map((i) => createdLines[i]),
        regles,
        sectionsAuto
      );
    }

    // Audit log
    await tx.auditLog.create({
      data: {
        tenantId,
        userId: user.userId,
        action: "CREATE_ECRITURE",
        entity: "ECRITURE",
        details: JSON.stringify({
          piece,
          journal,
          date,
          montantTotal: totalDebit,
        }),
      },
    });

    return { ...created, lines: createdLines };
  });

  return NextResponse.json(jsonSafe(ecriture), { status: 201 });
}, { roles: WRITE_ROLES });
