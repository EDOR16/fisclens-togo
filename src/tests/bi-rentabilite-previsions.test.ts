import { describe, it, expect, vi } from "vitest";

vi.mock("@/lib/server/prisma", () => ({ prisma: {} }));

import { margeLigne, seuilRentabilite } from "@/lib/bi/rentabilite";
import { prevoirCA, projeterTresorerie, calculerScenario } from "@/lib/bi/forecasting";
import { retourSoldePositif } from "@/lib/bi/retour-solde";

const today = new Date("2026-12-08T00:00:00Z");
const iso = (n: number) => new Date(today.getTime() - n * 86400000).toISOString().slice(0, 10);

describe("Rentabilité", () => {
  it("produit sans coût d'achat : marge null, pas 100 %", () => {
    expect(margeLigne({ ca: 500_000, costAchat: 0 })).toEqual({ margin: null, marginPercent: null, coutRenseigne: false });
    expect(margeLigne({ ca: 500_000, costAchat: 400_000 }).marginPercent).toBe(20);
  });

  it("seuil calculé avec les charges fixes comptabilisées, pas 10 % du CA", () => {
    const r = seuilRentabilite({ caDouzeMois: 20_000_000, coutDouzeMois: 12_000_000, chargesFixes: 6_000_000 });
    expect(r.tauxMargeContributive).toBe(40);
    expect(r.seuilRentabilite).toBe(15_000_000);
    expect(r.atteint).toBe(true);
  });

  it("sans charges fixes en comptabilité : seuil non calculé", () => {
    const r = seuilRentabilite({ caDouzeMois: 20_000_000, coutDouzeMois: 12_000_000, chargesFixes: null });
    expect(r.seuilRentabilite).toBeNull();
    expect(r.raison).toBe("CHARGES_FIXES_INCONNUES");
  });

  it("coût inconnu, ventes nulles, marge négative", () => {
    expect(seuilRentabilite({ caDouzeMois: 1, coutDouzeMois: null, chargesFixes: 1 }).raison).toBe("COUT_INCONNU");
    expect(seuilRentabilite({ caDouzeMois: 0, coutDouzeMois: 0, chargesFixes: 1 }).raison).toBe("SANS_VENTES");
    const neg = seuilRentabilite({ caDouzeMois: 100, coutDouzeMois: 120, chargesFixes: 10 });
    expect(neg.raison).toBe("MARGE_NEGATIVE");
    expect(neg.atteint).toBe(false);
  });
});

describe("Prévisions", () => {
  it("historique insuffisant : aucune projection, pas de MAPE par défaut", () => {
    const f = prevoirCA(new Map([[iso(3), 100_000]]), today, 30);
    expect(f.insuffisant).toBe(true);
    expect(f.projections).toHaveLength(0);
    expect(f.mape).toBeNull();
  });

  it("ventes régulières : projection = moyenne, MAPE mesurée nulle", () => {
    const m = new Map<string, number>();
    for (let i = 1; i <= 90; i++) m.set(iso(i), 100_000);
    const f = prevoirCA(m, today, 30);
    expect(f.projections).toHaveLength(30);
    expect(f.projections[0].value).toBe(100_000);
    expect(f.mape).toBe(0);
  });

  it("trésorerie : part du solde réel et intègre les décaissements", () => {
    const t = projeterTresorerie(1_000_000, Array(90).fill(-10_000), today, 90);
    expect(t.fluxNetJournalier).toBe(-10_000);
    expect(t.projections[89].projectedBalance).toBe(100_000);
  });

  it("trésorerie sans solde comptable : soldeInitial null, variation depuis 0", () => {
    const t = projeterTresorerie(null, Array(90).fill(5_000), today, 10);
    expect(t.soldeInitial).toBeNull();
    expect(t.projections[9].projectedBalance).toBe(50_000);
  });

  it("scénario : une hausse de prix va entièrement en marge, marge null sans coût", () => {
    const s = calculerScenario({ ca: 1_000_000, cout: 600_000 }, { priceChange: 10 });
    expect(s.projectedCA).toBe(1_100_000);
    expect(s.projectedMargin).toBe(500_000);
    expect(calculerScenario({ ca: 1_000_000, cout: null }, { volumeChange: 10 }).projectedMargin).toBeNull();
  });
});

describe("Retour à un solde positif", () => {
  it("donne la date calculée ou la raison de son absence, jamais une date inventée", () => {
    expect(retourSoldePositif(-100, "2027-01-15")).toEqual({ date: "2027-01-15", raison: null });
    expect(retourSoldePositif(null, undefined).raison).toMatch(/Aucun solde bancaire/);
    expect(retourSoldePositif(500, undefined).raison).toMatch(/déjà positif/);
    expect(retourSoldePositif(-500, undefined).raison).toMatch(/reste négatif sur les 90 jours/);
  });
});
