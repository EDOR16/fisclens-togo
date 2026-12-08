import { describe, it, expect } from "vitest";
import { FORFAITS, prixAffiche, revenuMensuelCatalogue } from "@/lib/plans";

describe("Forfaits commerciaux", () => {
  it("les prix de l'administration sont ceux de la page Tarifs", () => {
    expect(FORFAITS.STARTER).toMatchObject({ nom: "Active", prixMensuel: 45_000 });
    expect(FORFAITS.PRO).toMatchObject({ nom: "Pro", prixMensuel: 75_000 });
    expect(FORFAITS.PREMIUM).toMatchObject({ nom: "Cabinet", prixMensuel: null });
    expect(prixAffiche("PREMIUM")).toBe("sur devis");
    expect(prixAffiche("PRO").replace(/\s/g, " ")).toBe("75 000 F");
  });

  it("revenu mensuel : les dossiers sur devis ne sont pas valorisés au hasard", () => {
    expect(revenuMensuelCatalogue(["STARTER", "PRO", "PRO", "PREMIUM"])).toEqual({
      montant: 195_000,
      dossiersSurDevis: 1,
    });
    expect(revenuMensuelCatalogue([])).toEqual({ montant: 0, dossiersSurDevis: 0 });
  });
});
