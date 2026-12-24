export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { laisseSansGerant, RoleSchema, type RoleMembre } from "@/lib/membres/regles";
import { journaliser } from "@/lib/server/invitations";
import { prisma } from "@/lib/server/prisma";
import { withGuard } from "@/lib/server/with-guard";

const GERANT = { roles: ["GERANT"] };

/** Change le rôle d'un membre, ou le retire du dossier quand `role` est null. */
async function modifier(ctx: { tenantId: string; userId: string }, cible: string, role: RoleMembre | null) {
  return prisma.$transaction(
    async (tx) => {
      const membres = await tx.userTenant.findMany({
        where: { tenantId: ctx.tenantId },
        select: { id: true, userId: true, role: true, user: { select: { email: true } } },
      });
      const membre = membres.find((m) => m.userId === cible);
      if (!membre) return NextResponse.json({ error: "NOT_FOUND", message: "Cette personne n'est plus membre du dossier" }, { status: 404 });
      if (laisseSansGerant(membres, cible, role)) {
        return NextResponse.json({ error: "DERNIER_GERANT", message: "Le dossier doit garder au moins un gérant. Nommez-en un autre d'abord." }, { status: 409 });
      }
      if (role) await tx.userTenant.update({ where: { id: membre.id }, data: { role } });
      else await tx.userTenant.delete({ where: { id: membre.id } });
      await journaliser(tx, {
        tenantId: ctx.tenantId,
        auteurId: ctx.userId,
        action: role ? "MEMBRE_ROLE_MODIFIE" : "MEMBRE_RETIRE",
        email: membre.user.email,
        details: { ancienRole: membre.role, ...(role ? { role } : {}) },
      });
      return NextResponse.json({ ok: true });
    },
    { isolationLevel: "Serializable" } // deux gérants ne peuvent pas se retirer l'un l'autre en même temps
  );
}

export const PATCH = withGuard(async (req: NextRequest, ctx) => {
  const lu = RoleSchema.safeParse(await req.json().catch(() => ({})));
  if (!lu.success) return NextResponse.json({ error: "INVALID_DATA", message: "Rôle inconnu" }, { status: 422 });
  return modifier(ctx, String(ctx.params.userId), lu.data.role);
}, GERANT);

export const DELETE = withGuard(async (_req: NextRequest, ctx) => modifier(ctx, String(ctx.params.userId), null), GERANT);
