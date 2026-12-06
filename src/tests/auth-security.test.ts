import { describe, it, expect, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import { SignJWT } from "jose";
import { signJwt, verifyJwt, sign2faChallenge, verify2faChallenge } from "@/lib/server/jwt";
import { hit, __resetRateLimits } from "@/lib/server/rate-limit";
import { POST as verify2fa } from "@/app/api/v1/auth/2fa/verify/route";
import { POST as firebaseLogin } from "@/app/api/v1/auth/firebase/route";

function jsonReq(url: string, body: unknown) {
  return new NextRequest(url, {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": "203.0.113.7" },
    body: JSON.stringify(body),
  });
}

describe("JWT : séparation session / défi 2FA", () => {
  it("un jeton de session est accepté comme session", async () => {
    const t = await signJwt({ userId: "u1", email: "a@b.tg", role: "GERANT", tenantId: "t1" });
    expect((await verifyJwt(t))?.userId).toBe("u1");
  });

  it("un défi 2FA n'est jamais accepté comme session", async () => {
    const challenge = await sign2faChallenge("u1");
    expect(await verifyJwt(challenge)).toBeNull();
    expect(await verify2faChallenge(challenge)).toBe("u1");
  });

  it("un jeton de session n'est pas accepté comme défi 2FA", async () => {
    const t = await signJwt({ userId: "u1", email: "a@b.tg", role: "GERANT" });
    expect(await verify2faChallenge(t)).toBeNull();
  });

  it("un jeton signé avec l'ancien secret public est rejeté", async () => {
    const forged = await new SignJWT({ userId: "victim", email: "x@y.tg", role: "ADMIN_SYS" })
      .setProtectedHeader({ alg: "HS256" })
      .setExpirationTime("7d")
      .sign(new TextEncoder().encode("fisclens-default-secret-key-togo-2025-08-16"));
    expect(await verifyJwt(forged)).toBeNull();
  });
});

describe("Limiteur de débit", () => {
  beforeEach(() => __resetRateLimits());

  it("bloque au-delà de la limite dans la fenêtre", () => {
    for (let i = 0; i < 5; i++) expect(hit("k", 5, 60_000)).toBe(true);
    expect(hit("k", 5, 60_000)).toBe(false);
    expect(hit("autre", 5, 60_000)).toBe(true);
  });
});

describe("/auth/2fa/verify", () => {
  beforeEach(() => __resetRateLimits());

  it("refuse un simple userId (contournement du mot de passe)", async () => {
    const res = await verify2fa(jsonReq("http://localhost/api/v1/auth/2fa/verify", { userId: "u1", otp: "123456" }));
    expect(res.status).toBe(400);
  });

  it("refuse un défi falsifié", async () => {
    const res = await verify2fa(jsonReq("http://localhost/api/v1/auth/2fa/verify", { challenge: "abc.def.ghi", otp: "123456" }));
    expect(res.status).toBe(401);
    expect((await res.json()).error).toBe("INVALID_CHALLENGE");
  });
});

describe("/auth/firebase", () => {
  beforeEach(() => __resetRateLimits());

  it("refuse un jeton Google non signé (plus de repli sur decodeJwt)", async () => {
    const saved = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
    delete process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
    try {
      const header = Buffer.from(JSON.stringify({ alg: "none", typ: "JWT" })).toString("base64url");
      const payload = Buffer.from(
        JSON.stringify({ email: "victime@exemple.tg", sub: "x", email_verified: true })
      ).toString("base64url");
      const res = await firebaseLogin(
        jsonReq("http://localhost/api/v1/auth/firebase", { idToken: `${header}.${payload}.` })
      );
      expect(res.status).toBe(401);
    } finally {
      if (saved !== undefined) process.env.NEXT_PUBLIC_FIREBASE_API_KEY = saved;
    }
  });
});
