import { describe, it, expect } from "vitest";
import { indexerComptes, trouverLibelle, doitRemplir } from "@/lib/plan-comptable";

const index = indexerComptes([
  { code: "60", libelle: "Achats et variations de stocks" },
  { code: "601", libelle: "Achats de marchandises" },
  { code: "6011", libelle: "Achats de marchandises dans la Région" },
  { code: "601100", libelle: "Achats de marchandises — fournisseurs locaux" },
  { code: "521", libelle: "Banques locales" },
  { code: "4011", libelle: "Fournisseurs" },
  { code: "999", libelle: "Compte archivé", archived: true },
]);

describe("trouverLibelle", () => {
  it("code exact", () => {
    expect(trouverLibelle("601100", index)).toEqual({ code: "601100", libelle: "Achats de marchandises — fournisseurs locaux", exact: true });
    expect(trouverLibelle(" 521 ", index)?.libelle).toBe("Banques locales");
  });

  it("code complété par des zéros", () => {
    expect(trouverLibelle("521000", index)).toEqual({ code: "521", libelle: "Banques locales", exact: true });
    expect(trouverLibelle("401100", index)).toEqual({ code: "4011", libelle: "Fournisseurs", exact: true });
  });

  it("compte parent le plus proche", () => {
    expect(trouverLibelle("601150", index)).toEqual({ code: "6011", libelle: "Achats de marchandises dans la Région", exact: false });
    expect(trouverLibelle("6029", index)).toEqual({ code: "60", libelle: "Achats et variations de stocks", exact: false });
  });

  it("rien pour un code inconnu, trop court, non numérique ou archivé", () => {
    expect(trouverLibelle("8", index)).toBeNull();
    expect(trouverLibelle("abc", index)).toBeNull();
    expect(trouverLibelle("", index)).toBeNull();
    expect(trouverLibelle("7011", index)).toBeNull();
    expect(trouverLibelle("999", index)).toBeNull();
    expect(trouverLibelle("601", new Map())).toBeNull();
  });
});

describe("doitRemplir", () => {
  it("remplit un libellé vide ou encore automatique, jamais un libellé saisi", () => {
    expect(doitRemplir("", undefined)).toBe(true);
    expect(doitRemplir("   ", "Banques locales")).toBe(true);
    expect(doitRemplir("Banques locales", "Banques locales")).toBe(true);
    expect(doitRemplir("Facture EDF janvier", "Banques locales")).toBe(false);
    expect(doitRemplir("Facture EDF janvier", undefined)).toBe(false);
  });
});
