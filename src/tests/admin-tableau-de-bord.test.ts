import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { DOSSIER_INTERNE, type PaiementBrut } from "@/lib/admin/commercial";
import { calculerGains, lireVente, type VenteBrute } from "@/lib/admin/gains";

const MAINTENANT = new Date("2026-12-24T12:00:00Z");
const d = (s: string) => new Date(`${s}T10:00:00Z`);
const paiement = (x: Partial<PaiementBrut> = {}): PaiementBrut => ({
  tenantId: "client-secret", plan: "PRO", montant: 75_000, statut: "VALIDE", traiteLe: d("2026-12-10"), createdAt: d("2026-12-09"), ...x,
});
const vente = (x: Partial<VenteBrute> = {}): VenteBrute => ({ id: "v1", type: "SERVICE", libelle: "Formation", montant: 50_000, moyen: "ESPECES", dateVente: d("2026-12-05"), ...x });

const paiements = [
  paiement(),
  paiement({ plan: "STARTER", montant: 45_000, traiteLe: d("2026-11-02") }),
  paiement({ statut: "EN_ATTENTE", traiteLe: null, montant: 45_000 }),
  paiement({ statut: "REFUSE", montant: 999_000 }),
  paiement({ tenantId: DOSSIER_INTERNE, montant: 500_000 }),
];
const ventes = [vente(), vente({ id: "v2", type: "ABONNEMENT", libelle: "Cabinet", montant: 200_000, dateVente: d("2026-12-20") }), vente({ id: "v3", montant: 10_000, dateVente: d("2024-01-01") })];

describe("gains de FiscLens", () => {
  const g = calculerGains({ paiements, ventes }, 12, MAINTENANT);

  it("additionne abonnements validés et ventes saisies", () => {
    expect(g.mois).toEqual({ total: 325_000, abonnements: 275_000, services: 50_000 });
    expect(g.moisPrecedent).toBe(45_000);
    expect(g.total).toEqual({ total: 380_000, abonnements: 320_000, services: 60_000 });
    expect(g.enAttente).toEqual({ nombre: 1, montant: 45_000 });
  });

  it("donne la courbe et l'origine sur la période seulement", () => {
    expect(g.tendance).toHaveLength(12);
    expect(g.tendance[11]).toEqual({ mois: "Déc 2026", abonnements: 275_000, services: 50_000 });
    expect(g.origine).toEqual([
      { category: "Forfait Active", ca: 45_000 },
      { category: "Forfait Pro", ca: 75_000 },
      { category: "Autres abonnements", ca: 200_000 },
      { category: "Services", ca: 50_000 },
    ]);
    expect(g.dernieresVentes.map((v) => v.id)).toEqual(["v2", "v1", "v3"]);
  });

  it("contrôle la vente saisie", () => {
    const bon = { type: "SERVICE", libelle: " Formation ", montant: 50_000, moyen: "VIREMENT", date: "2026-12-24" };
    expect(lireVente(bon, MAINTENANT)).toMatchObject({ libelle: "Formation", montant: 50_000 });
    for (const x of [{ montant: 0 }, { montant: 10.5 }, { montant: "50000" }, { libelle: " " }, { type: "toString" }, { moyen: "X" }, { date: "2026-12-25" }, { date: "2026-02-30" }])
      expect(typeof lireVente({ ...bon, ...x }, MAINTENANT)).toBe("string");
    expect(typeof lireVente(null, MAINTENANT)).toBe("string");
  });
});

const m = vi.hoisted(() => ({ admin: true, lister: vi.fn(), creer: vi.fn(async () => ({ id: "n" })), retirer: vi.fn(async () => ({ count: 0 })) }));
vi.mock("@/lib/server/jwt", () => ({ verifyJwt: async () => ({ userId: "u1" }) }));
vi.mock("@/lib/server/prisma", () => ({
  prisma: {
    user: { findUnique: async () => ({ id: "u1", email: "a@b.tg", name: "A", isSuperAdmin: m.admin }) },
    paiementAbonnement: { findMany: async () => paiements },
    tenant: { findMany: async () => [] },
    venteFisclens: { findMany: m.lister, create: m.creer, deleteMany: m.retirer },
  },
}));

describe("routes du tableau de bord de l'administrateur", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    m.admin = true;
  });
  const req = (chemin: string, corps?: unknown) =>
    new NextRequest(`http://localhost/api/v1/admin/${chemin}`, {
      headers: { authorization: "Bearer x" },
      ...(corps ? { method: "POST", body: JSON.stringify(corps) } : {}),
    });
  const ctx = { params: {} } as any;

  it("ne laisse sortir aucune donnée d'un client", async () => {
    const { GET } = await import("@/app/api/v1/admin/dashboard-stats/route");
    m.lister.mockResolvedValueOnce(ventes);
    const r = await GET(req("dashboard-stats"), ctx);
    expect(r.status).toBe(200);
    expect(await r.text()).not.toMatch(/client-secret|tenantId|email/);
  });

  it("garde les abonnements quand la table des ventes n'existe pas, mais signale toute autre panne", async () => {
    const { GET } = await import("@/app/api/v1/admin/dashboard-stats/route");
    m.lister.mockRejectedValueOnce(Object.assign(new Error("absente"), { code: "P2021" }));
    const g = await (await GET(req("dashboard-stats"), ctx)).json();
    expect(g).toMatchObject({ ventesDisponibles: false, total: { abonnements: 120_000, services: 0 } });
    m.lister.mockRejectedValueOnce(new Error("panne"));
    await expect(GET(req("dashboard-stats"), ctx)).rejects.toThrow("panne");
  });

  it("réserve la saisie et la suppression au super administrateur", async () => {
    const { POST } = await import("@/app/api/v1/admin/ventes/route");
    const { DELETE } = await import("@/app/api/v1/admin/ventes/[id]/route");
    const corps = { type: "SERVICE", libelle: "Formation", montant: 50_000, moyen: "ESPECES", date: "2026-01-02" };
    m.admin = false;
    expect((await POST(req("ventes", corps), ctx)).status).toBe(403);
    expect((await DELETE(req("ventes/x"), { params: { id: "x" } } as any)).status).toBe(403);
    expect(m.creer).not.toHaveBeenCalled();
    expect(m.retirer).not.toHaveBeenCalled();
    m.admin = true;
    expect((await POST(req("ventes", corps), ctx)).status).toBe(201);
    expect((await POST(req("ventes", { ...corps, montant: -1 }), ctx)).status).toBe(400);
    expect((await DELETE(req("ventes/x"), { params: { id: "x" } } as any)).status).toBe(404);
  });
});
