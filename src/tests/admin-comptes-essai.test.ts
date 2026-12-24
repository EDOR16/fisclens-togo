import { describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { dossiersHorsClients, estCompteEssai } from "@/lib/admin/comptes-essai";

const membre = (email: string, isSuperAdmin = false) => ({ user: { email, isSuperAdmin } });
const dossiers = [
  { id: "tenant-fisclens-admin", userTenants: [] },
  { id: "tenant-demo-stcs", userTenants: [] },
  { id: "essai", userTenants: [membre("Admin@AutoPlus.tg"), membre("moi@exemple.tg", true)] },
  { id: "proprietaire", userTenants: [membre("moi@exemple.tg", true)] },
  { id: "mixte", userTenants: [membre("admin@autoplus.tg"), membre("client@exemple.tg")] },
  { id: "client", userTenants: [membre("client@exemple.tg")] },
  { id: "sans-membre", userTenants: [] },
];
const paiement = (tenantId: string, montant: number) => ({ tenantId, plan: "PRO", mois: 1, montant, statut: "VALIDE", traiteLe: new Date(), createdAt: new Date() });

vi.mock("@/lib/server/jwt", () => ({ verifyJwt: async () => ({ userId: "u1" }) }));
vi.mock("@/lib/server/prisma", () => ({
  prisma: {
    user: {
      findUnique: async () => ({ id: "u1", email: "moi@exemple.tg", name: "M", isSuperAdmin: true }),
      findMany: async () =>
        [["admin@autoplus.tg", false], ["client@exemple.tg", false], ["moi@exemple.tg", true]].map(([email, isSuperAdmin]) => ({
          id: email, name: email, email, isSuperAdmin, authProvider: "LOCAL", require2fa: false, createdAt: new Date(), userTenants: [],
        })),
    },
    tenant: { findMany: async () => dossiers.map((d) => ({ ...d, name: d.id, plan: "PRO", pays: "BJ", abonnementFin: null, createdAt: new Date(), updatedAt: new Date(), _count: { userTenants: 1, ecritures: 0 } })) },
    paiementAbonnement: { findMany: async () => [paiement("essai", 900_000), paiement("client", 75_000)] },
    venteFisclens: { findMany: async () => [] },
  },
}));

const lire = async (nom: string, GET: any, qs = "") => {
  const r = await GET(new NextRequest(`http://localhost/api/v1/admin/${nom}${qs}`, { headers: { authorization: "Bearer x" } }), { params: {} });
  expect(r.status).toBe(200);
  return r.json();
};

describe("comptes d'essai", () => {
  it("reconnaît les comptes d'essai, pas les autres", () => {
    expect(["GERANT@stcs.tg", "edorhonore02@gmail.com", "cabinet.test.1789@fisc-togo.tg"].every(estCompteEssai)).toBe(true);
    expect(["client@exemple.tg", "x@fisc-togo.tg.exemple.com"].some(estCompteEssai)).toBe(false);
  });

  it("garde les dossiers ayant un vrai client ou aucun membre", () => {
    expect(dossiersHorsClients(dossiers)).toEqual(["tenant-fisclens-admin", "tenant-demo-stcs", "essai", "proprietaire"]);
  });

  it("ne compte aucun paiement d'essai dans les gains, le workspace et les abonnés", async () => {
    const g = await lire("dashboard-stats", (await import("@/app/api/v1/admin/dashboard-stats/route")).GET);
    expect(g.total.total).toBe(75_000);
    const w = await lire("workspace", (await import("@/app/api/v1/admin/workspace/route")).GET);
    expect(w.encaisse).toBe(75_000);
    const c = await lire("commercial", (await import("@/app/api/v1/admin/commercial/route")).GET);
    expect(c.indicateurs).toMatchObject({ encaisseTotal: 75_000, dossiers: 3, utilisateurs: 1 });
  });

  it("masque les essais des listes, sauf demande, et n'invente ni ville ni forme juridique", async () => {
    const { GET: U } = await import("@/app/api/v1/admin/users/route");
    expect(await lire("users", U)).toMatchObject({ total: 2, essais: 1 });
    expect(await lire("users", U, "?essai=1")).toMatchObject({ total: 3, essais: 1 });
    const { GET: T } = await import("@/app/api/v1/admin/tenants/route");
    const t = await lire("tenants", T);
    expect(t.tenants.map((x: any) => x.id)).toEqual(["mixte", "client", "sans-membre"]);
    expect(t.essais).toBe(4);
    expect(t.tenants[0]).toMatchObject({ city: "—", formeJuridique: "—", centreFiscal: "—", pays: "Bénin" });
  });
});
