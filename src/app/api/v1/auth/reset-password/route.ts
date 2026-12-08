import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { compare, hash } from "bcryptjs";
import { prisma } from "@/lib/server/prisma";
import { rateLimit, clientIp } from "@/lib/server/rate-limit";
import { erreurNouveauMotDePasse, jetonEncoreValide } from "@/lib/auth/reinitialisation";

const ResetSchema = z.object({
  uid: z.string().min(1),
  token: z.string().min(1),
  password: z.string(),
  confirmation: z.string(),
});

const LIEN_INVALIDE = {
  error: "INVALID_OR_EXPIRED_LINK",
  message: "Ce lien est invalide ou a expiré. Refaites une demande de réinitialisation.",
};

/**
 * POST /api/v1/auth/reset-password
 * Enregistre un nouveau mot de passe à partir du lien reçu par email.
 * Le jeton n'est utilisable qu'une fois et pendant 15 minutes.
 */
export async function POST(req: NextRequest) {
  try {
    const limited = rateLimit([{ key: `reset:ip:${clientIp(req)}`, limit: 10, windowMs: 15 * 60_000 }]);
    if (limited) return limited;

    const parsed = ResetSchema.safeParse(await req.json().catch(() => ({})));
    if (!parsed.success) {
      return NextResponse.json({ error: "VALIDATION_ERROR", message: "Requête incomplète" }, { status: 422 });
    }
    const { uid, token, password, confirmation } = parsed.data;

    const erreur = erreurNouveauMotDePasse(password, confirmation);
    if (erreur) {
      return NextResponse.json({ error: "WEAK_PASSWORD", message: erreur }, { status: 422 });
    }

    const user = await prisma.user.findUnique({
      where: { id: uid },
      select: { id: true, resetToken: true, resetTokenExpiry: true },
    });
    if (!user || !jetonEncoreValide(user.resetToken, user.resetTokenExpiry)) {
      return NextResponse.json(LIEN_INVALIDE, { status: 400 });
    }
    if (!(await compare(token, user.resetToken!))) {
      return NextResponse.json(LIEN_INVALIDE, { status: 400 });
    }

    // Nouveau mot de passe ; le jeton est effacé (usage unique).
    await prisma.user.update({
      where: { id: user.id },
      data: {
        passwordHash: await hash(password, 10),
        resetToken: null,
        resetTokenExpiry: null,
      },
    });

    await prisma.auditLog.create({
      data: {
        userId: user.id,
        action: "PASSWORD_RESET_DONE",
        entity: "USER",
        entityId: user.id,
        details: JSON.stringify({ ip: req.headers.get("x-forwarded-for") }),
      },
    });

    return NextResponse.json({ message: "Mot de passe modifié. Vous pouvez vous connecter." });
  } catch (error) {
    console.error("[RESET_PASSWORD_ERROR]", error);
    return NextResponse.json(
      { error: "INTERNAL_SERVER_ERROR", message: "Une erreur est survenue. Réessayez." },
      { status: 500 }
    );
  }
}
