export const dynamic = "force-dynamic";

/**
 * API /api/v1/fiscal/declarations
 * Obligations fiscales (calendrier) du dossier courant, dont les impôts personnalisés.
 *
 * Sécurité : le dossier (tenantId) est TOUJOURS celui validé par withTenantGuard
 * (JWT + appartenance UserTenant). Un tenantId envoyé dans le corps de la requête
 * est ignoré.
 */

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { withTenantGuard, GuardContext } from "@/lib/server/with-guard";
import { prisma } from "@/lib/server/prisma";

/** Rôles autorisés à modifier le calendrier fiscal (LECTURE exclu). */
const WRITE_ROLES = ["GERANT", "COMPTABLE", "CABINET", "ADMIN_SYS"];

const createObligationSchema = z.object({
  key: z.string().trim().min(1).max(100),
  label: z.string().trim().min(1).max(200),
  regime: z.string().trim().max(50).default("CUSTOM"),
  freq: z.string().trim().max(50).default("MENSUELLE"),
  dueDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Format attendu : AAAA-MM-JJ"),
  legalRef: z.string().trim().max(200).default("Ajout manuel entreprise"),
});

// POST : ajout d'une obligation (impôt personnalisé) au dossier courant
export const POST = withTenantGuard(
  async (req: NextRequest, { tenantId }: GuardContext) => {
    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: "INVALID_JSON" }, { status: 400 });
    }

    const parsed = createObligationSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "VALIDATION_ERROR",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 },
      );
    }

    try {
      const obligation = await prisma.calendarObligation.create({
        data: {
          tenantId,
          key: parsed.data.key!,
          label: parsed.data.label!,
          regime: parsed.data.regime!,
          freq: parsed.data.freq!,
          dueDate: parsed.data.dueDate!,
          legalRef: parsed.data.legalRef!,
          status: "A_JOUR",
        },
      });
      return NextResponse.json(obligation, { status: 201 });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        return NextResponse.json(
          {
            error: "DUPLICATE",
            message: "Cette obligation existe déjà pour cette échéance",
          },
          { status: 409 },
        );
      }
      console.error("Error creating custom tax:", error);
      return NextResponse.json(
        { error: "Internal Server Error" },
        { status: 500 },
      );
    }
  },
  { roles: WRITE_ROLES, calculsFiscaux: true },
);

// GET : liste des obligations du dossier courant
export const GET = withTenantGuard(
  async (_req: NextRequest, { tenantId }: GuardContext) => {
    try {
      const obligations = await prisma.calendarObligation.findMany({
        where: { tenantId },
        orderBy: { dueDate: "asc" },
      });
      return NextResponse.json(obligations, { status: 200 });
    } catch (error) {
      console.error("Error fetching obligations:", error);
      return NextResponse.json(
        { error: "Internal Server Error" },
        { status: 500 },
      );
    }
  }, { calculsFiscaux: true },
);
