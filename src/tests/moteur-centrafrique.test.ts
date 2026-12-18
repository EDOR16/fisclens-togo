/**
 * Moteur de la Centrafrique (en préparation). Les montants attendus sont calculés à la
 * main à partir du CGI mis à jour en 2023, de la LF 2024 et des taux de la CNSS : ils
 * vérifient le code, pas la validité des taux, qui reste à confirmer par un
 * professionnel centrafricain.
 */
import { describe, it, expect } from "vitest";
import { MOTEURS, MOTEURS_EN_PREPARATION, moteurFiscal, tauxSalariaux } from "@/lib/fiscal/moteur";
import { ParametreIndisponible, controlerParametres, parametre } from "@/lib/pays/parametres";

const cf = MOTEURS_EN_PREPARATION.CF;
const date = "2026-06-30";
const is = (o: Partial<Parameters<typeof cf.impotSocietes>[0]>) =>
  cf.impotSocietes({ totalProduits: 0, totalCharges: 0, chiffreAffairesHt: 0, dateEffet: date, ...o }).synthese;
const paie = (o: object) => cf.paie({ salaireBrut: 400_000, dateEffet: date, ...o }).synthese;

describe("Centrafrique : statut", () => {
  it("n'est pas servi : aucun calcul tant que les taux ne sont pas validés", () => {
    expect(MOTEURS).not.toHaveProperty("CF");
    expect(() => moteurFiscal("CF")).toThrow();
    expect(() => parametre("CF", "IS_TAUX", date)).toThrow(ParametreIndisponible);
  });

  it("paramètres cohérents, à partir du 01/01/2026 seulement", () => {
    expect(controlerParametres()).toEqual([]);
    expect(() => cf.tva({ ventesTaxablesHt: 1, tvaDeductibleImmobilisations: 0, tvaDeductibleBiensServices: 0, dateEffet: "2025-12-31" })).toThrow(ParametreIndisponible);
  });

  it("taux salarial CNSS : 3 %", () => {
    expect(tauxSalariaux(cf, date)).toEqual({ principal: 0.03, total: 0.03 });
  });
});

describe("TVA de la Centrafrique", () => {
  it("19 % et 5 %", () => {
    const { synthese } = cf.tva({
      ventesTaxablesHt: 10_000_000,
      ventesTauxReduitHt: 2_000_000,
      tvaDeductibleImmobilisations: 100_000,
      tvaDeductibleBiensServices: 200_000,
      dateEffet: date,
    });
    expect(synthese.tauxNormal).toBe(19);
    expect(synthese.tvaCollectee).toBe(2_000_000);
    expect(synthese.tvaNetteDue).toBe(1_700_000);
  });
});

describe("IS de la Centrafrique", () => {
  it("30 % du bénéfice, payé en trois acomptes", () => {
    const s = is({ totalProduits: 200_000_000, totalCharges: 180_000_000 });
    expect(s.isTheorique).toBe(6_000_000);
    expect(s.minimum.montant).toBe(3_700_000);
    expect(s.impotRetenu).toBe("IS");
    expect(s.acomptes).toEqual([2_000_000, 2_000_000, 2_000_000]);
  });

  it("minimum de 1,85 % avec un plancher de 1 850 000", () => {
    const s = is({ totalProduits: 50_000_000, totalCharges: 49_000_000 });
    expect(s.isTheorique).toBe(300_000);
    expect(s.minimum.montant).toBe(1_850_000);
    expect(s.impotRetenu).toBe("MINIMUM");
    expect(s.impotExigible).toBe(1_850_000);
  });
});

describe("Paie en Centrafrique", () => {
  it("salaire de 400 000", () => {
    const s = paie({});
    expect(s.totalRetenueSalariale).toBe(12_000);
    expect(s.totalChargePatronale).toBe(76_000);
    expect(s.totalImpotsSalarie).toBe(28_418);
    expect(s.totalImpotsEmployeur).toBe(40_000);
    expect(s.netAPayer).toBe(359_582);
    expect(s.coutTotalEmployeur).toBe(516_000);
  });

  it("salaire de 1 500 000 : tranche de 40 %, sans plafond CNSS", () => {
    const s = paie({ salaireBrut: 1_500_000, marie: true, nombreChargesFamille: 2 });
    expect(s.totalRetenueSalariale).toBe(45_000);
    expect(s.totalImpotsSalarie).toBe(308_280);
    expect(s.netAPayer).toBe(1_146_720);
    expect(s.coutTotalEmployeur).toBe(1_935_000);
  });

  it("salaire de 40 000 : revenu sous 378 000, pas d'IRPP ; exonération de la CDS", () => {
    const s = paie({ salaireBrut: 40_000 });
    expect(s.totalImpotsSalarie).toBe(0);
    expect(s.netAPayer).toBe(38_800);
    expect(s.coutTotalEmployeur).toBe(51_600);
    expect(paie({ exonereTaxePatronale: true }).totalImpotsEmployeur).toBe(0);
  });
});
