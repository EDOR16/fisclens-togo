/**
 * Invitations à rejoindre un dossier.
 *
 * Le lien contient un jeton signé, valable 7 jours. Son état est suivi dans le journal d'audit
 * (entité INVITATION, entityId = email) : un lien n'est valable que si le dernier événement de
 * cette adresse dans ce dossier est la création de ce lien-là. Accepter, annuler, retirer le
 * membre ou créer un nouveau lien rend donc l'ancien inutilisable.
 */
import { randomUUID } from "crypto";
import type { Prisma } from "@prisma/client";
import { DUREE_INVITATION_JOURS, ROLES_MEMBRE, type RoleMembre } from "@/lib/membres/regles";
import { signerInvitation, verifierInvitation } from "@/lib/server/jwt";
import { prisma } from "@/lib/server/prisma";

export type ActionMembre = "MEMBRE_INVITE" | "INVITATION_ACCEPTEE" | "INVITATION_ANNULEE" | "MEMBRE_RETIRE" | "MEMBRE_ROLE_MODIFIE";
type Base = Prisma.TransactionClient;

export function journaliser(db: Base, e: { tenantId: string; auteurId: string; action: ActionMembre; email: string; details?: object }) {
  return db.auditLog.create({
    data: {
      tenantId: e.tenantId,
      userId: e.auteurId,
      action: e.action,
      // Un changement de rôle ne touche pas aux liens d'invitation.
      entity: e.action === "MEMBRE_ROLE_MODIFIE" ? "USER_TENANT" : "INVITATION",
      entityId: e.email,
      details: JSON.stringify(e.details ?? {}),
    },
  });
}

const lireDetails = (d: string | null): { jti?: string; role?: string } => {
  try {
    return JSON.parse(d ?? "{}") ?? {};
  } catch {
    return {};
  }
};

export async function creerInvitation(i: { tenantId: string; auteurId: string; email: string; role: RoleMembre }) {
  const jti = randomUUID();
  const jeton = await signerInvitation({ tenantId: i.tenantId, email: i.email, role: i.role, jti });
  await journaliser(prisma, { tenantId: i.tenantId, auteurId: i.auteurId, action: "MEMBRE_INVITE", email: i.email, details: { jti, role: i.role } });
  return jeton;
}

export async function invitationsEnAttente(tenantId: string, emailsMembres: string[], maintenant = new Date()) {
  const depuis = new Date(maintenant.getTime() - DUREE_INVITATION_JOURS * 86_400_000);
  const evenements = await prisma.auditLog.findMany({
    where: { tenantId, entity: "INVITATION", createdAt: { gte: depuis } },
    orderBy: { createdAt: "desc" },
    select: { action: true, entityId: true, details: true, createdAt: true },
  });
  const vus = new Set(emailsMembres);
  return evenements.flatMap((e) => {
    if (!e.entityId || vus.has(e.entityId)) return [];
    vus.add(e.entityId);
    if (e.action !== "MEMBRE_INVITE") return [];
    return [{ email: e.entityId, role: lireDetails(e.details).role ?? "LECTURE", expireLe: new Date(e.createdAt.getTime() + DUREE_INVITATION_JOURS * 86_400_000).toISOString() }];
  });
}

/** Contenu d'un lien encore utilisable, sinon null. */
export async function invitationValable(jeton: string, db: Base = prisma) {
  const i = await verifierInvitation(jeton);
  if (!i || !(ROLES_MEMBRE as readonly string[]).includes(i.role)) return null;
  const dernier = await db.auditLog.findFirst({
    where: { tenantId: i.tenantId, entity: "INVITATION", entityId: i.email },
    orderBy: { createdAt: "desc" },
    select: { action: true, details: true },
  });
  if (dernier?.action !== "MEMBRE_INVITE" || lireDetails(dernier.details).jti !== i.jti) return null;
  return { ...i, role: i.role as RoleMembre };
}
