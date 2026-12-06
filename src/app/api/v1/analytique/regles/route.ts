export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { withTenantGuard, MANAGER_ROLES } from "@/lib/server/with-guard";
import { prisma } from "@/lib/server/prisma";
import { VentilationError } from "@/lib/analytique";
import { auditAnalytique, badRequest } from "@/lib/server/analytique";

/** GET /api/v1/analytique/regles — règles groupées par préfixe de compte et par axe. */
export const GET = withTenantGuard(async (_req: NextRequest, { tenantId }) => {
  const rows = await prisma.regleVentilation.findMany({
    where: { tenantId },
    orderBy: [{ accountPrefix: "asc" }],
    include: {
      section: {
        select: { id: true, code: true, libelle: true, archived: true, axe: { select: { id: true, code: true, libelle: true, archived: true } } },
      },
    },
  });

  const groupes = new Map<string, {
    accountPrefix: string;
    axe: { id: string; code: string; libelle: string };
    inactive: boolean;
    parts: Array<{ sectionId: string; code: string; libelle: string; pourcentage: number }>;
  }>();
  for (const r of rows) {
    const cle = `${r.accountPrefix}|${r.section.axe.id}`;
    const g = groupes.get(cle) ?? {
      accountPrefix: r.accountPrefix,
      axe: { id: r.section.axe.id, code: r.section.axe.code, libelle: r.section.axe.libelle },
      inactive: false,
      parts: [],
    };
    g.parts.push({ sectionId: r.section.id, code: r.section.code, libelle: r.section.libelle, pourcentage: r.pourcentage / 100 });
    if (r.section.archived || r.section.axe.archived) g.inactive = true;
    groupes.set(cle, g);
  }

  const comptes = await prisma.comptePlan.findMany({
    where: { tenantId, archived: false, code: { in: Array.from(new Set(rows.map((r) => r.accountPrefix))) } },
    select: { code: true, libelle: true },
  });
  const libelles = Object.fromEntries(comptes.map((c) => [c.code, c.libelle]));

  return NextResponse.json({
    regles: Array.from(groupes.values()).map((g) => ({ ...g, compteLibelle: libelles[g.accountPrefix] ?? null })),
  });
});

const PutSchema = z.object({
  accountPrefix: z
    .string()
    .trim()
    .regex(/^[678]\d{0,7}$/, "Préfixe de compte de classe 6, 7 ou 8 (ex. 6, 605, 622100)"),
  axeId: z.string().min(1),
  parts: z
    .array(z.object({ sectionId: z.string().min(1), pourcentage: z.number().positive().max(100) }))
    .max(50),
});

/**
 * PUT /api/v1/analytique/regles — définit (ou supprime si `parts` est vide) la
 * règle d'un préfixe de compte sur un axe. Les pourcentages doivent faire 100 %.
 * Les écritures déjà saisies ne sont pas modifiées (voir /regles/appliquer).
 */
export const PUT = withTenantGuard(
  async (req: NextRequest, { tenantId, userId }) => {
    try {
      const { accountPrefix, axeId, parts } = PutSchema.parse(await req.json()) as z.infer<typeof PutSchema> & {
        accountPrefix: string; axeId: string; parts: Array<{ sectionId: string; pourcentage: number }>;
      };

      const axe = await prisma.axeAnalytique.findFirst({ where: { id: axeId, tenantId }, select: { id: true, archived: true } });
      if (!axe) return NextResponse.json({ error: "NOT_FOUND", message: "Axe introuvable" }, { status: 404 });

      if (parts.length > 0) {
        if (axe.archived) throw new VentilationError("Cet axe est archivé");
        const ids = parts.map((p) => p.sectionId);
        if (new Set(ids).size !== ids.length) throw new VentilationError("Une même section ne peut apparaître qu'une fois");
        const sections = await prisma.sectionAnalytique.findMany({
          where: { tenantId, axeId, id: { in: ids }, archived: false },
          select: { id: true },
        });
        if (sections.length !== ids.length) throw new VentilationError("Section inconnue, archivée ou d'un autre axe");
        const somme = parts.reduce((s, p) => s + Math.round(p.pourcentage * 100), 0);
        if (somme !== 10_000) {
          throw new VentilationError(`Les pourcentages doivent totaliser 100 % (actuellement ${(somme / 100).toLocaleString("fr-FR")} %)`);
        }
      }

      await prisma.$transaction(async (tx) => {
        await tx.regleVentilation.deleteMany({ where: { tenantId, accountPrefix, section: { axeId } } });
        if (parts.length > 0) {
          await tx.regleVentilation.createMany({
            data: parts.map((p) => ({ tenantId, accountPrefix, sectionId: p.sectionId, pourcentage: Math.round(p.pourcentage * 100) })),
          });
        }
      });
      await auditAnalytique(tenantId, userId, parts.length > 0 ? "SET_REGLE_VENTILATION" : "DELETE_REGLE_VENTILATION", axeId, {
        accountPrefix,
        parts,
      });
      return NextResponse.json({ ok: true });
    } catch (err) {
      const res = badRequest(err);
      if (res) return res;
      throw err;
    }
  },
  { roles: MANAGER_ROLES }
);
