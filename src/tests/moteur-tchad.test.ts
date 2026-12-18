/**
 * Moteur du Tchad (en préparation). Les montants attendus sont calculés à la main à
 * partir du CGI édition 2026 (DGI) et, pour la CNPS, d'une source secondaire : ils
 * vérifient le code, pas la validité des taux, qui reste à confirmer par un
 * professionnel tchadien.
 */
import { describe, it, expect } from "vitest";
import { MOTEURS, MOTEURS_EN_PREPARATION, moteurFiscal, tauxSalariaux } from "@/lib/fiscal/moteur";
import { ParametreIndisponible, controlerParametres, parametre } from "@/lib/pays/parametres";

const td = MOTEURS_EN_PREPARATION.TD;
const date = "2026-06-30";
const is = (o: Partial<Parameters<typeof td.impotSocietes>[0]>) =>
  td.impotSocietes({ totalProduits: 0, totalCharges: 0, chiffreAffairesHt: 0, dateEffet: date, ...o }).synthese;
const paie = (o: object) => td.paie({ salaireBrut: 400_000, dateEffet: date, ...o }).synthese;
const montant = (lignes: { code: string; montant: number }[], code: string) => lignes.find((l) => l.code === code)?.montant;

describe("Tchad : statut", () => {
  it("n'est pas servi : aucun calcul tant que les taux ne sont pas validés", () => {
    expect(MOTEURS).not.toHaveProperty("TD");
    expect(() => moteurFiscal("TD")).toThrow();
    expect(() => parametre("TD", "IS_TAUX", date)).toThrow(ParametreIndisponible);
  });

  it("paramètres cohérents, à partir du 01/01/2026 seulement", () => {
    expect(controlerParametres()).toEqual([]);
    expect(() => td.tva({ ventesTaxablesHt: 1, tvaDeductibleImmobilisations: 0, tvaDeductibleBiensServices: 0, dateEffet: "2025-12-31" })).toThrow(ParametreIndisponible);
  });

  it("taux salarial CNPS : 3,5 %", () => {
    expect(tauxSalariaux(td, date)).toEqual({ principal: 0.035, total: 0.035 });
  });
});

describe("TVA du Tchad", () => {
  it("17,5 % et 9 %, majorés de 10 % de centimes additionnels", () => {
    const { synthese, detail } = td.tva({
      ventesTaxablesHt: 10_000_000,
      ventesTauxReduitHt: 2_000_000,
      tvaDeductibleImmobilisations: 100_000,
      tvaDeductibleBiensServices: 200_000,
      dateEffet: date,
    });
    expect(synthese.tauxNormal).toBe(19.25);
    expect((detail as { tauxReduit: number }).tauxReduit).toBe(9.9);
    expect(synthese.tvaCollectee).toBe(2_123_000);
    expect(synthese.tvaNetteDue).toBe(1_823_000);
  });
});

describe("IS du Tchad", () => {
  it("30 % du bénéfice arrondi à 20 000 F ; minimum fiscal de 2 % en douze versements", () => {
    const s = is({ totalProduits: 100_000_000, totalCharges: 79_990_000 });
    expect(s.resultatFiscal).toBe(20_010_000);
    expect(s.isTheorique).toBe(6_000_000);
    expect(s.minimum.montant).toBe(2_000_000);
    expect(s.impotRetenu).toBe("IS");
    expect(s.impotExigible).toBe(6_000_000);
    expect(s.acomptes).toHaveLength(12);
    expect(s.acomptes[0]).toBe(166_667);
  });

  it("25 % pour l'industrie", () => {
    const s = is({ totalProduits: 100_000_000, totalCharges: 79_990_000, activite: "INDUSTRIE" });
    expect(s.tauxIs).toBe(25);
    expect(s.isTheorique).toBe(5_000_000);
  });

  it("perte : le minimum fiscal est dû", () => {
    const s = is({ totalProduits: 50_000_000, totalCharges: 60_000_000 });
    expect(s.isTheorique).toBe(0);
    expect(s.impotRetenu).toBe("MINIMUM");
    expect(s.impotExigible).toBe(1_000_000);
    expect(s.acomptes[0]).toBe(83_333);
  });
});

describe("Paie au Tchad", () => {
  it("salaire de 400 000", () => {
    const s = paie({});
    expect(s.totalRetenueSalariale).toBe(14_000);
    expect(s.totalChargePatronale).toBe(66_000);
    expect(s.totalImpotsSalarie).toBe(33_530);
    expect(montant(s.impotsEmployeur, "TF")).toBe(30_000);
    expect(montant(s.impotsEmployeur, "TA")).toBe(4_800);
    expect(s.netAPayer).toBe(352_470);
    expect(s.coutTotalEmployeur).toBe(500_800);
  });

  it("salaire de 1 500 000 : CNPS plafonnée à 500 000, tranche de 30 %", () => {
    const s = paie({ salaireBrut: 1_500_000, marie: true, nombreChargesFamille: 3 });
    expect(s.totalRetenueSalariale).toBe(17_500);
    expect(s.totalChargePatronale).toBe(82_500);
    expect(s.totalImpotsSalarie).toBe(296_500);
    expect(s.netAPayer).toBe(1_186_000);
    expect(s.coutTotalEmployeur).toBe(1_713_000);
  });

  it("salaire de 60 000 : revenu annuel sous 800 000, pas d'IRPP", () => {
    const s = paie({ salaireBrut: 60_000 });
    expect(s.totalImpotsSalarie).toBe(0);
    expect(s.netAPayer).toBe(57_900);
    expect(s.coutTotalEmployeur).toBe(75_120);
  });

  it("taxe d'apprentissage arrondie à la dizaine ; exonération des taxes patronales", () => {
    expect(montant(paie({ salaireBrut: 123_456 }).impotsEmployeur, "TA")).toBe(1_480);
    expect(paie({ exonereTaxePatronale: true }).totalImpotsEmployeur).toBe(0);
  });
});
