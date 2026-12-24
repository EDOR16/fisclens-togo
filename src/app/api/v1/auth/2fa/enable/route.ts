export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import { authenticator } from "otplib";
import { prisma } from "@/lib/server/prisma";
import { withGuard, AuthenticatedContext } from "@/lib/server/with-guard";
import { verifierConfig2fa } from "@/lib/server/jwt";
import { etatDoubleAuth } from "@/lib/server/deux-facteurs";

const EnableSchema = z.object({
  otp: z.string().length(6, "Le code doit contenir 6 chiffres"),
  // Jeton rendu par /auth/2fa/setup ; il porte le secret à confirmer.
  jeton: z.string().min(1),
});

/**
 * Valide le premier code OTP saisi par l'utilisateur,
 * active la 2FA (require2fa: true) et génère 8 codes de secours uniques.
 */
export const POST = withGuard(
  async (req: NextRequest, ctx: AuthenticatedContext) => {
    try {
      const body = await req.json();
      const parsed = EnableSchema.safeParse(body);

      if (!parsed.success) {
        return NextResponse.json(
          { error: "VALIDATION_ERROR", details: parsed.error.format() },
          { status: 400 }
        );
      }

      const { otp, jeton } = parsed.data;

      const user = await prisma.user.findUnique({
        where: { id: ctx.user.userId },
      });

      if (!user) {
        return NextResponse.json(
          { error: "USER_NOT_FOUND", message: "Utilisateur introuvable" },
          { status: 404 }
        );
      }

      if (etatDoubleAuth(user) === "ACTIVE") {
        return NextResponse.json(
          { error: "2FA_ALREADY_ACTIVE", message: "La double authentification est déjà active." },
          { status: 409 }
        );
      }

      const secret = await verifierConfig2fa(jeton, user.id);
      if (!secret) {
        return NextResponse.json(
          { error: "SETUP_EXPIRED", message: "Configuration expirée. Annulez puis relancez l'activation." },
          { status: 400 }
        );
      }

      // Vérification du code OTP
      const isValid = authenticator.check(otp, secret);
      if (!isValid) {
        return NextResponse.json(
          { error: "INVALID_OTP", message: "Code OTP invalide. Vérifiez l'heure de votre appareil." },
          { status: 400 }
        );
      }

      // Génération de 8 codes de secours alphanumériques uniques (format XXXX-XXXX)
      const plainBackupCodes: string[] = [];
      const hashedBackupCodes: Array<{ hash: string; used: boolean }> = [];

      for (let i = 0; i < 8; i++) {
        const rawCode = crypto.randomBytes(4).toString("hex").toUpperCase();
        const formattedCode = `${rawCode.slice(0, 4)}-${rawCode.slice(4, 8)}`;
        plainBackupCodes.push(formattedCode);
        const hash = await bcrypt.hash(formattedCode.replace("-", ""), 10);
        hashedBackupCodes.push({ hash, used: false });
      }

      // Sauvegarde et activation
      await prisma.user.update({
        where: { id: user.id },
        data: {
          require2fa: true,
          twoFaSecret: secret,
          backupCodes: JSON.stringify(hashedBackupCodes),
        },
      });

      return NextResponse.json({
        success: true,
        message: "Authentification à deux facteurs activée avec succès.",
        backupCodes: plainBackupCodes,
      });
    } catch (err: unknown) {
      console.error("[2FA_ENABLE_ERROR]", err);
      return NextResponse.json(
        {
          error: "ENABLE_FAILED",
          message: err instanceof Error ? err.message : "Erreur lors de l'activation de la 2FA",
        },
        { status: 500 }
      );
    }
  },
  { requireTenant: false }
);
