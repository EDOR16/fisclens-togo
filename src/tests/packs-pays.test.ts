import { describe, it, expect } from "vitest";
import {
  PAYS_OHADA,
  ZONES,
  calculsFiscauxAutorises,
  comptabiliteActive,
  normaliserPays,
  paysParCode,
  paysSelectionnables,
  CODES_PAYS_SELECTIONNABLES,
} from "@/lib/pays/registre";
import { PARAMETRES, ParametreIndisponible, controlerParametres, parametre, parametreNombre, type ParametreDate } from "@/lib/pays/parametres";
import { MOTEURS_EN_PREPARATION } from "@/lib/fiscal/moteur";
import { TAUX_SOCIAUX_TOGO, calculateTogoIS, calculateTogoTva } from "@/lib/fiscal/togo-rules";

describe("registre des pays OHADA", () => {
  it("contient les 17 États, chacun une fois", () => {
    expect(PAYS_OHADA).toHaveLength(17);
    expect(new Set(PAYS_OHADA.map((p) => p.code)).size).toBe(17);
  });

  it("8 pays UEMOA en XOF, 6 pays CEMAC en XAF, 3 hors zone avec leur monnaie", () => {
    const zone = (z: string) => PAYS_OHADA.filter((p) => p.zone === z);
    expect(zone("UEMOA")).toHaveLength(8);
    expect(zone("CEMAC")).toHaveLength(6);
    expect(zone("HORS_ZONE").map((p) => p.monnaie).sort()).toEqual(["CDF", "GNF", "KMF"]);
    for (const p of PAYS_OHADA) if (p.zone !== "HORS_ZONE") expect(p.monnaie).toBe(ZONES[p.zone].monnaie);
  });

  it("seul le Togo a des calculs fiscaux ; un code inconnu ramène au Togo", () => {
    expect(PAYS_OHADA.filter((p) => p.niveau === "CALCULS").map((p) => p.code)).toEqual(["TG"]);
    expect(calculsFiscauxAutorises("tg")).toBe(true);
    expect(calculsFiscauxAutorises("SN")).toBe(false);
    expect(comptabiliteActive("SN")).toBe(true);
    expect(comptabiliteActive("CD")).toBe(false);
    expect(normaliserPays(undefined).code).toBe("TG");
    expect(normaliserPays("XX").code).toBe("TG");
    expect(paysParCode("ci")?.nom).toBe("Côte d'Ivoire");
  });
});

describe("choix du pays d'un dossier", () => {
  it("propose les 14 pays en franc CFA, pas encore Comores, Guinée ni RDC", () => {
    const codes = paysSelectionnables().map((p) => p.code);
    expect(codes).toHaveLength(14);
    expect(codes).toContain("TG");
    for (const c of ["KM", "GN", "CD"]) expect(codes).not.toContain(c);
    for (const p of paysSelectionnables()) expect(["XOF", "XAF"]).toContain(p.monnaie);
    expect([...CODES_PAYS_SELECTIONNABLES].sort()).toEqual([...codes].sort());
  });

  it("trie les pays par nom", () => {
    const noms = paysSelectionnables().map((p) => p.nom);
    expect(noms).toEqual([...noms].sort((a, b) => a.localeCompare(b, "fr")));
  });
});

describe("paramètres datés", () => {
  it("le jeu actuel est cohérent", () => {
    expect(controlerParametres()).toEqual([]);
  });

  it("hors CALCULS, seuls les packs en préparation ont des paramètres, tous non validés et jamais servis", () => {
    for (const p of PARAMETRES) {
      if (calculsFiscauxAutorises(p.pays)) continue;
      expect(Object.keys(MOTEURS_EN_PREPARATION), p.pays).toContain(p.pays);
      expect(p.validePar, `${p.pays}/${p.cle}`).toBeNull();
    }
    expect(() => parametre("SN", "TVA_TAUX_NORMAL", "2026-06-01")).toThrow(ParametreIndisponible);
    expect(() => parametre("BJ", "TVA_TAUX_NORMAL", "2026-06-01")).toThrow(ParametreIndisponible);
  });

  it("reprend exactement les valeurs déjà utilisées par le moteur Togo", () => {
    const v = (cle: Parameters<typeof parametre>[1]) => parametreNombre("TG", cle, "2026-06-01");
    expect(v("CNSS_SALARIALE")).toBe(TAUX_SOCIAUX_TOGO.CNSS_SALARIALE);
    expect(v("CNSS_PATRONALE")).toBe(TAUX_SOCIAUX_TOGO.CNSS_PATRONALE);
    expect(v("AMU_SALARIALE")).toBe(TAUX_SOCIAUX_TOGO.AMU_SALARIALE);
    expect(v("AMU_PATRONALE")).toBe(TAUX_SOCIAUX_TOGO.AMU_PATRONALE);
    const tva = calculateTogoTva({ ventesTaxablesHt: 1_000_000, achatsImmoTva: 0, achatsBiensServicesTva: 0 } as Parameters<typeof calculateTogoTva>[0]);
    expect(tva.tvaCollectee).toBe(Math.round(1_000_000 * v("TVA_TAUX_NORMAL")));
    const is = calculateTogoIS({ totalProduits: 10_000_000, totalCharges: 0, chiffreAffairesHt: 0 } as Parameters<typeof calculateTogoIS>[0]);
    expect(is.isTheorique).toBe(Math.floor((10_000_000 * v("IS_TAUX")) / 1000) * 1000);
  });

  it("choisit la valeur en vigueur à la date et détecte les chevauchements", () => {
    const jeu: ParametreDate[] = [
      { pays: "TG", cle: "IS_TAUX", valeur: 0.29, unite: "TAUX", debut: "2020-01-01", fin: "2023-12-31", reference: "test", validePar: null },
      { pays: "TG", cle: "IS_TAUX", valeur: 0.27, unite: "TAUX", debut: "2024-01-01", fin: null, reference: "test", validePar: null },
    ];
    expect(parametre("TG", "IS_TAUX", "2023-12-31", jeu).valeur).toBe(0.29);
    expect(parametre("TG", "IS_TAUX", "2024-01-01", jeu).valeur).toBe(0.27);
    expect(() => parametre("TG", "IS_TAUX", "2019-06-01", jeu)).toThrow(ParametreIndisponible);
    expect(controlerParametres([...jeu, { ...jeu[1], debut: "2023-06-01" }]).length).toBeGreaterThan(0);
    expect(controlerParametres([{ ...jeu[1], valeur: 18 }])).toEqual(["TG/IS_TAUX/2024-01-01 : taux hors de 0–1"]);
  });
});
