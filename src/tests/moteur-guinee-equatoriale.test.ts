/**
 * Moteur de la Guinée équatoriale (en préparation). Les montants attendus sont calculés
 * à la main à partir de la Ley 1/2024 General Tributaria et des taux INSESO publiés par
 * PwC : ils vérifient le code, pas la validité des taux, qui reste à confirmer par un
 * professionnel équato-guinéen.
 */
import { describe, it, expect } from "vitest";
import { MOTEURS, MOTEURS_EN_PREPARATION, moteurFiscal, tauxSalariaux } from "@/lib/fiscal/moteur";
import { ParametreIndisponible, controlerParametres, parametre } from "@/lib/pays/parametres";

const gq = MOTEURS_EN_PREPARATION.GQ;
const date = "2026-06-30";
const is = (o: Partial<Parameters<typeof gq.impotSocietes>[0]>) =>
  gq.impotSocietes({ totalProduits: 0, totalCharges: 0, chiffreAffairesHt: 0, dateEffet: date, ...o }).synthese;
const paie = (o: object) => gq.paie({ salaireBrut: 400_000, dateEffet: date, ...o }).synthese;

describe("Guinée équatoriale : statut", () => {
  it("n'est pas servie : aucun calcul tant que les taux ne sont pas validés", () => {
    expect(MOTEURS).not.toHaveProperty("GQ");
    expect(() => moteurFiscal("GQ")).toThrow();
    expect(() => parametre("GQ", "IS_TAUX", date)).toThrow(ParametreIndisponible);
  });

  it("paramètres cohérents, à partir du 01/01/2026 seulement", () => {
    expect(controlerParametres()).toEqual([]);
    expect(() => gq.tva({ ventesTaxablesHt: 1, tvaDeductibleImmobilisations: 0, tvaDeductibleBiensServices: 0, dateEffet: "2025-12-31" })).toThrow(ParametreIndisponible);
  });

  it("taux salariaux : INSESO 4,5 %, avec le Fondo de Protección 5 %", () => {
    expect(tauxSalariaux(gq, date)).toEqual({ principal: 0.045, total: 0.05 });
  });
});

describe("TVA de la Guinée équatoriale", () => {
  it("15 % et 5 %", () => {
    const { synthese } = gq.tva({
      ventesTaxablesHt: 10_000_000,
      ventesTauxReduitHt: 2_000_000,
      tvaDeductibleImmobilisations: 100_000,
      tvaDeductibleBiensServices: 200_000,
      dateEffet: date,
    });
    expect(synthese.tauxNormal).toBe(15);
    expect(synthese.tvaCollectee).toBe(1_600_000);
    expect(synthese.tvaNetteDue).toBe(1_300_000);
  });
});

describe("Impuesto sobre Sociedades", () => {
  it("25 % du bénéfice ; Cuota Mínima Fiscal versée en deux fois", () => {
    const s = is({ totalProduits: 200_000_000, totalCharges: 180_000_000 });
    expect(s.isTheorique).toBe(5_000_000);
    expect(s.minimum.montant).toBe(3_000_000);
    expect(s.impotRetenu).toBe("IS");
    expect(s.acomptes).toEqual([1_500_000, 1_500_000]);
  });

  it("bénéfice arrondi au millier ; minimum de 1,5 % sans plancher", () => {
    const s = is({ totalProduits: 100_000_000, totalCharges: 99_000_500 });
    expect(s.resultatFiscal).toBe(999_500);
    expect(s.isTheorique).toBe(249_750);
    expect(s.minimum.montant).toBe(1_500_000);
    expect(s.impotRetenu).toBe("MINIMUM");
    expect(s.impotExigible).toBe(1_500_000);
  });
});

describe("Paie en Guinée équatoriale", () => {
  it("salaire de 400 000", () => {
    const s = paie({});
    expect(s.totalRetenueSalariale).toBe(20_000);
    expect(s.totalChargePatronale).toBe(90_000);
    expect(s.totalImpotsSalarie).toBe(26_333);
    expect(s.totalImpotsEmployeur).toBe(0);
    expect(s.netAPayer).toBe(353_667);
    expect(s.coutTotalEmployeur).toBe(490_000);
  });

  it("salaire de 2 000 000 : tranche de 25 %, sans quotient familial", () => {
    const s = paie({ salaireBrut: 2_000_000, marie: true, nombreChargesFamille: 3 });
    expect(s.totalRetenueSalariale).toBe(100_000);
    expect(s.totalImpotsSalarie).toBe(307_083);
    expect(s.netAPayer).toBe(1_592_917);
    expect(s.coutTotalEmployeur).toBe(2_450_000);
  });

  it("salaire de 100 000 : revenu annuel sous 1 400 000, pas d'ISS", () => {
    const s = paie({ salaireBrut: 100_000 });
    expect(s.totalImpotsSalarie).toBe(0);
    expect(s.netAPayer).toBe(95_000);
    expect(s.coutTotalEmployeur).toBe(122_500);
  });
});
