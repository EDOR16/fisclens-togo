/**
 * Moteur du Congo (en préparation). Les montants attendus sont calculés à la main à
 * partir de la loi de finances 2026, du CGI, de PwC (TUS) et du CLEISS 2023
 * (cotisations) : ils vérifient le code, pas la validité des taux, qui reste à
 * confirmer par un professionnel congolais.
 */
import { describe, it, expect } from "vitest";
import { MOTEURS, MOTEURS_EN_PREPARATION, moteurFiscal, tauxSalariaux } from "@/lib/fiscal/moteur";
import { ParametreIndisponible, controlerParametres, parametre } from "@/lib/pays/parametres";

const cg = MOTEURS_EN_PREPARATION.CG;
const date = "2026-06-30";
const is = (o: Partial<Parameters<typeof cg.impotSocietes>[0]>) =>
  cg.impotSocietes({ totalProduits: 0, totalCharges: 0, chiffreAffairesHt: 0, dateEffet: date, ...o }).synthese;
const its = (o: object) => cg.paie({ salaireBrut: 400_000, dateEffet: date, ...o }).synthese.totalImpotsSalarie;
const parts = (o: object) => (cg.paie({ salaireBrut: 400_000, dateEffet: date, ...o }).detail as { parts: number }).parts;

describe("Congo : statut", () => {
  it("n'est pas servi : aucun calcul tant que les taux ne sont pas validés", () => {
    expect(MOTEURS).not.toHaveProperty("CG");
    expect(() => moteurFiscal("CG")).toThrow();
    expect(() => parametre("CG", "IS_TAUX", date)).toThrow(ParametreIndisponible);
  });

  it("paramètres cohérents, à partir du 01/01/2026 seulement", () => {
    expect(controlerParametres()).toEqual([]);
    expect(() => cg.tva({ ventesTaxablesHt: 1, tvaDeductibleImmobilisations: 0, tvaDeductibleBiensServices: 0, dateEffet: "2025-12-31" })).toThrow(ParametreIndisponible);
  });

  it("taux salariaux : pension 4 %, soins de santé 2,27 %", () => {
    expect(tauxSalariaux(cg, date)).toEqual({ principal: 0.04, total: 0.0627 });
  });
});

describe("TVA du Congo", () => {
  it("18 % majorés de 5 % de centimes additionnels : 18,9 %", () => {
    const { synthese } = cg.tva({ ventesTaxablesHt: 10_000_000, tvaDeductibleImmobilisations: 100_000, tvaDeductibleBiensServices: 200_000, dateEffet: date });
    expect(synthese.tauxNormal).toBe(18.9);
    expect(synthese.tvaCollectee).toBe(1_890_000);
    expect(synthese.tvaNetteDue).toBe(1_590_000);
  });

  it("refuse le taux réduit, dont la valeur n'a pas été trouvée", () => {
    expect(() => cg.tva({ ventesTaxablesHt: 0, ventesTauxReduitHt: 1_000, tvaDeductibleImmobilisations: 0, tvaDeductibleBiensServices: 0, dateEffet: date })).toThrow(ParametreIndisponible);
  });
});

describe("IS et minimum de perception", () => {
  it("cas A : 28 % du bénéfice arrondi, minimum en quatre acomptes", () => {
    const s = is({ totalProduits: 200_000_000, totalCharges: 180_000_700 });
    expect(s.isTheorique).toBe(5_599_720);
    expect(s.minimum.montant).toBe(2_000_000);
    expect(s.impotExigible).toBe(5_599_720);
    expect(s.acomptes).toEqual([500_000, 500_000, 500_000, 500_000]);
  });

  it("cas B : perte, minimum de 1 % des produits", () => {
    const s = is({ totalProduits: 50_000_000, totalCharges: 60_000_000 });
    expect(s.impotRetenu).toBe("MINIMUM");
    expect(s.impotExigible).toBe(500_000);
    expect(s.acomptes).toEqual([125_000, 125_000, 125_000, 125_000]);
  });

  it("enseignement privé : 25 %", () => {
    expect(is({ totalProduits: 200_000_000, totalCharges: 180_000_700, activite: "ENSEIGNEMENT_PRIVE" }).isTheorique).toBe(4_999_750);
  });
});

describe("Paie du Congo", () => {
  it("cas A : 400 000, célibataire", () => {
    const { synthese, detail } = cg.paie({ salaireBrut: 400_000, dateEffet: date });
    expect(synthese.totalRetenueSalariale).toBe(25_080); // 16 000 + 9 080
    expect((detail as { revenuAnnuel: number }).revenuAnnuel).toBe(3_686_000);
    expect(synthese.totalImpotsSalarie).toBe(35_575); // (1 200 + 88 500 + 300 000 + 37 200) / 12
    expect(synthese.netAPayer).toBe(339_345);
    expect(synthese.totalChargePatronale).toBe(99_320);
    expect(synthese.totalImpotsEmployeur).toBe(30_000);
    expect(synthese.coutTotalEmployeur).toBe(529_320);
  });

  it("cas B : 2 000 000, marié, 2 enfants (3 parts), plafonds", () => {
    const { synthese } = cg.paie({ salaireBrut: 2_000_000, marie: true, nombreChargesFamille: 2, dateEffet: date });
    expect(synthese.totalRetenueSalariale).toBe(61_620); // 48 000 + 13 620
    expect(synthese.totalImpotsSalarie).toBe(265_900); // 1 063 600 par part × 3 / 12
    expect(synthese.netAPayer).toBe(1_672_480);
    expect(synthese.totalChargePatronale).toBe(196_980);
    expect(synthese.totalImpotsEmployeur).toBe(150_000);
    expect(synthese.coutTotalEmployeur).toBe(2_346_980);
  });

  it("cas C : sous le SMIG, impôt minimum de 1 200 par an", () => {
    const { synthese } = cg.paie({ salaireBrut: 50_000, dateEffet: date });
    expect(synthese.totalImpotsSalarie).toBe(100);
    expect(synthese.netAPayer).toBe(46_765);
    expect(synthese.coutTotalEmployeur).toBe(66_165);
  });

  it("première tranche : forfait de 1 200 par part", () => {
    expect(its({ salaireBrut: 60_000 })).toBe(100);
    expect(its({ salaireBrut: 60_000, marie: true, nombreChargesFamille: 3 })).toBe(350);
  });

  it("nombre de parts de l'art. 116 B", () => {
    expect(parts({})).toBe(1);
    expect(parts({ nombreChargesFamille: 1 })).toBe(2);
    expect(parts({ nombreChargesFamille: 4 })).toBe(3.5);
    expect(parts({ marie: true })).toBe(2);
    expect(parts({ marie: true, nombreChargesFamille: 1 })).toBe(2.5);
    expect(parts({ marie: true, nombreChargesFamille: 12 })).toBe(6.5);
    expect(parts({ nombreParts: 1.5 })).toBe(1.5);
  });
});
