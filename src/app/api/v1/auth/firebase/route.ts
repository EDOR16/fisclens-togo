export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/server/prisma";
import { signJwt, sign2faChallenge } from "@/lib/server/jwt";
import { journaliserConnexion } from "@/lib/server/journal-connexions";
import { rateLimit, clientIp as getClientIp } from "@/lib/server/rate-limit";
import { provisionTenant } from "@/lib/server/provisioning";
import { codeExige, etatDoubleAuth } from "@/lib/server/deux-facteurs";
import { CODES_PAYS_SELECTIONNABLES } from "@/lib/pays/registre";

const FirebaseInputSchema = z.object({
  idToken: z.string().min(10, "Token Firebase requis"),
  companyName: z.string().optional(),
  regime: z.enum(["REEL_NORMAL", "RSI", "TPU"]).optional().default("REEL_NORMAL"),
  pays: z.enum(CODES_PAYS_SELECTIONNABLES).optional().default("TG"),
  nif: z.string().optional(),
  role: z.enum(["GERANT", "COMPTABLE", "CABINET"]).optional().default("GERANT"),
  cgu: z.boolean().optional(),
  confidentialite: z.boolean().optional(),
});

const TOKEN_MAX_AGE_SECONDS = 7 * 24 * 60 * 60;

/**
 * Valide le token ID Firebase auprès de Google Identity Toolkit.
 * SÉCURITÉ : aucun repli sur un simple décodage du JWT — un jeton non signé
 * permettait de se connecter sous n'importe quelle adresse email.
 */
async function verifyFirebaseToken(idToken: string): Promise<{
  email: string;
  name?: string;
  uid: string;
  emailVerified: boolean;
}> {
  const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
  if (!apiKey) {
    throw new Error("Connexion Google non configurée");
  }

  const res = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${apiKey}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken }),
      cache: "no-store",
    }
  );
  if (!res.ok) {
    throw new Error("Token Google/Firebase invalide ou expiré");
  }

  const json = await res.json();
  const user = json.users?.[0];
  if (!user?.email || !user?.localId) {
    throw new Error("Token Google/Firebase invalide");
  }
  if (!user.emailVerified) {
    throw new Error("Adresse email Google non vérifiée");
  }

  return {
    email: String(user.email).toLowerCase().trim(),
    name: user.displayName || String(user.email).split("@")[0],
    uid: user.localId,
    emailVerified: true,
  };
}

export async function POST(req: NextRequest) {
  try {
    let body;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: "INVALID_JSON" }, { status: 400 });
    }

    const parsed = FirebaseInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", details: parsed.error.format() },
        { status: 400 }
      );
    }

    const { idToken, companyName, regime, pays, nif, role } = parsed.data;

    const limited = rateLimit([{ key: `firebase:ip:${getClientIp(req)}`, limit: 30, windowMs: 15 * 60_000 }]);
    if (limited) return limited;

    // 1. Vérification du token Firebase
    let googleUser;
    try {
      googleUser = await verifyFirebaseToken(idToken);
    } catch (err: any) {
      console.error("[FIREBASE_TOKEN_ERROR]", err);
      return NextResponse.json(
        { error: "INVALID_TOKEN", message: "Connexion Google refusée : jeton invalide, expiré ou email non vérifié" },
        { status: 401 }
      );
    }

    const normalizedEmail = googleUser.email;
    const clientIp = req.headers.get("x-forwarded-for") || req.headers.get("x-real-ip") || undefined;
    const userAgent = req.headers.get("user-agent") || undefined;

    // 2. Recherche utilisateur existant dans la base
    const existingUser = await prisma.user.findUnique({
      where: { email: normalizedEmail },
      include: {
        userTenants: {
          include: { tenant: true },
        },
      },
    });

    let userId = "";
    let userEmail = normalizedEmail;
    let tenantId = "";
    let userRole = role || "GERANT";
    let demanderCode = false;
    let configurer2fa = false;

    if (existingUser) {
      // Utilisateur existant
      userId = existingUser.id;
      userEmail = existingUser.email;
      demanderCode = codeExige(existingUser);
      configurer2fa = etatDoubleAuth(existingUser) === "A_CONFIGURER";

      const primaryMembership = existingUser.userTenants[0];

      if (primaryMembership) {
        tenantId = primaryMembership.tenantId;
        userRole = (primaryMembership.role as any) || userRole;
      } else {
        // Utilisateur existe mais n'a pas encore de tenant rattaché : on lui en provisionne un
        const targetCompanyName = companyName || existingUser.name || `${googleUser.name || "Mon Entreprise"}`;
        const newTenant = await provisionTenant({
          tenantName: targetCompanyName,
          ownerUserId: existingUser.id,
          regime: regime || "REEL_NORMAL",
          pays,
          nif,
          role: userRole,
          ip: clientIp,
          userAgent,
        });
        tenantId = newTenant.id;
        // La création d'un dossier Cabinet vient de rendre la 2FA obligatoire.
        if (userRole === "CABINET") {
          configurer2fa = etatDoubleAuth({ ...existingUser, require2fa: true }) === "A_CONFIGURER";
        }
      }

      // Mise à jour du nom / authProvider si nécessaire
      if (!existingUser.name && googleUser.name) {
        await prisma.user.update({
          where: { id: existingUser.id },
          data: { name: googleUser.name, authProvider: "GOOGLE" },
        });
      }
    } else {
      // 3. Nouvel utilisateur : Création compte + Provisioning de son espace de travail
      const targetCompanyName = companyName || `${googleUser.name || "Entreprise"} (${normalizedEmail.split("@")[0]})`;

      const newUser = await prisma.user.create({
        data: {
          email: normalizedEmail,
          name: googleUser.name || targetCompanyName,
          authProvider: "GOOGLE",
          require2fa: role === "CABINET",
        },
      });

      userId = newUser.id;
      userEmail = newUser.email;
      configurer2fa = etatDoubleAuth(newUser) === "A_CONFIGURER";

      const newTenant = await provisionTenant({
        tenantName: targetCompanyName,
        ownerUserId: newUser.id,
        regime: regime || "REEL_NORMAL",
        pays,
        nif,
        role: userRole,
        ip: clientIp,
        userAgent,
      });

      tenantId = newTenant.id;
    }

    // 4. Gestion 2FA (si configurée)
    if (demanderCode) {
      return NextResponse.json({
        token: "",
        tenantId: "",
        require2fa: true,
        challenge: await sign2faChallenge(userId),
      });
    }

    // 5. Génération du JWT de session FiscLens
    const token = await signJwt({
      userId,
      email: userEmail,
      role: userRole,
      tenantId,
    });

    await journaliserConnexion(req, { userId, tenantId, moyen: "GOOGLE" });

    const response = NextResponse.json({
      message: "Connexion Google réussie",
      token,
      tenantId,
      require2fa: false,
      // 2FA exigée mais pas encore configurée : le client ouvre la page Sécurité.
      configurer2fa,
    });

    // 6. Pose du cookie de session httpOnly fl_token
    response.cookies.set("fl_token", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: TOKEN_MAX_AGE_SECONDS,
    });

    return response;
  } catch (err: any) {
    console.error("[FIREBASE_AUTH_ROUTE_ERROR]", err);
    return NextResponse.json(
      {
        error: "INTERNAL_SERVER_ERROR",
        message: "Erreur interne lors de la connexion Google",
      },
      { status: 500 }
    );
  }
}
