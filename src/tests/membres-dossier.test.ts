import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { laisseSansGerant } from "@/lib/membres/regles";
import { signJwt, verifyJwt, verifierInvitation } from "@/lib/server/jwt";

// Petite base en mémoire
const b = vi.hoisted(() => ({ users: [] as any[], liens: [] as any[], journal: [] as any[], consentements: [] as any[], n: 0 }));
vi.mock("@/lib/server/prisma", () => {
  const avecUser = (l: any) => ({ ...l, user: b.users.find((u) => u.id === l.userId) });
  const prisma: any = {
    user: {
      findUnique: async ({ where }: any) => b.users.find((u) => u.id === where.id || u.email === where.email) ?? null,
      create: async ({ data }: any) => { const u = { id: `u${++b.n}`, isSuperAdmin: false, ...data }; b.users.push(u); return u; },
    },
    tenant: { findUnique: async ({ where }: any) => ({ id: where.id, name: "IVA", pays: "TG" }) },
    userTenant: {
      findUnique: async ({ where: { userId_tenantId: k } }: any) => b.liens.find((l) => l.userId === k.userId && l.tenantId === k.tenantId) ?? null,
      findFirst: async ({ where }: any) => b.liens.map(avecUser).find((l) => l.tenantId === where.tenantId && l.user.email === where.user.email) ?? null,
      findMany: async ({ where }: any) => b.liens.filter((l) => l.tenantId === where.tenantId).map(avecUser),
      create: async ({ data }: any) => { b.liens.push({ id: `l${++b.n}`, createdAt: new Date(), ...data }); },
      update: async ({ where, data }: any) => { Object.assign(b.liens.find((l) => l.id === where.id), data); },
      delete: async ({ where }: any) => { b.liens = b.liens.filter((l) => l.id !== where.id); },
    },
    auditLog: {
      create: async ({ data }: any) => { b.journal.unshift({ createdAt: new Date(), ...data }); },
      findFirst: async ({ where }: any) => b.journal.find((e) => e.tenantId === where.tenantId && e.entity === where.entity && e.entityId === where.entityId) ?? null,
      findMany: async ({ where }: any) => b.journal.filter((e) => e.tenantId === where.tenantId && e.entity === where.entity),
    },
    consentRecord: { create: async ({ data }: any) => { b.consentements.push(data); } },
  };
  prisma.$transaction = (f: any) => f(prisma);
  return { prisma };
});

let ip = 0;
const appel = async (methode: string, chemin: string, corps: unknown, userId?: string, params: any = {}) => {
  const route = chemin === "invitations" ? await import("@/app/api/v1/invitations/route")
    : params.userId ? await import("@/app/api/v1/parametres/membres/[userId]/route") : await import("@/app/api/v1/parametres/membres/route");
  const jeton = userId && (await signJwt({ userId, email: "x", role: "GERANT", tenantId: "t1" }));
  const req = new NextRequest(`http://localhost/api/v1/${chemin}`, {
    method: methode,
    headers: { "x-forwarded-for": `10.0.0.${++ip}`, "x-tenant-id": "t1", ...(jeton ? { authorization: `Bearer ${jeton}` } : {}) },
    ...(corps ? { body: JSON.stringify(corps) } : {}),
  });
  const r = await (route as any)[methode](req, { params });
  return { status: r.status, corps: await r.json() };
};
const inviter = async (email: string, role = "COMPTABLE") => (await appel("POST", "membres", { email, role }, "gerant")).corps.jeton as string;
const nouveau = { accepter: true, nom: "Ama", motDePasse: "mot-de-passe-long", conditions: true };

beforeEach(() => {
  b.users = [
    { id: "gerant", email: "g@ex.tg", name: "G", isSuperAdmin: false },
    { id: "comptable", email: "c@ex.tg", name: "C", isSuperAdmin: false },
    { id: "autre", email: "autre@ex.tg", name: "A", isSuperAdmin: false },
  ];
  b.liens = [
    { id: "l-g", userId: "gerant", tenantId: "t1", role: "GERANT", createdAt: new Date() },
    { id: "l-c", userId: "comptable", tenantId: "t1", role: "COMPTABLE", createdAt: new Date() },
  ];
  b.journal = [];
  b.consentements = [];
});

describe("membres d'un dossier", () => {
  it("réserve la gestion au gérant du dossier", async () => {
    for (const u of [undefined, "comptable", "autre"]) {
      const attendu = u ? 403 : 401;
      expect((await appel("GET", "membres", null, u)).status).toBe(attendu);
      expect((await appel("POST", "membres", { email: "n@ex.tg", role: "GERANT" }, u)).status).toBe(attendu);
      expect((await appel("PATCH", "membres/comptable", { role: "GERANT" }, u, { userId: "comptable" })).status).toBe(attendu);
      expect((await appel("DELETE", "membres/gerant", null, u, { userId: "gerant" })).status).toBe(attendu);
    }
    expect(b.journal).toEqual([]);
  });

  it("n'attribue jamais le rôle administrateur", async () => {
    expect((await appel("POST", "membres", { email: "n@ex.tg", role: "ADMIN_SYS" }, "gerant")).status).toBe(422);
    expect((await appel("PATCH", "membres/comptable", { role: "ADMIN_SYS" }, "gerant", { userId: "comptable" })).status).toBe(422);
  });

  it("garde toujours un gérant", async () => {
    expect((await appel("DELETE", "membres/gerant", null, "gerant", { userId: "gerant" })).status).toBe(409);
    expect((await appel("PATCH", "membres/gerant", { role: "LECTURE" }, "gerant", { userId: "gerant" })).status).toBe(409);
    expect((await appel("PATCH", "membres/comptable", { role: "GERANT" }, "gerant", { userId: "comptable" })).status).toBe(200);
    expect((await appel("DELETE", "membres/gerant", null, "gerant", { userId: "gerant" })).status).toBe(200);
    expect(laisseSansGerant([{ userId: "a", role: "GERANT" }], "a", "GERANT")).toBe(false);
  });

  it("n'atteint pas le membre d'un autre dossier", async () => {
    b.liens.push({ id: "l-a", userId: "autre", tenantId: "t2", role: "GERANT" });
    expect((await appel("DELETE", "membres/autre", null, "gerant", { userId: "autre" })).status).toBe(404);
    expect(b.liens.some((l) => l.id === "l-a")).toBe(true);
  });
});

describe("invitations", () => {
  it("crée le compte, le rattache, et le lien ne sert qu'une fois", async () => {
    const jeton = await inviter("Ama@Ex.tg", "LECTURE");
    expect((await appel("GET", "membres", null, "gerant")).corps.invitations).toMatchObject([{ email: "ama@ex.tg", role: "LECTURE" }]);
    expect((await appel("POST", "invitations", { jeton })).corps).toEqual({ dossier: "IVA", email: "ama@ex.tg", role: "LECTURE", compteExistant: false });
    expect((await appel("POST", "invitations", { jeton, ...nouveau, motDePasse: "court" })).status).toBe(422);
    expect((await appel("POST", "invitations", { jeton, ...nouveau, conditions: false })).status).toBe(422);
    const r = await appel("POST", "invitations", { jeton, ...nouveau });
    expect(r.status).toBe(201);
    expect(await verifyJwt(r.corps.token)).toMatchObject({ email: "ama@ex.tg", role: "LECTURE", tenantId: "t1" });
    expect(b.users.at(-1).passwordHash).not.toContain("mot-de-passe-long");
    expect(b.consentements).toHaveLength(2);
    expect((await appel("POST", "invitations", { jeton, ...nouveau })).status).toBe(410);
    expect((await appel("GET", "membres", null, "gerant")).corps).toMatchObject({ invitations: [], membres: { length: 3 } });
  });

  it("n'ouvre pas un compte existant avec le lien seul", async () => {
    const jeton = await inviter("autre@ex.tg");
    expect((await appel("POST", "invitations", { jeton, ...nouveau })).status).toBe(401);
    expect((await appel("POST", "invitations", { jeton, accepter: true }, "comptable")).status).toBe(401);
    const r = await appel("POST", "invitations", { jeton, accepter: true }, "autre");
    expect(r).toEqual({ status: 200, corps: { ok: true, tenantId: "t1" } });
  });

  it("invalide le lien annulé, remplacé, ou celui d'un membre retiré", async () => {
    const annule = await inviter("autre@ex.tg");
    await appel("POST", "membres", { annuler: "autre@ex.tg" }, "gerant");
    expect((await appel("POST", "invitations", { jeton: annule })).status).toBe(410);
    const ancien = await inviter("autre@ex.tg");
    const recent = await inviter("autre@ex.tg");
    expect((await appel("POST", "invitations", { jeton: ancien })).status).toBe(410);
    expect((await appel("POST", "invitations", { jeton: recent, accepter: true }, "autre")).status).toBe(200);
    await appel("DELETE", "membres/autre", null, "gerant", { userId: "autre" });
    expect((await appel("POST", "invitations", { jeton: recent, accepter: true }, "autre")).status).toBe(410);
  });

  it("sépare les jetons de session et d'invitation, et refuse un membre déjà présent", async () => {
    const jeton = await inviter("n@ex.tg");
    expect(await verifyJwt(jeton)).toBeNull();
    expect(await verifierInvitation(await signJwt({ userId: "gerant", email: "g@ex.tg", role: "GERANT", tenantId: "t1" }))).toBeNull();
    expect((await appel("POST", "membres", { email: "C@ex.tg", role: "GERANT" }, "gerant")).status).toBe(409);
  });
});
