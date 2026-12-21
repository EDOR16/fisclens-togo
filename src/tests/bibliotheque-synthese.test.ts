import { describe, expect, it } from "vitest";
import { ABONNEMENT_BIBLIOTHEQUE } from "@/lib/bibliotheque/acces";
import { PARAMETRES_HORS_ZONE } from "@/lib/bibliotheque/regles-hors-zone";
import { controlerParametres } from "@/lib/pays/parametres";
import { comparer } from "@/lib/bibliotheque/comparateur";
import { NOMS_ANGLAIS, synthesePays } from "@/lib/bibliotheque/synthese";
import { PAYS_OHADA } from "@/lib/pays/registre";

const DATE = "2026-12-18";

describe("États OHADA hors union", () => {
  it("règles cohérentes, sourcées et non validées ; rien pour les Comores", () => {
    expect(controlerParametres(PARAMETRES_HORS_ZONE)).toEqual([]);
    for (const p of PARAMETRES_HORS_ZONE) {
      expect(p.reference.length).toBeGreaterThan(5);
      expect(p.validePar).toBeNull();
    }
    expect(PARAMETRES_HORS_ZONE.some((p) => p.pays === "KM")).toBe(false);
  });

  it("entrent dans le comparateur sans valeur de zone", () => {
    const tva = comparer("TVA_NORMAL", DATE, ["GN", "CD", "KM"]);
    expect(tva.lignes.map((l) => [l.pays.code, l.valeur, l.divergence])).toEqual([
      ["KM", null, "ABSENT"],
      ["GN", 0.18, "HORS_UNION"],
      ["CD", 0.16, "HORS_UNION"],
    ]);
    expect(comparer("IS", DATE, ["CD"]).lignes[0].valeur).toBe(0.3);
  });
});

describe("synthèse des fiches pays", () => {
  it("existe en français et en anglais pour les 17 États", () => {
    for (const p of PAYS_OHADA) {
      expect(NOMS_ANGLAIS[p.code], p.code).toBeTruthy();
      for (const l of ["fr", "en"] as const) {
        const s = synthesePays(p.code, l, DATE)!;
        expect(s.paragraphes.length, `${p.code} ${l}`).toBeGreaterThanOrEqual(2);
        expect(s.paragraphes.join(" ")).not.toMatch(/undefined|null|NaN/);
      }
    }
  });

  it("reprend les chiffres enregistrés, centimes additionnels compris", () => {
    const cm = synthesePays("CM", "en", DATE)!;
    const tva = cm.chiffres.find((c) => c.theme === "TVA_NORMAL")!;
    expect(tva.valeur).toBe("17.5%");
    expect(tva.complement).toBe("plus 10% additional surcharge (centimes additionnels), 19.25% in total");
    expect(cm.paragraphes[1]).toContain("Standard VAT rate: 17.5%, plus 10% additional surcharge");
    const ci = synthesePays("CI", "fr", DATE)!;
    expect(ci.chiffres.find((c) => c.theme === "IS")!.position).toBe("en dessous de la valeur la plus courante de l'UEMOA (30 %)");
  });

  it("cite les chiffres principaux et signale les autres thèmes enregistrés", () => {
    const s = synthesePays("SN", "en", DATE)!;
    expect(s.chiffres.map((c) => c.theme)).toEqual(["TVA_NORMAL", "IS"]);
    expect(s.autresThemes).toContain("social contributions");
    expect(s.paragraphes.join(" ").includes("subscribers")).toBe(ABONNEMENT_BIBLIOTHEQUE);
  });

  it("dit clairement quand aucune règle n'est enregistrée", () => {
    const km = synthesePays("KM", "en", DATE)!;
    expect(km.nombreRegles).toBe(0);
    expect(km.paragraphes.at(-1)).toMatch(/No rules are recorded/);
    expect(km.paragraphes[0]).toMatch(/^The Comoros is/);
  });
});
