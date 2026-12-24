export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from "next/server";
import { authenticator } from "otplib";
import QRCode from "qrcode";
import { prisma } from "@/lib/server/prisma";
import { withGuard, AuthenticatedContext } from "@/lib/server/with-guard";
import { signerConfig2fa } from "@/lib/server/jwt";
import { etatDoubleAuth } from "@/lib/server/deux-facteurs";

/**
 * Initialise la configuration 2FA pour l'utilisateur connecté.
 * Génère un secret TOTP et un QR Code en Base64.
 */
export const POST = withGuard(
  async (req: NextRequest, ctx: AuthenticatedContext) => {
    try {
      const user = await prisma.user.findUnique({
        where: { id: ctx.user.userId },
      });

      if (!user) {
        return NextResponse.json(
          { error: "USER_NOT_FOUND", message: "Utilisateur introuvable" },
          { status: 404 }
        );
      }

      // Une session ouverte ne suffit pas pour remplacer une 2FA active :
      // la désactivation, elle, redemande le mot de passe.
      if (etatDoubleAuth(user) === "ACTIVE") {
        return NextResponse.json(
          { error: "2FA_ALREADY_ACTIVE", message: "La double authentification est déjà active. Désactivez-la d'abord pour changer d'appareil." },
          { status: 409 }
        );
      }

      // Génération du secret TOTP
      const secret = authenticator.generateSecret();
      const appName = "FiscLens Togo";
      const otpauthUrl = authenticator.keyuri(user.email, appName, secret);

      // Génération du QR Code Data URL
      const qrCodeDataUrl = await QRCode.toDataURL(otpauthUrl, {
        width: 250,
        margin: 2,
        color: {
          dark: "#0f172a",
          light: "#ffffff",
        },
      });

      // Le secret n'est enregistré qu'après validation du premier code (route enable).
      return NextResponse.json({
        secret,
        jeton: await signerConfig2fa(user.id, secret),
        qrCodeDataUrl,
        otpauthUrl,
      });
    } catch (err: unknown) {
      console.error("[2FA_SETUP_ERROR]", err);
      return NextResponse.json(
        {
          error: "SETUP_FAILED",
          message: err instanceof Error ? err.message : "Erreur lors de la configuration 2FA",
        },
        { status: 500 }
      );
    }
  },
  { requireTenant: false }
);
