import { SignJWT, jwtVerify } from "jose";

/**
 * Secret de signature des JWT.
 * En production, JWT_SECRET est OBLIGATOIRE : l'ancien secret par défaut était
 * visible dans le dépôt public et aurait permis de forger un jeton pour n'importe
 * quel utilisateur. Hors production, un secret de développement est toléré.
 */
// Secrets publiés dans le dépôt : jamais acceptés en production.
const LEAKED_SECRETS = new Set([
  "fisclens-default-secret-key-togo-2025-08-16",
  "your-super-secret-jwt-key-change-this-in-production",
]);

function getSecret(): Uint8Array {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32 || LEAKED_SECRETS.has(secret)) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("JWT_SECRET manquant, trop court (32 caractères min.) ou publié dans le dépôt — générez-en un nouveau sur Vercel");
    }
    return new TextEncoder().encode(
      secret && !LEAKED_SECRETS.has(secret) ? secret : "fisclens-dev-only-secret-not-for-production-use"
    );
  }
  return new TextEncoder().encode(secret);
}

export type JwtPayload = {
  userId: string;
  email: string;
  role: string;
  tenantId?: string;
};

const SESSION_PURPOSE = "session";
const TWO_FA_PURPOSE = "2fa_challenge";

/**
 * Signe un token JWT de session avec une durée de validité de 7 jours.
 */
export async function signJwt(payload: JwtPayload): Promise<string> {
  return new SignJWT({ ...payload, purpose: SESSION_PURPOSE })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(getSecret());
}

/**
 * Vérifie la signature et l'expiration d'un token JWT de session.
 * Un jeton de défi 2FA n'est jamais accepté comme session.
 */
export async function verifyJwt(token: string): Promise<JwtPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSecret(), { algorithms: ["HS256"] });
    if (payload.purpose && payload.purpose !== SESSION_PURPOSE) return null;
    return payload as unknown as JwtPayload;
  } catch {
    return null;
  }
}

/**
 * Jeton de défi 2FA (5 minutes) : prouve que le premier facteur (mot de passe
 * ou Google) a été validé. Exigé par /auth/2fa/verify à la place d'un simple userId.
 */
export async function sign2faChallenge(userId: string): Promise<string> {
  return new SignJWT({ userId, purpose: TWO_FA_PURPOSE })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("5m")
    .sign(getSecret());
}

export async function verify2faChallenge(token: string): Promise<string | null> {
  try {
    const { payload } = await jwtVerify(token, getSecret(), { algorithms: ["HS256"] });
    if (payload.purpose !== TWO_FA_PURPOSE || typeof payload.userId !== "string") return null;
    return payload.userId;
  } catch {
    return null;
  }
}

const CONFIG_2FA_PURPOSE = "2fa_setup";

/**
 * Jeton de configuration 2FA (15 minutes) : porte le secret proposé jusqu'à la
 * saisie du premier code. Rien n'est écrit sur le compte avant cette
 * confirmation, donc une configuration abandonnée ne bloque pas la connexion.
 */
export async function signerConfig2fa(userId: string, secret: string): Promise<string> {
  return new SignJWT({ userId, secret, purpose: CONFIG_2FA_PURPOSE })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("15m")
    .sign(getSecret());
}

/** Renvoie le secret si le jeton est valide et appartient à cet utilisateur. */
export async function verifierConfig2fa(token: string, userId: string): Promise<string | null> {
  try {
    const { payload: p } = await jwtVerify(token, getSecret(), { algorithms: ["HS256"] });
    if (p.purpose !== CONFIG_2FA_PURPOSE || p.userId !== userId || typeof p.secret !== "string") return null;
    return p.secret;
  } catch {
    return null;
  }
}

const INVITATION_PURPOSE = "invitation_dossier";
export type InvitationJeton = { tenantId: string; email: string; role: string; jti: string };

/** Lien d'invitation à un dossier (7 jours). N'ouvre jamais de session à lui seul. */
export async function signerInvitation({ jti, ...i }: InvitationJeton): Promise<string> {
  return new SignJWT({ ...i, purpose: INVITATION_PURPOSE })
    .setProtectedHeader({ alg: "HS256" })
    .setJti(jti)
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(getSecret());
}

export async function verifierInvitation(token: string): Promise<InvitationJeton | null> {
  try {
    const { payload: p } = await jwtVerify(token, getSecret(), { algorithms: ["HS256"] });
    if (p.purpose !== INVITATION_PURPOSE) return null;
    if (![p.tenantId, p.email, p.role, p.jti].every((v) => typeof v === "string" && v)) return null;
    return { tenantId: p.tenantId as string, email: p.email as string, role: p.role as string, jti: p.jti as string };
  } catch {
    return null;
  }
}
