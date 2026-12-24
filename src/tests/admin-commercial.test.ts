import { describe, expect, it, vi } from "vitest";
import { DOSSIER_INTERNE, donneesCommerciales, periodeValide, type DossierBrut, type PaiementBrut } from "@/lib/admin/commercial";

const MAINTENANT = new Date("2026-12-24T12:00:00Z");
const d = (s: string) => new Date(`${s}T10:00:00Z`);
const dossier = (id: string, x: Partial<DossierBrut> = {}): DossierBrut => ({
  id, name: id.toUpperCase(), plan: "STARTER", pays: "TG", abonnementFin: null, createdAt: d("2026-12-01"), ...x,
});
const paiement = (tenantId: string, x: Partial<PaiementBrut> = {}): PaiementBrut => ({
  tenantId, plan: "PRO", montant: 75_000, statut: "VALIDE", traiteLe: d("2026-12-10"), createdAt: d("2026-12-09"), ...x,
});

const brut = {
  dossiers: [
    dossier("actif", { plan: "PRO", abonnementFin: d("2027-01-10") }),
    dossier("expire", { abonnementFin: d("2026-11-30"), createdAt: d("2026-10-05") }),
    dossier("defaut"),
    dossier("cabinet", { plan: "PREMIUM" }),
    dossier(DOSSIER_INTERNE, { plan: "PRO", abonnementFin: d("2030-01-01") }),
  ],
  utilisateurs: [
    { id: "u1", name: "A", email: "a@exemple.tg", isSuperAdmin: false, createdAt: d("2026-12-01"), userTenants: [{ role: "GERANT", tenantId: "actif" }, { role: "COMPTABLE", tenantId: "expire" }] },
    { id: "u2", name: "B", email: "b@exemple.tg", isSuperAdmin: true, createdAt: d("2026-12-01"), userTenants: [{ role: "ADMIN_SYS", tenantId: DOSSIER_INTERNE }] },
  ],
  paiements: [
    paiement("actif"),
    // Déclaré en octobre, validé en novembre : compté en novembre.
    paiement("expire", { plan: "STARTER", montant: 45_000, traiteLe: d("2026-11-02"), createdAt: d("2026-10-30") }),
    paiement("defaut", { statut: "EN_ATTENTE", traiteLe: null, montant: 45_000 }),
    paiement("defaut", { statut: "REFUSE", montant: 999_000 }),
    paiement(DOSSIER_INTERNE, { montant: 500_000 }),
  ],
};

describe("données commerciales de FiscLens", () => {
  const r = donneesCommerciales(brut, 12, MAINTENANT);

  it("ne compte que les paiements validés des clients", () => {
    expect(r.indicateurs).toMatchObject({
      encaisseMois: 75_000, encaisseMoisPrecedent: 45_000, encaisseTotal: 120_000,
      paiementsEnAttente: 1, montantEnAttente: 45_000, utilisateurs: 1, dossiers: 4,
    });
    expect(r.parForfait).toEqual([{ category: "Active", ca: 45_000 }, { category: "Pro", ca: 75_000 }]);
  });

  it("donne une série continue qui finit au mois en cours", () => {
    expect(r.tendance).toHaveLength(12);
    expect(r.tendance[0].mois).toBe("Jan 2026");
    expect(r.tendance.slice(-3)).toEqual([{ mois: "Oct 2026", ca: 0 }, { mois: "Nov 2026", ca: 45_000 }, { mois: "Déc 2026", ca: 75_000 }]);
  });

  it("distingue le forfait payé du forfait attribué par défaut", () => {
    expect(r.statuts).toEqual({ ACTIF: 1, EXPIRE: 1, SUR_DEVIS: 1, SANS_PAIEMENT: 1 });
    // Seul l'abonnement en cours entre dans le revenu mensuel.
    expect(r.indicateurs.revenuMensuelActif).toBe(75_000);
    expect(r.echeances.map((e) => [e.id, e.joursRestants])).toEqual([["actif", 17]]);
  });

  it("rattache à chaque utilisateur tous ses dossiers clients", () => {
    expect(r.utilisateurs[0].dossiers.map((x) => [x.id, x.role, x.forfait, x.totalPaye])).toEqual([
      ["actif", "GERANT", "Pro", 75_000],
      ["expire", "COMPTABLE", "Active", 45_000],
    ]);
    expect(r.utilisateurs[1].dossiers).toEqual([]);
    expect(r.dossiersSansUtilisateur.map((x) => x.id)).toEqual(["defaut", "cabinet"]);
  });

  it("ramène une période inconnue à 12 mois", () => {
    expect([periodeValide("24"), periodeValide("9999"), periodeValide(null)]).toEqual([24, 12, 12]);
  });
});

const { trouverUtilisateur, listerPaiements } = vi.hoisted(() => ({ trouverUtilisateur: vi.fn(), listerPaiements: vi.fn(async () => []) }));
vi.mock("@/lib/server/jwt", () => ({ verifyJwt: async () => ({ userId: "u1" }) }));
vi.mock("@/lib/server/prisma", () => ({
  prisma: {
    user: { findUnique: trouverUtilisateur, findMany: async () => [] },
    tenant: { findMany: async () => [] },
    paiementAbonnement: { findMany: listerPaiements },
  },
}));

describe("accès à /api/v1/admin/commercial", () => {
  const appeler = async (jeton: boolean) => {
    const { NextRequest } = await import("next/server");
    const { GET } = await import("@/app/api/v1/admin/commercial/route");
    const req = new NextRequest("http://localhost/api/v1/admin/commercial", { headers: jeton ? { authorization: "Bearer x" } : {} });
    return GET(req, { params: {} });
  };

  it("refuse sans connexion et refuse un compte client", async () => {
    expect((await appeler(false)).status).toBe(401);
    trouverUtilisateur.mockResolvedValueOnce({ id: "u1", email: "a@exemple.tg", name: "A", isSuperAdmin: false });
    expect((await appeler(true)).status).toBe(403);
    expect(listerPaiements).not.toHaveBeenCalled();
  });

  it("répond au super administrateur", async () => {
    trouverUtilisateur.mockResolvedValueOnce({ id: "u1", email: "a@exemple.tg", name: "A", isSuperAdmin: true });
    expect((await appeler(true)).status).toBe(200);
  });
});
