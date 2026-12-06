import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/server/prisma";
import { VentilationError, type SectionRef } from "@/lib/analytique";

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
