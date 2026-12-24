import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { prisma } from "@/lib/server/prisma";
import { signJwt } from "@/lib/server/jwt";
import { suiteEchecSession } from "@/lib/session-etat";
import { POST as deconnexion } from "@/app/api/v1/auth/logout/route";
import { GET as moi } from "@/app/api/v1/auth/me/route";

afterEach(() => vi.restoreAllMocks());

describe("session", () => {
  it("la déconnexion efface le cookie httpOnly", async () => {
    const cookie = (await deconnexion()).headers.get("set-cookie") ?? "";
    expect(cookie).toMatch(/^fl_token=;/);
    expect(cookie).toMatch(/Max-Age=0/i);
    expect(cookie).toMatch(/Path=\//i);
    expect(cookie).toMatch(/HttpOnly/i);
  });

  it("une panne passagère ne termine pas la session", () => {
    expect(suiteEchecSession(500, true)).toBe("REESSAYER");
    expect(suiteEchecSession(undefined, true)).toBe("REESSAYER");
    expect(suiteEchecSession(401, true)).toBe("FIN_DE_SESSION");
    expect(suiteEchecSession(403, true)).toBe("OUBLIER_DOSSIER");
    expect(suiteEchecSession(403, false)).toBe("FIN_DE_SESSION");
  });

  it("le propriétaire sans aucun dossier est reconnu", async () => {
    vi.spyOn(prisma.user, "findUnique").mockResolvedValue({ id: "u1", email: "a@b.tg", name: "A", isSuperAdmin: true } as never);
    vi.spyOn(prisma.tenant, "findMany").mockResolvedValue([] as never);
    const token = await signJwt({ userId: "u1", email: "a@b.tg", role: "ADMIN_SYS", tenantId: "" });
    const res = await moi(new NextRequest("http://localhost/api/v1/auth/me", { headers: { authorization: `Bearer ${token}` } }), { params: {} } as never);
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ role: "ADMIN_SYS", isSuperAdmin: true, tenants: [] });
  });
});
