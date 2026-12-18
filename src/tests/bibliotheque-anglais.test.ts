import { describe, expect, it } from "vitest";
import { THEMES } from "@/lib/bibliotheque/comparateur";
import { DESCRIPTIONS_THEMES_EN, LIBELLES_THEMES_EN } from "@/lib/bibliotheque/synthese";
import { REGIMES_DOUANIERS, regimeEnAnglais } from "@/lib/bibliotheque/douane";

describe("bibliothèque en anglais", () => {
  it("chaque thème du comparateur a un libellé et une description en anglais", () => {
    for (const t of THEMES) {
      expect(LIBELLES_THEMES_EN[t.code], t.code).toBeTruthy();
      expect(DESCRIPTIONS_THEMES_EN[t.code], t.code).toMatch(/\.$/);
    }
  });

  it("la traduction douanière garde les chiffres et les références légales", () => {
    for (const r of REGIMES_DOUANIERS) {
      const en = regimeEnAnglais(r);
      expect(en.code.reference).toBe(r.code.reference);
      expect(en.code.structure).toHaveLength(r.code.structure.length);
      expect(en.tarif.bandes.map((b) => [b.taux, b.lignes])).toEqual(r.tarif.bandes.map((b) => [b.taux, b.lignes]));
      expect(en.prelevements.map((p) => [p.sigle, p.taux])).toEqual(r.prelevements.map((p) => [p.sigle, p.taux]));
      expect(JSON.stringify([en.code.titre, en.code.effet, en.tarif.titre, en.tarif.note])).not.toMatch(/ de la | du | des /);
    }
    const uemoa = regimeEnAnglais(REGIMES_DOUANIERS[0]);
    expect(uemoa.tarif.bandes[0].libelle).toBe("Category 0");
    expect(uemoa.prelevements.map((p) => p.libelle)).toEqual(["Statistical fee", "Community solidarity levy (WAEMU)", "ECOWAS community levy"]);
  });
});
