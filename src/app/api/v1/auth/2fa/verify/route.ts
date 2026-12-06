export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/server/prisma";
import { signJwt, verify2faChallenge } from "@/lib/server/jwt";
import { rateLimit, clientIp } from "@/lib/server/rate-limit";
import { authenticator } from "otplib";

const VerifySchema = z.object({
  // Jeton de défi émis après validation du 1er facteur (mot de passe ou Google).
  // Un simple userId ne suffit plus : il permettait de contourner le mot de passe.
  challenge: z.string().min(1),
  otp: z.string().min(6, "Code invalide").max(10, "Code invalide"),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = VerifySchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", details: parsed.error.format() },
        { status: 400 }
      );
    }

    const { challenge, otp } = parsed.data;
    const cleanOtp = otp.trim().replace(/[\s-]/g, "");

    const userId = await verify2faChallenge(challenge);
    if (!userId) {
      return NextResponse.json(
        { error: "INVALID_CHALLENGE", message: "Vérification expirée — reconnectez-vous" },
        { status: 401 }
      );
    }

    // Anti brute-force du code à 6 chiffres
    const limited = rateLimit([
      { key: `2fa:user:${userId}`, limit: 5, windowMs: 5 * 60_000 },
      { key: `2fa:ip:${clientIp(req)}`, limit: 20, windowMs: 15 * 60_000 },
    ]);
    if (limited) return limited;

    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: {
        userTenants: true,
      },
    });

    if (!user) {
      return NextResponse.json(
        { error: "INVALID_CHALLENGE", message: "Vérification expirée — reconnectez-vous" },
        { status: 401 }
      );
    }

    let isValid = false;
    let usedBackupIndex = -1;

    // 1. Vérifier si c'est un code TOTP (6 chiffres)
    if (/^\d{6}$/.test(cleanOtp) && user.twoFaSecret) {
      isValid = authenticator.check(cleanOtp, user.twoFaSecret);
    }

    // 2. Si non valide par TOTP, vérifier si c'est un code de secours (8 caractères)
    if (!isValid && user.backupCodes) {
      try {
        const backupList: Array<{ hash: string; used: boolean }> = JSON.parse(
          user.backupCodes
        );
        for (let i = 0; i < backupList.length; i++) {
          const item = backupList[i];
          if (item && !item.used) {
            const match = await bcrypt.compare(cleanOtp.toUpperCase(), item.hash);
            if (match) {
              isValid = true;
              usedBackupIndex = i;
              item.used = true;
              // Mettre à jour la liste des codes en DB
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

    // 3. Fallback uniquement en environnement de développement local si aucun secret n'est configuré
    if (!isValid && process.env.NODE_ENV !== "production" && !user.twoFaSecret) {
      isValid = cleanOtp === "123456" || cleanOtp === "000000";
    }

    if (!isValid) {
      return NextResponse.json(
        { error: "INVALID_OTP", message: "Code TOTP ou code de secours incorrect" },
        { status: 401 }
      );
    }

    const primaryMembership = user.userTenants[0];
    const tenantId = primaryMembership ? primaryMembership.tenantId : "";
    const role = primaryMembership ? primaryMembership.role : "GERANT";

    const token = await signJwt({
      userId: user.id,
      email: user.email,
      role,
      tenantId,
    });

    const response = NextResponse.json({
      token,
      tenantId,
      usedBackupCode: usedBackupIndex !== -1,
    });

    response.cookies.set("fl_token", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 7 * 24 * 60 * 60,
    });

    return response;
  } catch (err: unknown) {
    console.error("[2FA_VERIFY_ERROR]", err);
    return NextResponse.json(
      {
        error: "INTERNAL_SERVER_ERROR",
        message: "Erreur interne",
      },
      { status: 500 }
    );
  }
}
