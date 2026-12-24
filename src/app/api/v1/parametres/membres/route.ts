export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { AnnulationSchema, InvitationSchema } from "@/lib/membres/regles";
import { creerInvitation, invitationsEnAttente, journaliser } from "@/lib/server/invitations";
import { prisma } from "@/lib/server/prisma";
import { rateLimit } from "@/lib/server/rate-limit";
import { withGuard } from "@/lib/server/with-guard";

const GERANT = { roles: ["GERANT"] };

// GET /api/v1/parametres/membres — membres du dossier et invitations en attente
export const GET = withGuard(async (_req: NextRequest, ctx) => {
  const liens = await prisma.userTenant.findMany({
    where: { tenantId: ctx.tenantId },
    orderBy: { createdAt: "asc" },
    select: { role: true, createdAt: true, user: { select: { id: true, name: true, email: true } } },
  });
  const membres = liens.map((l) => ({ id: l.user.id, nom: l.user.name, email: l.user.email, role: l.role, depuis: l.createdAt.toISOString() }));
  const invitations = await invitationsEnAttente(ctx.tenantId, membres.map((m) => m.email));
  return NextResponse.json({ membres, invitations }, { headers: { "Cache-Control": "no-store" } });
}, GERANT);

// POST — { email, role } crée un lien d'invitation ; { annuler: email } annule celui en attente
export const POST = withGuard(async (req: NextRequest, ctx) => {
  const corps = await req.json().catch(() => ({}));

  const annulation = AnnulationSchema.safeParse(corps);
  if (annulation.success) {
    await journaliser(prisma, { tenantId: ctx.tenantId, auteurId: ctx.userId, action: "INVITATION_ANNULEE", email: annulation.data.annuler });
    return NextResponse.json({ ok: true });
  }

  const lu = InvitationSchema.safeParse(corps);
  if (!lu.success) return NextResponse.json({ error: "INVALID_DATA", message: "Indiquez une adresse email valide et un rôle" }, { status: 422 });
  const limite = rateLimit([{ key: `invitation:${ctx.tenantId}`, limit: 30, windowMs: 60 * 60_000 }]);
  if (limite) return limite;

  const { email, role } = lu.data;
  const dejaMembre = await prisma.userTenant.findFirst({ where: { tenantId: ctx.tenantId, user: { email } }, select: { id: true } });
  if (dejaMembre) return NextResponse.json({ error: "DEJA_MEMBRE", message: "Cette personne est déjà membre du dossier" }, { status: 409 });

  const jeton = await creerInvitation({ tenantId: ctx.tenantId, auteurId: ctx.userId, email, role });
  return NextResponse.json({ jeton }, { status: 201 });
}, GERANT);
