import { describe, it, expect } from "vitest";
import {
  isVentilable, montantLigne, repartir, validerVentilationLigne, VentilationError, type SectionRef,
} from "@/lib/analytique";
import { jsonSafe } from "@/lib/server/json";

describe("Comptes ventilables", () => {
  it("accepte les classes 6, 7 et 8 et refuse les autres", () => {
    expect(isVentilable("622200")).toBe(true);
    expect(isVentilable("701000")).toBe(true);
    expect(isVentilable("811000")).toBe(true);
    expect(isVentilable("411000")).toBe(false);
    expect(isVentilable("445200")).toBe(false);
    expect(isVentilable("521000")).toBe(false);
  });

  it("montant d'une ligne = débit ou crédit", () => {
    expect(montantLigne(150_000, 0)).toBe(150_000);
    expect(montantLigne(0, 90_000)).toBe(90_000);
  });
});

describe("Répartition", () => {
  it("en pourcentage, le total tombe juste au franc (écart sur la dernière section)", () => {
    const r = repartir(100_000, [
      { sectionId: "a", pourcentage: 33.33 },
      { sectionId: "b", pourcentage: 33.33 },
      { sectionId: "c", pourcentage: 33.34 },
    ]);
    expect(r.map((x) => x.montant)).toEqual([33_330, 33_330, 33_340]);
    expect(r.reduce((s, x) => s + x.montant, 0)).toBe(100_000);
  });

  it("répartit un montant impair sans perte", () => {
    const r = repartir(1_001, [{ sectionId: "a", pourcentage: 50 }, { sectionId: "b", pourcentage: 50 }]);
    expect(r.map((x) => x.montant)).toEqual([500, 501]);
  });

  it("refuse des pourcentages qui ne font pas 100 %", () => {
    expect(() => repartir(1000, [{ sectionId: "a", pourcentage: 60 }, { sectionId: "b", pourcentage: 30 }])).toThrow(/100 %/);
  });

  it("en montant, exige le total exact", () => {
    expect(repartir(1000, [{ sectionId: "a", montant: 600 }, { sectionId: "b", montant: 400 }])).toHaveLength(2);
    expect(() => repartir(1000, [{ sectionId: "a", montant: 600 }, { sectionId: "b", montant: 300 }])).toThrow(VentilationError);
  });

  it("refuse les mélanges, doublons et parts nulles", () => {
    expect(() => repartir(1000, [{ sectionId: "a", pourcentage: 50 }, { sectionId: "b", montant: 500 }])).toThrow(/pourcentage ou toutes en montant/);
    expect(() => repartir(1000, [{ sectionId: "a", pourcentage: 50 }, { sectionId: "a", pourcentage: 50 }])).toThrow(/une fois/);
    expect(() => repartir(1000, [{ sectionId: "a", montant: 1000 }, { sectionId: "b", montant: 0 }])).toThrow();
  });
});

describe("Validation d'une ligne", () => {
  const sections = new Map<string, SectionRef>([
    ["lome", { id: "lome", axeId: "sites", archived: false }],
    ["kara", { id: "kara", axeId: "sites", archived: false }],
    ["negoce", { id: "negoce", axeId: "activites", archived: false }],
    ["vieille", { id: "vieille", axeId: "sites", archived: true }],
  ]);

  it("ventile sur deux axes indépendants, chacun égal au montant", () => {
    const v = validerVentilationLigne({
      accountCode: "622200",
      montant: 300_000,
      sections,
      parts: [
        { sectionId: "lome", pourcentage: 60 },
        { sectionId: "kara", pourcentage: 40 },
        { sectionId: "negoce", pourcentage: 100 },
      ],
    });
    expect(v.filter((x) => x.axeId === "sites").reduce((s, x) => s + x.montant, 0)).toBe(300_000);
    expect(v.find((x) => x.sectionId === "negoce")?.montant).toBe(300_000);
  });

  it("refuse un compte de tiers, une section inconnue ou archivée", () => {
    expect(() => validerVentilationLigne({ accountCode: "401000", montant: 1000, sections, parts: [{ sectionId: "lome", pourcentage: 100 }] })).toThrow(/pas ventilable/);
    expect(() => validerVentilationLigne({ accountCode: "601000", montant: 1000, sections, parts: [{ sectionId: "autre-dossier", pourcentage: 100 }] })).toThrow(/inconnue/);
    expect(() => validerVentilationLigne({ accountCode: "601000", montant: 1000, sections, parts: [{ sectionId: "vieille", pourcentage: 100 }] })).toThrow(/archivée/);
  });

  it("une ventilation vide est permise (ligne non affectée)", () => {
    expect(validerVentilationLigne({ accountCode: "601000", montant: 1000, sections, parts: [] })).toEqual([]);
  });
});


describe("Sérialisation des montants BigInt", () => {
  it("convertit les BigInt en nombres (JSON.stringify échouerait)", () => {
    const ecriture = { piece: "VT-1", lines: [{ debit: BigInt(150000), credit: BigInt(0) }] };
    expect(() => JSON.stringify(ecriture)).toThrow();
    expect(jsonSafe(ecriture)).toEqual({ piece: "VT-1", lines: [{ debit: 150000, credit: 0 }] });
  });
});
