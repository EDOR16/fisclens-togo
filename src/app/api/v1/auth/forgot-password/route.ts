import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/server/prisma";
import { hash } from "bcryptjs";
import crypto from "crypto";
import { Resend } from "resend";
import { rateLimit, clientIp } from "@/lib/server/rate-limit";
import { DUREE_LIEN_MS, lienReinitialisation, urlApplication } from "@/lib/auth/reinitialisation";

// Validation stricte de l'email entrant
const ForgotPasswordSchema = z.object({
  email: z.string().email("Format d'email invalide").toLowerCase().trim(),
});

const MESSAGE_GENERIQUE =
  "Si cet email est associé à un compte, vous recevrez un lien de réinitialisation valable 15 minutes.";

/**
 * Expéditeur des emails. Avec le domaine de test de Resend (onboarding@resend.dev),
 * Resend n'accepte d'envoyer qu'à l'adresse du compte Resend : pour écrire aux
 * utilisateurs, vérifiez un domaine dans Resend et renseignez RESEND_FROM
 * (ex. « FiscLens Togo <no-reply@votre-domaine.tg> »).
 */
const EXPEDITEUR = process.env.RESEND_FROM || "FiscLens Togo <onboarding@resend.dev>";

export async function POST(req: NextRequest) {
  try {
    const limited = rateLimit([{ key: `forgot:ip:${clientIp(req)}`, limit: 5, windowMs: 15 * 60_000 }]);
    if (limited) return limited;

    // Vérifié AVANT de chercher le compte : la réponse ne dépend pas de son existence.
    const apiKey = process.env.RESEND_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        {
          error: "EMAIL_NOT_CONFIGURED",
          message:
            "L'envoi d'emails n'est pas encore configuré sur cette plateforme. Contactez l'administrateur pour réinitialiser votre mot de passe.",
        },
        { status: 503 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const parsed = ForgotPasswordSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", message: "Adresse email invalide" },
        { status: 422 }
      );
    }

    const { email } = parsed.data;

    // 1. Rechercher l'utilisateur. On renvoie toujours le même message pour ne pas
    //    révéler si un compte existe.
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      return NextResponse.json({ message: MESSAGE_GENERIQUE }, { status: 200 });
    }

    // 2. Jeton aléatoire ; seule son empreinte bcrypt est stockée.
    const resetToken = crypto.randomBytes(32).toString("hex");
    const hashedToken = await hash(resetToken, 10);
    const expiresAt = new Date(Date.now() + DUREE_LIEN_MS);

    await prisma.user.update({
      where: { id: user.id },
      data: { resetToken: hashedToken, resetTokenExpiry: expiresAt },
    });

    // 3. Lien vers la page /reset-password de CETTE application
    const base = urlApplication(process.env.NEXT_PUBLIC_APP_URL, new URL(req.url).origin);
    const resetLink = lienReinitialisation(base, resetToken, user.id);

    // 4. Envoi au titulaire du compte
    const resend = new Resend(apiKey);
    const { error: envoiErreur } = await resend.emails.send({
      from: EXPEDITEUR,
      to: [user.email],
      subject: "Réinitialisation de votre mot de passe — FiscLens Togo",
      html: `
        <div style="font-family: sans-serif; max-width: 600px; margin: auto; padding: 20px;">
          <h2 style="color: #0B3D2E;">FiscLens Togo</h2>
          <p>Bonjour,</p>
          <p>Une réinitialisation du mot de passe a été demandée pour ce compte.</p>
          <a href="${resetLink}"
             style="display: inline-block; background: #0B3D2E; color: white;
                    padding: 12px 24px; text-decoration: none; border-radius: 6px;
                    font-weight: bold; margin: 20px 0;">
            Choisir un nouveau mot de passe
          </a>
          <p style="color: #666; font-size: 12px; margin-top: 20px;">
            Ce lien expire dans 15 minutes et ne sert qu'une fois.<br/>
            Si vous n'êtes pas à l'origine de cette demande, ignorez cet email : votre mot de passe reste inchangé.
          </p>
        </div>
      `,
    });

    // 5. Journal d'audit (succès ou échec de l'envoi)
    await prisma.auditLog.create({
      data: {
        userId: user.id,
        action: envoiErreur ? "PASSWORD_RESET_EMAIL_FAILED" : "PASSWORD_RESET_REQUESTED",
        entity: "USER",
        entityId: user.id,
        details: JSON.stringify({
          ip: req.headers.get("x-forwarded-for"),
          ...(envoiErreur ? { erreur: envoiErreur.message } : {}),
        }),
      },
    });

    if (envoiErreur) console.error("[FORGOT_PASSWORD_EMAIL_ERROR]", envoiErreur);

    // Même réponse que pour un compte inconnu (pas d'énumération) ; l'échec éventuel
    // est tracé dans le journal d'audit.
    return NextResponse.json({ message: MESSAGE_GENERIQUE }, { status: 200 });
  } catch (error) {
    console.error("[FORGOT_PASSWORD_ERROR]", error);
    return NextResponse.json(
      { error: "INTERNAL_SERVER_ERROR", message: "Une erreur est survenue lors de la demande." },
      { status: 500 }
    );
  }
}
