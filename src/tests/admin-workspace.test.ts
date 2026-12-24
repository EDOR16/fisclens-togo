import { describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { DOSSIER_INTERNE } from "@/lib/admin/commercial";
import { analyserAbonnements, type DossierAnalyse, type PaiementAnalyse } from "@/lib/admin/workspace-abonnements";

const MAINTENANT = new Date("2026-12-24T12:00:00Z");
const d = (s: string) => new Date(`${s}T10:00:00Z`);
const p = (tenantId: string, valide: string | null, x: Partial<PaiementAnalyse> = {}): PaiementAnalyse => ({
  tenantId, plan: "PRO", mois: 1, montant: 75_000, statut: "VALIDE",
  traiteLe: valide ? d(valide) : null, createdAt: valide ? new Date(d(valide).getTime() - 6 * 3_600_000) : d("2026-12-20"), ...x,
});
const dossiers: DossierAnalyse[] = [
  { id: "secret-fidele", plan: "PRO", pays: "TG", abonnementFin: d("2026-12-30") },
  { id: "secret-perdu", plan: "STARTER", pays: "BJ", abonnementFin: d("2026-10-01") },
  { id: "secret-gratuit", plan: "STARTER", pays: "TG", abonnementFin: null },
  { id: DOSSIER_INTERNE, plan: "PRO", pays: "TG", abonnementFin: d("2030-01-01") },
];
const paiements = [
  // Volontairement dans le désordre : le renouvellement est listé avant l'arrivée.
  p("secret-fidele", "2026-11-28"),
  p("secret-fidele", "2026-08-10", { mois: 3, montant: 225_000 }),
  p("secret-perdu", "2025-10-05", { plan: "STARTER", montant: 45_000 }),
  p("secret-perdu", "2026-09-01", { plan: "STARTER", montant: 45_000, statut: "REFUSE" }),
  p("secret-gratuit", null, { plan: "STARTER", montant: 45_000, statut: "EN_ATTENTE" }),
  p(DOSSIER_INTERNE, "2026-12-01", { montant: 900_000 }),
];

describe("workspace des abonnements", () => {
  const r = analyserAbonnements({ paiements, dossiers }, 12, MAINTENANT);

  it("mesure les paiements validés de la période et la compare à la précédente", () => {
    expect(r).toMatchObject({ encaisse: 300_000, encaissePrecedent: 45_000, paiements: 2, montantMoyen: 150_000, moisVendus: 4, delaiValidationHeures: 6 });
    expect(r.variationPourcent).toBeCloseTo(566.67, 1);
    expect(r.tendance).toHaveLength(12);
    expect(r.tendance.reduce((t, m) => t + m.ca, 0)).toBe(300_000);
    expect(r.statuts).toEqual({ valides: { nombre: 2, montant: 300_000 }, refuses: { nombre: 1, montant: 45_000 }, enAttente: { nombre: 1, montant: 45_000 } });
  });

  it("répartit par forfait, pays et durée", () => {
    expect(r.parForfait).toEqual([{ category: "Pro", ca: 300_000 }]);
    expect(r.parPays).toEqual([{ category: "Togo", ca: 300_000 }]);
    expect(r.parDuree.map((x) => [x.duree, x.nombre, x.montant])).toEqual([["1 mois", 1, 75_000], ["3 mois", 1, 225_000], ["6 mois", 0, 0], ["12 mois", 0, 0]]);
  });

  it("distingue arrivée et renouvellement", () => {
    expect(r.fidelite).toMatchObject({ clientsPayants: 2, abonnesAJour: 1, abonnementsExpires: 1, ontRenouvele: 1 });
    expect(r.fidelite.parMois.filter((m) => m.nouveaux || m.renouvellements)).toEqual([
      { mois: "Aoû 2026", nouveaux: 1, renouvellements: 0 },
      { mois: "Nov 2026", nouveaux: 0, renouvellements: 1 },
    ]);
  });

  it("classe les fins d'abonnement par délai, sans le dossier interne", () => {
    expect(r.revenuMensuelActif).toBe(75_000);
    expect(r.aRenouveler.map((x) => [x.nombre, x.revenuMensuel])).toEqual([[1, 75_000], [0, 0], [0, 0], [0, 0]]);
  });

  it("reste lisible sans aucun paiement", () => {
    expect(analyserAbonnements({ paiements: [], dossiers }, 6, MAINTENANT)).toMatchObject({ encaisse: 0, montantMoyen: 0, variationPourcent: null, delaiValidationHeures: null, parForfait: [] });
  });
});

const m = vi.hoisted(() => ({ admin: true }));
vi.mock("@/lib/server/jwt", () => ({ verifyJwt: async () => ({ userId: "u1" }) }));
vi.mock("@/lib/server/prisma", () => ({
  prisma: {
    user: { findUnique: async () => ({ id: "u1", email: "a@b.tg", name: "A", isSuperAdmin: m.admin }) },
    paiementAbonnement: { findMany: async () => paiements },
    tenant: { findMany: async () => dossiers.map((x) => ({ ...x, userTenants: [] })) },
  },
}));

describe("GET /api/v1/admin/workspace", () => {
  const appeler = async (jeton = true) => {
    const { GET } = await import("@/app/api/v1/admin/workspace/route");
    return GET(new NextRequest("http://localhost/api/v1/admin/workspace", { headers: jeton ? { authorization: "Bearer x" } : {} }), { params: {} } as any);
  };
  it("est réservé au super administrateur et ne nomme aucun client", async () => {
    expect((await appeler(false)).status).toBe(401);
    m.admin = false;
    expect((await appeler()).status).toBe(403);
    m.admin = true;
    const r = await appeler();
    expect(r.status).toBe(200);
    expect(await r.text()).not.toMatch(/secret|tenantId/);
  });
});
