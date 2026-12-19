import { describe, expect, it } from "vitest";
import { DOUANES_NATIONALES, REGIMES_DOUANIERS, TARIFS, codeTarif, rechercherTec, regimeDe, NOMBRE_LIGNES_TEC_UEMOA } from "@/lib/bibliotheque/douane";
import { articlesDuCode } from "@/lib/bibliotheque/textes-articles";

describe("régimes douaniers communautaires", () => {
  it("UEMOA : cinq bandes du TEC 2022 et trois prélèvements lus dans le tarif", () => {
    const u = regimeDe("UEMOA")!;
    expect(u.tarif.bandes.map((b) => b.taux)).toEqual([0, 0.05, 0.1, 0.2, 0.35]);
    const total = u.tarif.bandes.reduce((s, b) => s + (b.lignes ?? 0), 0);
    expect(total).toBe(NOMBRE_LIGNES_TEC_UEMOA);
    expect(NOMBRE_LIGNES_TEC_UEMOA).toBe(6381);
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

describe("tarifs nationaux", () => {
  const ligne = (code: string, tarif: "UEMOA" | "CI" | "GN") => rechercherTec(code, 5, tarif).lignes.find((l) => l.code === code)!;

  it("complète les 27 lignes illisibles du tarif commun", () => {
    expect(ligne("2710.12.40.00", "UEMOA")).toMatchObject({ designation: "Super carburant", droit: 0.1 });
    expect(ligne("2711.13.00.00", "UEMOA").droit).toBe(0);
  });

  it("Côte d'Ivoire : TVA, taxes nationales et écart avec le tarif commun", () => {
    const r = rechercherTec("2203", 5, "CI").lignes[0];
    expect(r.tva).toBe(0.18);
    expect(r.autres!.map((a) => a.sigle)).toContain("TSB");
    expect(ligne("0703.10.00.00", "CI")).toMatchObject({ droit: 0.2, droitCommun: 0.35 });
    expect(ligne("0101.21.00.00", "CI").droitCommun).toBeUndefined();
  });

  it("Guinée : écart signalé, ligne non lue sans valeur inventée", () => {
    expect(ligne("0201.10.00.00", "GN")).toMatchObject({ droit: 0.35, droitCommun: 0.2 });
    const nonLue = ligne("2710.12.10.00", "GN");
    expect(nonLue.droit).toBeNull();
    expect(nonLue.tva).toBeUndefined();
  });

  it("un tarif inconnu retombe sur celui de l'UEMOA", () => {
    expect(codeTarif("XX")).toBe("UEMOA");
    expect(codeTarif("GN")).toBe("GN");
    expect(TARIFS).toHaveLength(3);
  });

  it("chaque code des douanes annoncé est en ligne, articles complets et dans l'ordre", async () => {
    const attendus: Record<string, number> = { "ci-douane": 478, "ml-douane": 462, "gn-douane": 466, "cd-douane": 403 };
    const annonces = DOUANES_NATIONALES.flatMap((d) => (d.codeEnLigne ? [d.codeEnLigne] : []));
    expect(annonces.sort()).toEqual(Object.keys(attendus).sort());
    for (const id of annonces) {
      const n = (await articlesDuCode(id)).map((a) => parseInt(a.numero, 10)).filter((x, i, t) => x !== t[i - 1]);
      expect(n, id).toEqual(Array.from({ length: attendus[id] }, (_, i) => i + 1));
    }
  });
});
