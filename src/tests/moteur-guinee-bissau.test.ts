/**
 * Moteur de la Guinée-Bissau (en préparation). Les montants attendus sont calculés à la
 * main à partir des codes publiés par la DGCI : ils vérifient le code, pas la validité
 * des taux, qui reste à confirmer par un professionnel bissau-guinéen.
 */
import { describe, it, expect } from "vitest";
import { MOTEURS, MOTEURS_EN_PREPARATION, moteurFiscal, tauxSalariaux } from "@/lib/fiscal/moteur";
import { ParametreIndisponible, controlerParametres, parametre } from "@/lib/pays/parametres";

const gw = MOTEURS_EN_PREPARATION.GW;
const date = "2026-06-30";
const is = (o: Partial<Parameters<typeof gw.impotSocietes>[0]>) =>
  gw.impotSocietes({ totalProduits: 0, totalCharges: 0, chiffreAffairesHt: 0, dateEffet: date, ...o }).synthese;
const ip = (salaireBrut: number) => gw.paie({ salaireBrut, dateEffet: date }).synthese.totalImpotsSalarie;

describe("Guinée-Bissau : statut", () => {
  it("n'est pas servie : aucun calcul tant que les taux ne sont pas validés", () => {
    expect(MOTEURS).not.toHaveProperty("GW");
    expect(() => moteurFiscal("GW")).toThrow();
    expect(() => parametre("GW", "IS_TAUX", date)).toThrow(ParametreIndisponible);
  });

  it("paramètres cohérents, à partir du 01/01/2026 seulement", () => {
    expect(controlerParametres()).toEqual([]);
    expect(() => gw.tva({ ventesTaxablesHt: 1, tvaDeductibleImmobilisations: 0, tvaDeductibleBiensServices: 0, dateEffet: "2025-12-31" })).toThrow(ParametreIndisponible);
  });

  it("taux salariaux : INSS 8 %", () => {
    expect(tauxSalariaux(gw, date)).toEqual({ principal: 0.08, total: 0.08 });
  });
});

describe("TVA de la Guinée-Bissau", () => {
  it("19 % et 10 %", () => {
    const { synthese } = gw.tva({ ventesTaxablesHt: 10_000_000, ventesTauxReduitHt: 2_000_000, tvaDeductibleImmobilisations: 100_000, tvaDeductibleBiensServices: 500_000, dateEffet: date });
    expect(synthese.tauxNormal).toBe(19);
    expect(synthese.tvaCollectee).toBe(2_100_000);
    expect(synthese.tvaNetteDue).toBe(1_500_000);
  });
});

describe("Contribution industrielle", () => {
  it("cas A : 25 %, derrama de 2 %, quatre paiements de 25 %", () => {
    const s = is({ totalProduits: 200_000_000, totalCharges: 180_000_700, chiffreAffairesHt: 150_000_000 });
    expect(s.isTheorique).toBe(4_999_825);
    expect(s.minimum.montant).toBe(1_500_000);
    expect(s.impotRetenu).toBe("IS");
    expect(s.acomptes).toEqual([1_249_956, 1_249_956, 1_249_956, 1_249_956]);
    expect(s.accessoires).toEqual([{ code: "DERRAMA", libelle: expect.any(String), montant: 399_986 }]);
  });

  it("cas B : perte, minimum de 1 % du volume d'affaires, pas de derrama", () => {
    const s = is({ totalProduits: 90_000_000, totalCharges: 95_000_000, chiffreAffairesHt: 100_000_000 });
    expect(s.impotRetenu).toBe("MINIMUM");
    expect(s.impotExigible).toBe(1_000_000);
    expect(s.acomptes).toEqual([250_000, 250_000, 250_000, 250_000]);
    expect(s.accessoires).toEqual([]);
  });
});

describe("Paie de la Guinée-Bissau", () => {
  it("cas A : 300 000", () => {
    const { synthese } = gw.paie({ salaireBrut: 300_000, dateEffet: date });
    expect(synthese.totalRetenueSalariale).toBe(24_000);
    expect(synthese.totalChargePatronale).toBe(42_000);
    expect(synthese.totalImpotsSalarie).toBe(22_083); // 300 000 × 10 % − 7 917
    expect(synthese.netAPayer).toBe(253_917);
    expect(synthese.coutTotalEmployeur).toBe(342_000);
  });

  it("cas B : 1 000 000 et 100 000 d'avantages en nature", () => {
    const { synthese } = gw.paie({ salaireBrut: 1_000_000, avantagesEnNature: 100_000, dateEffet: date });
    expect(synthese.totalRetenueSalariale).toBe(88_000);
    expect(synthese.totalImpotsSalarie).toBe(123_053); // 1 100 000 × 16 % − 52 947
    expect(synthese.netAPayer).toBe(788_947);
    expect(synthese.coutTotalEmployeur).toBe(1_254_000);
  });

  it("cas C : 50 000", () => {
    const { synthese } = gw.paie({ salaireBrut: 50_000, dateEffet: date });
    expect(synthese.totalImpotsSalarie).toBe(917);
    expect(synthese.netAPayer).toBe(45_083);
    expect(synthese.coutTotalEmployeur).toBe(57_000);
  });

  it("barème continu aux bornes, sauf entre 12 % et 14 % (parcelle de 37 947 à faire confirmer)", () => {
    expect(ip(41_667)).toBe(417);
    expect(ip(1_500_000)).toBe(195_053);
    expect(ip(2_000_000)).toBe(295_053);
    expect(ip(400_500)).toBe(34_143);
    expect(ip(400_600)).toBe(18_137);
  });
});
