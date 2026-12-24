import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import bcrypt from "bcryptjs";
import { authenticator } from "otplib";
import { prisma } from "@/lib/server/prisma";
import { __resetRateLimits } from "@/lib/server/rate-limit";
import { signJwt, verifyJwt } from "@/lib/server/jwt";
import { POST as connexion } from "@/app/api/v1/auth/login/route";
import { POST as connexionGoogle } from "@/app/api/v1/auth/firebase/route";
import { POST as verifier } from "@/app/api/v1/auth/2fa/verify/route";
import { POST as preparer } from "@/app/api/v1/auth/2fa/setup/route";
import { POST as activer } from "@/app/api/v1/auth/2fa/enable/route";
import { POST as desactiver } from "@/app/api/v1/auth/2fa/disable/route";
import { GET as moi } from "@/app/api/v1/auth/me/route";

const EMAIL = "cabinet@exemple.tg";
const MOT_DE_PASSE = "motdepasse-solide";
const EMPREINTE = bcrypt.hashSync(MOT_DE_PASSE, 4);

let compte: any;
let journal: any[];

const requete = (chemin: string, corps: unknown, jeton?: string) =>
  new NextRequest(`http://localhost/api/v1/auth/${chemin}`, {
    method: "POST",
    headers: { "content-type": "application/json", ...(jeton ? { authorization: `Bearer ${jeton}` } : {}) },
    body: JSON.stringify(corps),
  });

const parMotDePasse = (totp?: string, password = MOT_DE_PASSE) => connexion(requete("login", { email: EMAIL, password, totp }));
const parGoogle = () => connexionGoogle(requete("firebase", { idToken: "jeton-google-simule" }));

const session = () => signJwt({ userId: "u1", email: EMAIL, role: "CABINET", tenantId: "" });
const appeler = async (route: any, chemin: string, corps: unknown) => {
  const res = await route(requete(chemin, corps, await session()), { params: {} });
  return { statut: res.status, ...(await res.json()) };
};
const etat = async () => {
  const req = new NextRequest("http://localhost/api/v1/auth/me", { headers: { authorization: `Bearer ${await session()}` } });
  return (await moi(req, { params: {} } as never)).json();
};

beforeEach(() => {
  __resetRateLimits();
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("JWT_SECRET", "secret-de-test-assez-long-pour-la-production");
  vi.stubEnv("NEXT_PUBLIC_FIREBASE_API_KEY", "cle-de-test");
  vi.stubGlobal("fetch", vi.fn(async () => Response.json({ users: [{ email: EMAIL, localId: "g1", emailVerified: true, displayName: "Cabinet" }] })));
  // Compte Cabinet tel que l'inscription le laisse : 2FA exigée, rien de configuré.
  compte = {
    id: "u1", email: EMAIL, name: "Cabinet", passwordHash: EMPREINTE, isSuperAdmin: false,
    require2fa: true, twoFaSecret: null, backupCodes: null,
    userTenants: [{ tenantId: "t1", role: "CABINET", tenant: { id: "t1" } }],
  };
  vi.spyOn(prisma.user, "findUnique").mockImplementation((async () => (compte ? { ...compte } : null)) as never);
  journal = [];
  vi.spyOn(prisma.auditLog, "create").mockImplementation((async ({ data }: any) => journal.push(data)) as never);
  vi.spyOn(prisma.userTenant, "findMany").mockResolvedValue([] as never);
  vi.spyOn(prisma.user, "update").mockImplementation((async ({ data }: any) => Object.assign(compte, data)) as never);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const MOYENS: Array<[string, () => Promise<Response>]> = [
  ["mot de passe", () => parMotDePasse()],
  ["Google", parGoogle],
];

describe.each(MOYENS)("connexion par %s", (_nom, connecter) => {
  it("sans secret : ouvre la session et envoie vers la configuration", async () => {
    const res = await connecter();
    const corps = await res.json();
    expect((await verifyJwt(corps.token))?.userId).toBe("u1");
    expect(corps).toMatchObject({ require2fa: false, configurer2fa: true, tenantId: "t1" });
    expect(res.headers.get("set-cookie")).toMatch(/^fl_token=.+HttpOnly/i);
  });

  it("avec secret : aucune session sans le code, puis session avec le bon code", async () => {
    compte.twoFaSecret = authenticator.generateSecret();
    compte.backupCodes = "[]";
    const res = await connecter();
    const corps = await res.json();
    expect(corps).toMatchObject({ require2fa: true, token: "" });
    expect(res.headers.get("set-cookie")).toBeNull();

    const refus = await verifier(requete("2fa/verify", { challenge: corps.challenge, otp: "abcdef" }));
    expect(refus.status).toBe(401);
    const accord = await verifier(requete("2fa/verify", { challenge: corps.challenge, otp: authenticator.generate(compte.twoFaSecret) }));
    expect((await verifyJwt((await accord.json()).token))?.userId).toBe("u1");
  });

  it("un secret sans codes de secours, ou l'inverse, exige toujours un code", async () => {
    compte.twoFaSecret = authenticator.generateSecret();
    expect((await (await connecter()).json()).require2fa).toBe(true);
    compte.twoFaSecret = null;
    compte.backupCodes = JSON.stringify([{ hash: "x", used: false }]);
    expect((await (await connecter()).json()).require2fa).toBe(true);
  });

  it("un compte sans 2FA exigée n'est pas envoyé vers la configuration", async () => {
    compte.require2fa = false;
    expect(await (await connecter()).json()).toMatchObject({ require2fa: false, configurer2fa: false });
  });
});

describe("journal des connexions", () => {
  it.each([["MOT_DE_PASSE", () => parMotDePasse()], ["GOOGLE", parGoogle]] as const)("inscrit une connexion %s", async (moyen, connecter) => {
    await connecter();
    expect(journal).toHaveLength(1);
    expect(journal[0]).toMatchObject({ action: "CONNEXION", userId: "u1", tenantId: "t1" });
    expect(JSON.parse(journal[0].details)).toEqual({ moyen, ip: "unknown" });
  });

  it("n'inscrit rien tant que le code n'est pas validé", async () => {
    compte.twoFaSecret = authenticator.generateSecret();
    const { challenge } = await (await parMotDePasse()).json();
    await verifier(requete("2fa/verify", { challenge, otp: "abcdef" }));
    await parMotDePasse(undefined, "mauvais");
    expect(journal).toHaveLength(0);
    await verifier(requete("2fa/verify", { challenge, otp: authenticator.generate(compte.twoFaSecret) }));
    expect(journal.map((l) => JSON.parse(l.details).moyen)).toEqual(["DOUBLE_AUTH"]);
  });

  it("une panne du journal n'empêche pas la connexion", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.spyOn(prisma.auditLog, "create").mockRejectedValue(new Error("base indisponible"));
    expect((await parMotDePasse()).status).toBe(200);
  });
});

describe("premier facteur", () => {
  it("un mauvais mot de passe reste refusé sans secret", async () => {
    expect((await parMotDePasse(undefined, "mauvais")).status).toBe(401);
  });

  it("mot de passe et code dans la même requête : seul le bon code ouvre la session", async () => {
    compte.twoFaSecret = authenticator.generateSecret();
    expect((await parMotDePasse("abcdef")).status).toBe(401);
    expect((await parMotDePasse(authenticator.generate(compte.twoFaSecret))).status).toBe(200);
  });

  it("les codes de développement n'ouvrent plus rien, même hors production", async () => {
    vi.stubEnv("NODE_ENV", "development");
    compte.backupCodes = "[]";
    expect((await parMotDePasse("123456")).status).toBe(401);
  });

  it("un nouveau compte Cabinet créé avec Google entre directement", async () => {
    compte = null;
    vi.spyOn(prisma.user, "create").mockImplementation((async ({ data }: any) => ({ id: "u2", twoFaSecret: null, backupCodes: null, ...data })) as never);
    vi.spyOn(prisma, "$transaction").mockResolvedValue({ id: "t2" } as never);
    const res = await connexionGoogle(requete("firebase", { idToken: "jeton-google-simule", role: "CABINET" }));
    const corps = await res.json();
    expect((await verifyJwt(corps.token))?.userId).toBe("u2");
    expect(corps).toMatchObject({ tenantId: "t2", configurer2fa: true });
  });
});

describe("configuration de la 2FA", () => {
  it("parcours complet : la connexion suivante demande le code", async () => {
    expect(await etat()).toMatchObject({ require2fa: true, doubleAuth: "A_CONFIGURER" });
    const { secret, jeton } = await appeler(preparer, "2fa/setup", {});
    const fin = await appeler(activer, "2fa/enable", { otp: authenticator.generate(secret), jeton });
    expect(fin.backupCodes).toHaveLength(8);
    expect(compte.twoFaSecret).toBe(secret);
    const vu = await etat();
    expect(vu.doubleAuth).toBe("ACTIVE");
    expect(JSON.stringify(vu)).not.toContain(secret);
    expect((await (await parMotDePasse()).json()).require2fa).toBe(true);
    expect((await parMotDePasse(fin.backupCodes[0])).status).toBe(200);
  });

  it("une configuration abandonnée ne bloque pas la connexion", async () => {
    await appeler(preparer, "2fa/setup", {});
    expect(compte.twoFaSecret).toBeNull();
    expect(await (await parMotDePasse()).json()).toMatchObject({ require2fa: false, configurer2fa: true });
  });

  it("une 2FA active ne peut pas être remplacée depuis une session ouverte", async () => {
    const { secret, jeton } = await appeler(preparer, "2fa/setup", {});
    compte.twoFaSecret = "ANCIENSECRET";
    compte.backupCodes = "[]";
    expect((await appeler(preparer, "2fa/setup", {})).statut).toBe(409);
    expect((await appeler(activer, "2fa/enable", { otp: authenticator.generate(secret), jeton })).statut).toBe(409);
    expect(compte.twoFaSecret).toBe("ANCIENSECRET");
  });

  it("refuse un mauvais code et le jeton d'un autre compte", async () => {
    const { secret, jeton } = await appeler(preparer, "2fa/setup", {});
    const faux = authenticator.generate(authenticator.generateSecret());
    expect((await appeler(activer, "2fa/enable", { otp: faux, jeton })).error).toBe("INVALID_OTP");
    compte.id = "u9";
    expect((await appeler(activer, "2fa/enable", { otp: authenticator.generate(secret), jeton })).error).toBe("SETUP_EXPIRED");
    expect(await verifyJwt(jeton)).toBeNull();
    expect(compte.twoFaSecret).toBeNull();
  });

  it("un compte Google sans mot de passe reçoit une explication à la désactivation", async () => {
    compte.passwordHash = null;
    expect(await appeler(desactiver, "2fa/disable", { password: "x" })).toMatchObject({ statut: 400, error: "NO_PASSWORD_SET" });
  });
});
