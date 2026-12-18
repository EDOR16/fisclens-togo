import { describe, expect, it } from "vitest";
import { comparer, paysComparables, THEMES, NORMES_COMMUNAUTAIRES } from "@/lib/bibliotheque/comparateur";
import { TEXTES } from "@/lib/bibliotheque/sources";
import { abonnementActif, accesBibliothequeComplet } from "@/lib/bibliotheque/acces";
import type { ParametreDate } from "@/lib/pays/parametres";

const DATE = "2026-12-18";

describe("comparateur entre États", () => {
  it("compare les 17 États de l'OHADA sur chaque thème", () => {
    expect(paysComparables()).toHaveLength(17);
    for (const t of THEMES) {
      const c = comparer(t.code, DATE);
      expect(c.lignes).toHaveLength(17);
      expect(c.zones.map((z) => z.zone)).toEqual(["UEMOA", "CEMAC"]);
    }
  });

  it("seuls la TVA normale et l'IS sont gratuits", () => {
    expect(THEMES.filter((t) => t.gratuit).map((t) => t.code)).toEqual(["TVA_NORMAL", "IS"]);
  });

  it("repère la valeur courante, les écarts et les égalités", () => {
    const tva = comparer("TVA_NORMAL", DATE);
    const uemoa = tva.zones.find((z) => z.zone === "UEMOA")!;
    expect(uemoa.courantes).toEqual([0.18]);
    expect(tva.lignes.find((l) => l.pays.code === "TG")!.divergence).toBe("CONFORME");
    expect(tva.lignes.find((l) => l.pays.code === "NE")!.divergence).toBe("AU_DESSUS");
    const cemac = tva.zones.find((z) => z.zone === "CEMAC")!;
    expect(cemac.courantes).toEqual([0.175, 0.18]);
    expect(tva.lignes.find((l) => l.pays.code === "GQ")!.divergence).toBe("EN_DESSOUS");
  });

  it("signale les centimes additionnels", () => {
    const tva = comparer("TVA_NORMAL", DATE);
    expect(tva.lignes.find((l) => l.pays.code === "CM")!.note).toBe("plus centimes additionnels de 10 % du principal, soit 19,25 % au total");
    expect(tva.lignes.find((l) => l.pays.code === "TG")!.note).toBeNull();
  });

  it("filtre les pays sans changer les statistiques de zone", () => {
    const tous = comparer("IS", DATE);
    const deux = comparer("IS", DATE, ["TG", "CM"]);
    expect(deux.lignes.map((l) => l.pays.code)).toEqual(["TG", "CM"]);
    expect(deux.zones).toEqual(tous.zones);
  });

  it("marque hors norme une valeur sortie de la fourchette communautaire", () => {
    expect(NORMES_COMMUNAUTAIRES.find((n) => n.theme === "TVA_NORMAL")).toBeTruthy();
    const source: ParametreDate[] = [
      { pays: "TG", cle: "TVA_TAUX_NORMAL", valeur: 0.22, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "test", validePar: null },
      { pays: "BJ", cle: "TVA_TAUX_NORMAL", valeur: 0.18, unite: "TAUX", debut: "2026-01-01", fin: null, reference: "test", validePar: null },
    ];
    const c = comparer("TVA_NORMAL", DATE, ["TG", "BJ"], source);
    expect(c.lignes.find((l) => l.pays.code === "TG")!.divergence).toBe("HORS_NORME");
  });
});

describe("catalogue des textes", () => {
  it("chaque pays enregistré a au moins un texte, et une adresse est toujours en https", () => {
    for (const p of paysComparables()) expect(TEXTES.some((t) => t.portee === p.code)).toBe(true);
    for (const t of TEXTES) if (t.url) expect(t.url.startsWith("https://")).toBe(true);
    for (const t of TEXTES) if (t.statut === "A_COLLECTER") expect(t.url).toBeNull();
  });
});

describe("accès abonnés", () => {
  const maintenant = new Date("2026-12-18T12:00:00Z");
  it("un abonnement payé jusqu'à une date future donne l'accès complet", () => {
    expect(abonnementActif("2027-01-31", maintenant)).toBe(true);
    expect(abonnementActif("2026-11-30", maintenant)).toBe(false);
    expect(abonnementActif(null, maintenant)).toBe(false);
    expect(accesBibliothequeComplet([{ abonnementFin: null }, { abonnementFin: "2027-01-31" }], false, maintenant)).toBe(true);
    expect(accesBibliothequeComplet([{ abonnementFin: null }], false, maintenant)).toBe(false);
    expect(accesBibliothequeComplet([], true, maintenant)).toBe(true);
  });
});
