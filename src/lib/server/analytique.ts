import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/server/prisma";
import { STATUTS_COMPTABILISES } from "@/lib/server/exercice";
import type { Prisma } from "@prisma/client";
import {
  VentilationError,
  montantLigne,
  partsDepuisRegles,
  validerVentilationLigne,
  type RegleRef,
  type SectionRef,
} from "@/lib/analytique";

/** Code d'axe ou de section : majuscules, chiffres, tirets (ex. « LOME », « CH-2026-01 »). */
export const CodeSchema = z
  .string()
  .trim()
  .min(1, "Code requis")
  .max(20, "20 caractères maximum")
  .transform((s) => s.toUpperCase())
  .refine((s) => /^[A-Z0-9_-]+$/.test(s), "Lettres, chiffres, tiret ou souligné uniquement");

export const LibelleSchema = z.string().trim().min(1, "Libellé requis").max(80, "80 caractères maximum");

/** Parts saisies pour une ligne : pourcentage OU montant par section. */
export const PartsSchema = z
  .array(
    z.object({
      sectionId: z.string().min(1),
      pourcentage: z.number().positive().max(100).optional(),
      montant: z.number().int().positive().optional(),
    })
  )
  .max(50);

export async function loadSections(tenantId: string): Promise<Map<string, SectionRef>> {
  const rows = await prisma.sectionAnalytique.findMany({
    where: { tenantId },
    select: { id: true, axeId: true, archived: true, axe: { select: { archived: true } } },
  });
  return new Map(rows.map((r) => [r.id, { id: r.id, axeId: r.axeId, archived: r.archived || r.axe.archived }]));
}

export async function auditAnalytique(
  tenantId: string,
  userId: string,
  action: string,
  entityId: string,
  details: Record<string, unknown>
) {
  await prisma.auditLog.create({
    data: { tenantId, userId, action, entity: "ANALYTIQUE", entityId, details: JSON.stringify(details) },
  });
}

export function badRequest(err: unknown) {
  if (err instanceof VentilationError) {
    return NextResponse.json({ error: "VENTILATION_INVALIDE", message: err.message }, { status: 400 });
  }
  if (err instanceof z.ZodError) {
    return NextResponse.json(
      { error: "VALIDATION_ERROR", message: err.issues[0]?.message ?? "Données invalides", details: err.format() },
      { status: 400 }
    );
  }
  return null;
}

/** Prisma P2002 → 409 avec un message lisible. */
export function isUniqueViolation(err: unknown): boolean {
  return typeof err === "object" && err !== null && (err as { code?: string }).code === "P2002";
}

/* ------------------------------------------------------------------------- */
/* Règles de ventilation automatique (lot 2)                                  */
/* ------------------------------------------------------------------------- */


/** Règles actives du dossier (sections et axes non archivés). */
export async function loadRegles(tenantId: string): Promise<RegleRef[]> {
  const rows = await prisma.regleVentilation.findMany({
    where: { tenantId, section: { archived: false, axe: { archived: false } } },
    select: { accountPrefix: true, sectionId: true, pourcentage: true, section: { select: { axeId: true } } },
  });
  return rows.map((r) => ({
    accountPrefix: r.accountPrefix,
    sectionId: r.sectionId,
    axeId: r.section.axeId,
    pourcentage: r.pourcentage,
  }));
}

export type LigneAVentiler = {
  id: string;
  accountCode: string;
  debit: number | bigint;
  credit: number | bigint;
  /** Axes déjà ventilés sur la ligne : les règles ne les écrasent jamais. */
  axesDejaVentiles?: string[];
};

/**
 * Calcule les ventilations que les règles produiraient sur les lignes données,
 * uniquement sur les axes où la ligne n'est pas encore ventilée. Une règle
 * devenue incohérente (section archivée…) est ignorée sans bloquer.
 */
export function ventilationsDepuisRegles(
  tenantId: string,
  lignes: LigneAVentiler[],
  regles: RegleRef[],
  sections: Map<string, SectionRef>
): { data: Prisma.VentilationCreateManyInput[]; lignesTouchees: number } {
  const data: Prisma.VentilationCreateManyInput[] = [];
  let lignesTouchees = 0;
  if (regles.length === 0) return { data, lignesTouchees };
  for (const l of lignes) {
    const deja = new Set(l.axesDejaVentiles ?? []);
    const parts = partsDepuisRegles(l.accountCode, regles).filter((p) => {
      const axe = sections.get(p.sectionId)?.axeId;
      return axe !== undefined && !deja.has(axe);
    });
    if (parts.length === 0) continue;
    const montant = montantLigne(Number(l.debit), Number(l.credit));
    if (montant <= 0) continue;
    try {
      const validees = validerVentilationLigne({ accountCode: l.accountCode, montant, parts, sections });
      for (const v of validees) {
        data.push({ tenantId, ligneId: l.id, axeId: v.axeId, sectionId: v.sectionId, montant: BigInt(v.montant) });
      }
      lignesTouchees++;
    } catch (err) {
      if (!(err instanceof VentilationError)) throw err;
    }
  }
  return { data, lignesTouchees };
}

/** Applique les règles (voir ventilationsDepuisRegles) ; retourne le nombre de lignes ventilées. */
export async function appliquerRegles(
  tx: Prisma.TransactionClient,
  tenantId: string,
  lignes: LigneAVentiler[],
  regles: RegleRef[],
  sections: Map<string, SectionRef>
): Promise<number> {
  const { data, lignesTouchees } = ventilationsDepuisRegles(tenantId, lignes, regles, sections);
  if (data.length > 0) await tx.ventilation.createMany({ data, skipDuplicates: true });
  return lignesTouchees;
}

/* ------------------------------------------------------------------------- */
/* Restitution (lot 2)                                                        */
/* ------------------------------------------------------------------------- */


/** Lignes de gestion (classes 6, 7, 8) d'un exercice, avec leurs ventilations. */
export async function lignesGestion(tenantId: string, exercice: number, avecBrouillons: boolean) {
  const lignes = await prisma.ecritureLine.findMany({
    where: {
      ecriture: {
        tenantId,
        date: { startsWith: String(exercice) },
        status: { in: avecBrouillons ? [...STATUTS_COMPTABILISES, "BROUILLON"] : STATUTS_COMPTABILISES },
      },
      OR: [{ accountCode: { startsWith: "6" } }, { accountCode: { startsWith: "7" } }, { accountCode: { startsWith: "8" } }],
    },
    select: {
      id: true,
      accountCode: true,
      libelle: true,
      debit: true,
      credit: true,
      ecriture: { select: { id: true, date: true, piece: true, journal: true, status: true } },
      ventilations: { select: { axeId: true, sectionId: true, montant: true } },
    },
  });
  return lignes.map((l) => ({
    id: l.id,
    accountCode: l.accountCode,
    libelle: l.libelle,
    debit: Number(l.debit),
    credit: Number(l.credit),
    ecriture: l.ecriture,
    ventilations: l.ventilations.map((v) => ({ axeId: v.axeId, sectionId: v.sectionId, montant: Number(v.montant) })),
  }));
}
