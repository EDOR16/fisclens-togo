import { describe, expect, it } from "vitest";
import { REGIMES_DOUANIERS, rechercherTec, regimeDe, NOMBRE_LIGNES_TEC_UEMOA } from "@/lib/bibliotheque/douane";

describe("régimes douaniers communautaires", () => {
  it("UEMOA : cinq bandes du TEC 2022 et trois prélèvements lus dans le tarif", () => {
    const u = regimeDe("UEMOA")!;
    expect(u.tarif.bandes.map((b) => b.taux)).toEqual([0, 0.05, 0.1, 0.2, 0.35]);
    const total = u.tarif.bandes.reduce((s, b) => s + (b.lignes ?? 0), 0);
    expect(total).toBe(NOMBRE_LIGNES_TEC_UEMOA);
    expect(NOMBRE_LIGNES_TEC_UEMOA).toBeGreaterThan(6300);
    expect(u.prelevements.map((p) => [p.sigle, p.taux])).toEqual([["RS", 0.01], ["PCS", 0.008], ["PC", 0.005]]);
    expect(u.etats).toHaveLength(8);
  });

  it("CEMAC : code révisé de 2019 lu, tarif CEEAC sans taux inventé", () => {
    const c = regimeDe("CEMAC")!;
    expect(c.code.reference).toContain("05/19-UEAC-010 A-CM-33");
    expect(c.code.nombreArticles).toBe(492);
    expect(c.code.structure).toHaveLength(13);
    expect(c.tarif.bandes).toEqual([]);
    expect(c.prelevements).toEqual([]);
    expect(c.etats).toHaveLength(6);
  });

  it("couvre les 14 États des deux unions, sans doublon", () => {
    const etats = REGIMES_DOUANIERS.flatMap((r) => r.etats);
    expect(new Set(etats).size).toBe(14);
  });
});

describe("recherche dans le TEC de l'UEMOA", () => {
  it("par début de code, avec ou sans points", () => {
    const a = rechercherTec("0201");
    const b = rechercherTec("02.01");
    expect(a.total).toBe(3);
    expect(b.total).toBe(3);
    expect(a.lignes[0]).toMatchObject({ code: "0201.10.00.00", droit: 0.2 });
  });

  it("par mots, sans tenir compte des accents ni de la casse", () => {
    const r = rechercherTec("bovine congelees");
    expect(r.total).toBeGreaterThan(0);
    expect(r.lignes.some((l) => l.code === "0202.10.00.00" && l.droit === 0.35)).toBe(true);
  });

  it("limite le nombre de lignes renvoyées mais donne le total", () => {
    const r = rechercherTec("87", 5);
    expect(r.lignes).toHaveLength(5);
    expect(r.total).toBeGreaterThan(5);
    expect(rechercherTec("a").total).toBe(0);
  });
});
