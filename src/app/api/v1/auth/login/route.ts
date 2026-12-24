export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/server/prisma";
import { signJwt, sign2faChallenge } from "@/lib/server/jwt";
import { journaliserConnexion } from "@/lib/server/journal-connexions";
import { rateLimit, clientIp } from "@/lib/server/rate-limit";
import { codeExige, etatDoubleAuth } from "@/lib/server/deux-facteurs";

import { authenticator } from "otplib";

const LoginInputSchema = z.object({
  email: z.string().email("Email invalide"),
  password: z.string().min(1, "Mot de passe requis"),
  totp: z.string().optional(),
});

// Durée de vie du cookie alignée sur l'expiration du JWT (signJwt utilise "7d")
const TOKEN_MAX_AGE_SECONDS = 7 * 24 * 60 * 60;

export async function POST(req: NextRequest) {
  try {
    // 1. Parsing sécurisé
    let body;
    try {
      body = await req.json();
    } catch (e) {
      return NextResponse.json({ error: "INVALID_JSON" }, { status: 400 });
    }

    const parsed = LoginInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", details: parsed.error.format() },
        { status: 400 }
      );
    }

    const { email, password, totp } = parsed.data;
    const normalizedEmail = email.toLowerCase().trim();

    // Anti brute-force : par IP et par compte
    const limited = rateLimit([
      { key: `login:ip:${clientIp(req)}`, limit: 30, windowMs: 15 * 60_000 },
      { key: `login:email:${normalizedEmail}`, limit: 10, windowMs: 15 * 60_000 },
    ]);
    if (limited) return limited;

    // 2. Recherche utilisateur (avec gestion d'erreur DB)
    let user;
    try {
      user = await prisma.user.findUnique({
        where: { email: normalizedEmail },
        include: {
          userTenants: {
            include: { tenant: true },
          },
        },
      });
    } catch (dbError) {
      console.error("[LOGIN_DB_ERROR]", dbError);
      return NextResponse.json(
        {
          error: "DB_CONNECTION_FAILED",
          message: "Service momentanément indisponible. Réessayez dans un instant.",
        },
        { status: 503 }
      );
    }

    if (!user) {
      // Sécurité : ne pas révéler si l'email existe ou non
      return NextResponse.json(
        { error: "INVALID_CREDENTIALS", message: "Email ou mot de passe incorrect" },
        { status: 401 }
      );
    }

    // 3. Vérification mot de passe
    if (!user.passwordHash) {
      // Compte créé via Google/Firebase : pas de mot de passe local à comparer
      return NextResponse.json(
        { error: "NO_PASSWORD_SET", message: "Ce compte utilise la connexion Google. Utilisez « Continuer avec Google »." },
        { status: 401 }
      );
    }

    const match = await bcrypt.compare(password, user.passwordHash);
    if (!match) {
      return NextResponse.json(
        { error: "INVALID_CREDENTIALS", message: "Email ou mot de passe incorrect" },
        { status: 401 }
      );
    }

    // 4. Préparation contexte
    const primaryMembership = user.userTenants[0];

    // Un utilisateur sans aucune adhésion à un tenant ne peut pas se connecter
    // normalement (sauf super-admin, traité comme dans with-guard.ts).
    if (!primaryMembership && !user.isSuperAdmin) {
      return NextResponse.json(
        {
          error: "NO_TENANT_ASSIGNED",
          message: "Ce compte n'est rattaché à aucun dossier. Contactez un administrateur.",
        },
        { status: 403 }
      );
    }

    const tenantId = primaryMembership ? primaryMembership.tenantId : "";
    const role = primaryMembership ? primaryMembership.role : "ADMIN_SYS";

    // 5. Gestion 2FA — si configurée, vérifier le code fourni ou demander le code
    if (codeExige(user)) {
      if (!totp) {
        return NextResponse.json({
          token: "",
          tenantId: "",
          require2fa: true,
          challenge: await sign2faChallenge(user.id),
        });
      }

      const cleanOtp = totp.trim().replace(/[\s-]/g, "");
      let isValid = false;

      // TOTP (6 chiffres)
      if (/^\d{6}$/.test(cleanOtp) && user.twoFaSecret) {
        isValid = authenticator.check(cleanOtp, user.twoFaSecret);
      }

      // Codes de secours
      if (!isValid && user.backupCodes) {
        try {
          const backupList: Array<{ hash: string; used: boolean }> = JSON.parse(
            user.backupCodes
          );
          for (let i = 0; i < backupList.length; i++) {
            const item = backupList[i];
            if (item && !item.used) {
              const matchBackup = await bcrypt.compare(cleanOtp.toUpperCase(), item.hash);
              if (matchBackup) {
                isValid = true;
                item.used = true;
                await prisma.user.update({
                  where: { id: user.id },
                  data: { backupCodes: JSON.stringify(backupList) },
                });
                break;
              }
            }
          }
        } catch (e) {
          console.error("[BACKUP_CODE_PARSE_ERROR]", e);
        }
      }

      if (!isValid) {
        return NextResponse.json(
          { error: "INVALID_2FA", message: "Code 2FA incorrect ou expiré" },
          { status: 401 }
        );
      }
    }

    // 6. Génération Token
    let token;
    try {
      token = await signJwt({
        userId: user.id,
        email: user.email,
        role,
        tenantId,
      });
    } catch (jwtError) {
      console.error("[LOGIN_JWT_ERROR]", jwtError);
      return NextResponse.json({ error: "TOKEN_GENERATION_FAILED" }, { status: 500 });
    }

    await journaliserConnexion(req, { userId: user.id, tenantId, moyen: codeExige(user) ? "DOUBLE_AUTH" : "MOT_DE_PASSE" });

    const response = NextResponse.json({
      token,
      tenantId,
      require2fa: false,
      // 2FA exigée mais pas encore configurée : le client ouvre la page Sécurité.
      configurer2fa: etatDoubleAuth(user) === "A_CONFIGURER",
      userId: user.id,
    });

    // 7. Pose du cookie httpOnly — lu par middleware.ts lors des navigations plein-page.
    //    Le token est aussi renvoyé en JSON ci-dessus pour les appels fetch (api-client.ts)
    //    qui l'utilisent en header Authorization.
    response.cookies.set("fl_token", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: TOKEN_MAX_AGE_SECONDS,
    });

    return response;

  } catch (err: unknown) {
    console.error("[LOGIN_CRITICAL_ERROR]", err);
    return NextResponse.json(
      {
        error: "INTERNAL_SERVER_ERROR",
        message: "Erreur interne inattendue",
      },
      { status: 500 }
    );
  }
}