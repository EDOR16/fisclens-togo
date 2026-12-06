import { describe, it, expect } from "vitest";
import { prorataExercice, controleBudgetaire, budgetDepuisBase } from "@/lib/analytique-budget";
import { resultatParSection } from "@/lib/analytique";

describe("Prorata de l'exercice", () => {
  it("0 avant, 1 après, linéaire pendant", () => {
    expect(prorataExercice(2026, "2025-12-31")).toBe(0);
    expect(prorataExercice(2026, "2027-01-15")).toBe(1);
    expect(prorataExercice(2026, "2026-12-31")).toBe(1);
    expect(prorataExercice(2026, "2026-01-01")).toBeCloseTo(1 / 365, 6);
    expect(prorataExercice(2026, "2026-07-02")).toBeCloseTo(183 / 365, 6);
  });
});

describe("Contrôle budgétaire", () => {
  const realise = resultatParSection(
    [
      { accountCode: "701000", debit: 0, credit: 3_000_000, ventilations: [{ axeId: "A", sectionId: "s1", montant: 3_000_000 }] },
      { accountCode: "601000", debit: 1_300_000, credit: 0, ventilations: [{ axeId: "A", sectionId: "s1", montant: 1_300_000 }] },
      { accountCode: "622000", debit: 700_000, credit: 0, ventilations: [{ axeId: "A", sectionId: "s1", montant: 700_000 }] },
      { accountCode: "641000", debit: 100_000, credit: 0, ventilations: [{ axeId: "A", sectionId: "s1", montant: 100_000 }] },
      { accountCode: "601000", debit: 200_000, credit: 0, ventilations: [{ axeId: "A", sectionId: "s2", montant: 200_000 }] },
    ],
    "A",
    ["s1", "s2"]
  );
  const budgets = [
    { sectionId: "s1", rubrique: "70", montant: 8_000_000 }, // à date 4 000 000 → réalisé 3 000 000 : retard
    { sectionId: "s1", rubrique: "60", montant: 2_400_000 }, // à date 1 200 000 → 1 300 000 : +8 %, OK
    { sectionId: "s1", rubrique: "62", montant: 600_000 }, // dépassé
    { sectionId: "s1", rubrique: "66", montant: 1_000_000 }, // budget sans réalisé
    { sectionId: "s2", rubrique: "60", montant: 300_000 }, // à date 150 000 → 200 000 : +33 %, attention
  ];
  const { sections, alertes } = controleBudgetaire({ sectionIds: ["s1", "s2"], budgets, realise, prorata: 0.5 });

  it("calcule budget à date, écarts et statuts par rubrique", () => {
    const s1 = sections.find((s) => s.sectionId === "s1")!;
    const l = (r: string) => s1.lignes.find((x) => x.rubrique === r)!;
    expect(l("70")).toMatchObject({ budget: 8_000_000, budgetADate: 4_000_000, realise: 3_000_000, ecart: -1_000_000, statut: "ATTENTION" });
    expect(l("60")).toMatchObject({ budgetADate: 1_200_000, realise: 1_300_000, statut: "OK" });
    expect(l("62")).toMatchObject({ statut: "DEPASSE", consommation: 700_000 / 600_000 });
    expect(l("66")).toMatchObject({ realise: 0, statut: "OK" });
    expect(l("64")).toMatchObject({ budget: 0, realise: 100_000, statut: "HORS_BUDGET", consommation: null });
    expect(s1.lignes.map((x) => x.rubrique)).toEqual(["70", "60", "62", "64", "66"]);
    expect(s1.resultat).toEqual({ budget: 8_000_000 - 4_000_000, budgetADate: 4_000_000 - 2_000_000, realise: 3_000_000 - 2_100_000 });
    expect(s1.statut).toBe("DEPASSE");
  });

  it("produit les alertes, les plus graves d'abord", () => {
    expect(alertes.map((a) => [a.sectionId, a.rubrique, a.statut])).toEqual([
      ["s1", "62", "DEPASSE"],
      ["s2", "60", "ATTENTION"],
      ["s1", "70", "ATTENTION"],
    ]);
    expect(alertes[0].message).toMatch(/^Budget annuel dépassé de 100.000 FCFA \(117 % consommé\)$/);
  });

  it("propose un budget depuis le réalisé majoré, arrondi au millier", () => {
    expect(budgetDepuisBase([{ sectionId: "s1", rubrique: "60", montant: 1_234_567 }, { sectionId: "s1", rubrique: "41", montant: 5 }], 10)).toEqual([
      { sectionId: "s1", rubrique: "60", montant: 1_358_000 },
    ]);
  });
});
