export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { hash } from "bcryptjs";
import { z } from "zod";
import { erreurNouveauMotDePasse } from "@/lib/auth/reinitialisation";
import { invitationValable, journaliser } from "@/lib/server/invitations";
import { signJwt, verifyJwt } from "@/lib/server/jwt";
import { prisma } from "@/lib/server/prisma";
import { journaliserConnexion } from "@/lib/server/journal-connexions";
import { clientIp, rateLimit } from "@/lib/server/rate-limit";

const Corps = z.object({
  jeton: z.string().min(1).max(4000),
  accepter: z.boolean().default(false),
  nom: z.string().trim().min(2).max(120).optional(),
  motDePasse: z.string().max(200).optional(),
  conditions: z.boolean().optional(),
});

const erreur = (code: string, message: string, status: number) => NextResponse.json({ error: code, message }, { status });
const LIEN_INVALIDE = () => erreur("LIEN_INVALIDE", "Ce lien n'est plus valable. Demandez-en un nouveau au gérant du dossier.", 410);

/**
 * POST /api/v1/invitations — lit une invitation, ou l'accepte.
 * Un compte existant n'est rattaché que si son titulaire est connecté : le lien seul ne suffit pas.
 */
export async function POST(req: NextRequest) {
  try {
    const limite = rateLimit([{ key: `invitation:ip:${clientIp(req)}`, limit: 30, windowMs: 15 * 60_000 }]);
    if (limite) return limite;
    const lu = Corps.safeParse(await req.json().catch(() => ({})));
    if (!lu.success) return erreur("INVALID_DATA", "Demande incomplète", 422);
    const { jeton, accepter, nom, motDePasse, conditions } = lu.data;

    const invitation = await invitationValable(jeton);
    if (!invitation) return LIEN_INVALIDE();
    const { tenantId, email, role } = invitation;
    const [dossier, compte] = await Promise.all([
      prisma.tenant.findUnique({ where: { id: tenantId }, select: { name: true } }),
      prisma.user.findUnique({ where: { email }, select: { id: true } }),
    ]);
    if (!dossier) return LIEN_INVALIDE();
    if (!accepter) return NextResponse.json({ dossier: dossier.name, email, role, compteExistant: !!compte });

    let motDePasseHache = "";
    if (compte) {
      const session = await verifyJwt(req.headers.get("authorization")?.replace("Bearer ", "") ?? "");
      if (session?.userId !== compte.id) return erreur("CONNEXION_REQUISE", `Connectez-vous avec ${email} pour accepter l'invitation`, 401);
    } else {
      if (!nom) return erreur("INVALID_DATA", "Indiquez votre nom", 422);
      const faible = erreurNouveauMotDePasse(motDePasse ?? "", motDePasse ?? "");
      if (faible) return erreur("WEAK_PASSWORD", faible, 422);
      if (!conditions) return erreur("CONSENT_REQUIRED", "Acceptez les conditions pour créer votre compte", 422);
      motDePasseHache = await hash(motDePasse!, 10);
    }

    const userId = await prisma.$transaction(
      async (tx) => {
        // Relu dans la transaction : un lien ne sert qu'une fois.
        if (!(await invitationValable(jeton, tx))) return null;
        let id = compte?.id;
        if (!id) {
          id = (await tx.user.create({ data: { email, name: nom!, passwordHash: motDePasseHache }, select: { id: true } })).id;
          for (const type of ["CGU", "CONFIDENTIALITE"]) {
            await tx.consentRecord.create({ data: { userId: id, type, version: "1.0", ip: clientIp(req), userAgent: req.headers.get("user-agent") } });
          }
        }
        await tx.userTenant.create({ data: { userId: id, tenantId, role } });
        await journaliser(tx, { tenantId, auteurId: id, action: "INVITATION_ACCEPTEE", email, details: { role } });
        return id;
      },
      { isolationLevel: "Serializable" }
    );
    if (!userId) return LIEN_INVALIDE();

    // Compte existant : la session en cours reste la bonne. Nouveau compte : on ouvre la sienne.
    if (compte) return NextResponse.json({ ok: true, tenantId });
    const token = await signJwt({ userId, email, role, tenantId });
    await journaliserConnexion(req, { userId, tenantId, moyen: "INVITATION" });
    const reponse = NextResponse.json({ ok: true, tenantId, token }, { status: 201 });
    reponse.cookies.set("fl_token", token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 7 * 24 * 3600 });
    return reponse;
  } catch (e) {
    const code = (e as { code?: string })?.code;
    if (code === "P2002" || code === "P2034") return erreur("CONFLIT", "Cette invitation vient d'être utilisée. Rechargez la page.", 409);
    console.error("[INVITATION_ERROR]", e);
    return erreur("INTERNAL_SERVER_ERROR", "Une erreur est survenue. Réessayez.", 500);
  }
}
