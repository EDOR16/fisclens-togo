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

import { partsDepuisRegles, resultatParSection, natureCompte, montantSigne, NON_AFFECTE } from "@/lib/analytique";

describe("Règles de ventilation automatique", () => {
  const regles = [
    { accountPrefix: "6", axeId: "A", sectionId: "s1", pourcentage: 10_000 },
    { accountPrefix: "605", axeId: "A", sectionId: "s1", pourcentage: 6_000 },
    { accountPrefix: "605", axeId: "A", sectionId: "s2", pourcentage: 4_000 },
    { accountPrefix: "60", axeId: "B", sectionId: "t1", pourcentage: 10_000 },
  ];

  it("retient le préfixe le plus long, axe par axe", () => {
    expect(partsDepuisRegles("605200", regles)).toEqual([
      { sectionId: "s1", pourcentage: 60 },
      { sectionId: "s2", pourcentage: 40 },
      { sectionId: "t1", pourcentage: 100 },
    ]);
    expect(partsDepuisRegles("622000", regles)).toEqual([{ sectionId: "s1", pourcentage: 100 }]);
  });

  it("ignore les comptes non ventilables et les jeux incomplets", () => {
    expect(partsDepuisRegles("401000", regles)).toEqual([]);
    expect(partsDepuisRegles("701000", [{ accountPrefix: "70", axeId: "A", sectionId: "s1", pourcentage: 5_000 }])).toEqual([]);
  });
});

describe("Compte de résultat par section", () => {
  it("nature et sens des comptes SYSCOHADA", () => {
    expect(natureCompte("601000")).toBe("CHARGE");
    expect(natureCompte("701000")).toBe("PRODUIT");
    expect(natureCompte("821000")).toBe("PRODUIT");
    expect(natureCompte("811000")).toBe("CHARGE");
    expect(montantSigne("601000", 100, 0, 100)).toBe(100);
    expect(montantSigne("601000", 0, 100, 100)).toBe(-100); // avoir fournisseur
    expect(montantSigne("701000", 0, 100, 100)).toBe(100);
    expect(montantSigne("701000", 100, 0, 100)).toBe(-100); // avoir client
  });

  it("répartit par section, garde le non-affecté et retombe sur le résultat général", () => {
    const lignes = [
      { accountCode: "701100", debit: 0, credit: 1_000_000, ventilations: [
        { axeId: "A", sectionId: "s1", montant: 600_000 }, { axeId: "A", sectionId: "s2", montant: 400_000 },
      ] },
      { accountCode: "601100", debit: 300_000, credit: 0, ventilations: [{ axeId: "A", sectionId: "s1", montant: 300_000 }] },
      { accountCode: "622000", debit: 200_000, credit: 0, ventilations: [] }, // non ventilée
      { accountCode: "601100", debit: 0, credit: 50_000, ventilations: [{ axeId: "A", sectionId: "s1", montant: 50_000 }] }, // avoir
      { accountCode: "641000", debit: 80_000, credit: 0, ventilations: [{ axeId: "B", sectionId: "t1", montant: 80_000 }] }, // autre axe
      { accountCode: "411000", debit: 1_000_000, credit: 0, ventilations: [] }, // ignorée
    ];
    const r = resultatParSection(lignes, "A", ["s1", "s2"]);
    expect(r.parSection.s1).toEqual({ charges: 250_000, produits: 600_000, resultat: 350_000 });
    expect(r.parSection.s2).toEqual({ charges: 0, produits: 400_000, resultat: 400_000 });
    expect(r.parSection[NON_AFFECTE]).toEqual({ charges: 280_000, produits: 0, resultat: -280_000 });
    // Résultat général : 1 000 000 − 300 000 + 50 000 − 200 000 − 80 000 = 470 000
    expect(r.total.resultat).toBe(470_000);
    expect(r.colonnes).toEqual(["s1", "s2", NON_AFFECTE]);
    expect(r.rubriques.map((x) => x.compte)).toEqual(["70", "60", "62", "64"]);
    expect(r.rubriques.find((x) => x.compte === "60")!.parSection.s1).toBe(250_000);
    expect(r.tauxAffectation).toBeCloseTo(1_350_000 / 1_630_000, 5);
  });
});

import { ventilationsDepuisRegles } from "@/lib/server/analytique";

describe("Application des règles en lot", () => {
  const sections = new Map<string, SectionRef>([
    ["s1", { id: "s1", axeId: "A", archived: false }],
    ["s2", { id: "s2", axeId: "A", archived: false }],
    ["t1", { id: "t1", axeId: "B", archived: false }],
    ["old", { id: "old", axeId: "A", archived: true }],
  ]);
  const regles = [
    { accountPrefix: "605", axeId: "A", sectionId: "s1", pourcentage: 6_000 },
    { accountPrefix: "605", axeId: "A", sectionId: "s2", pourcentage: 4_000 },
    { accountPrefix: "6", axeId: "B", sectionId: "t1", pourcentage: 10_000 },
    { accountPrefix: "62", axeId: "A", sectionId: "old", pourcentage: 10_000 },
  ];

  it("ventile seulement les axes encore libres et ignore les règles cassées", () => {
    const { data, lignesTouchees } = ventilationsDepuisRegles(
      "t",
      [
        { id: "l1", accountCode: "605100", debit: 100_001, credit: 0 },
        { id: "l2", accountCode: "605100", debit: 50_000, credit: 0, axesDejaVentiles: ["A"] },
        { id: "l3", accountCode: "622000", debit: 10_000, credit: 0, axesDejaVentiles: ["B"] }, // section archivée
        { id: "l4", accountCode: "411000", debit: 10_000, credit: 0 },
      ],
      regles,
      sections
    );
    expect(lignesTouchees).toBe(2);
    const parLigne = (id: string) => data.filter((d) => d.ligneId === id).map((d) => [d.sectionId, Number(d.montant)]);
    expect(parLigne("l1")).toEqual([["s1", 60_000], ["s2", 40_001], ["t1", 100_001]]);
    expect(parLigne("l2")).toEqual([["t1", 50_000]]);
    expect(parLigne("l3")).toEqual([]);
    expect(parLigne("l4")).toEqual([]);
  });
});
