import { describe, expect, it } from "vitest";
import { libelleNiveauPack, paysParCode, paysSelectionnables } from "@/lib/pays/registre";
import { drapeauDisponible } from "@/components/ui/selecteur-pays";

describe("sélecteur de pays", () => {
  it("chaque pays proposé a son drapeau", () => {
    for (const p of paysSelectionnables()) expect(drapeauDisponible(p.code), p.code).toBe(true);
  });

  it("décrit le niveau du pack sans promettre de calculs fiscaux absents", () => {
    expect(libelleNiveauPack(paysParCode("TG")!)).toBe("Comptabilité et fiscalité");
    expect(libelleNiveauPack(paysParCode("SN")!)).toBe("Comptabilité SYSCOHADA · règles fiscales en validation");
    expect(libelleNiveauPack(paysParCode("CD")!)).toBe("Consultation des textes");
  });
});
