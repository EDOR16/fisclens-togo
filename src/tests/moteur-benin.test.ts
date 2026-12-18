/**
 * Moteur du Bénin (en préparation). Les montants attendus sont calculés à la main
 * à partir du CGI 2026 : ils vérifient le code, pas la validité des taux, qui
 * reste à confirmer par un professionnel béninois.
 */
import { describe, it, expect } from "vitest";
import { MOTEURS_EN_PREPARATION, tauxSalariaux } from "@/lib/fiscal/moteur";
import { ParametreIndisponible, controlerParametres } from "@/lib/pays/parametres";
import { produitsEncaissables } from "@/lib/fiscal/produits-encaissables";

const benin = MOTEURS_EN_PREPARATION.BJ;

describe("paramètres du Bénin", () => {
  it("sont cohérents et commencent au 01/01/2026 : une date antérieure est refusée", () => {
    expect(controlerParametres()).toEqual([]);
    expect(() => benin.tva({ ventesTaxablesHt: 1, tvaDeductibleImmobilisations: 0, tvaDeductibleBiensServices: 0, dateEffet: "2025-12-31" })).toThrow(ParametreIndisponible);
  });
});

describe("TVA du Bénin", () => {
  it("18 %, prorata arrondi à l'unité supérieure", () => {
    const { synthese } = benin.tva({
      ventesTaxablesHt: 10_000_000,
      tvaDeductibleImmobilisations: 300_000,
      tvaDeductibleBiensServices: 700_000,
      creditReportePrecedent: 50_000,
      prorataDeductionPct: 72.1,
      dateEffet: "2026-04-30",
    });
    expect(synthese.tauxNormal).toBe(18);
    expect(synthese.tvaCollectee).toBe(1_800_000);
    expect(synthese.prorataApplique).toBe(73);
    expect(synthese.tvaDeductibleApresProrata).toBe(730_000);
    expect(synthese.tvaNetteDue).toBe(1_800_000 - 730_000 - 50_000);
    expect(synthese.creditReportable).toBe(0);
  });
});

describe("IS du Bénin", () => {
  const base = { dateEffet: "2026-12-31" };

  it("30 % du bénéfice arrondi au millier inférieur, au-dessus du minimum de 1 %", () => {
    const { synthese, detail } = benin.impotSocietes({ ...base, chiffreAffairesHt: 450_000_000, totalProduits: 500_000_000, totalCharges: 479_999_500, produitsEncaissables: 490_500_000 });
    expect(detail.baseImposable).toBe(20_000_000);
    expect(synthese.isTheorique).toBe(6_000_000);
    expect(synthese.minimum.montant).toBe(4_905_000);
    expect(synthese.impotRetenu).toBe("IS");
    expect(synthese.acomptes).toEqual([1_500_000, 1_500_000, 1_500_000, 1_500_000]);
    expect(synthese.accessoires).toEqual([{ code: "ORTB", libelle: "Redevance ORTB, payée avec l'acompte du 10 mars", montant: 4_000 }]);
  });

  it("25 % pour l'industrie", () => {
    const { synthese } = benin.impotSocietes({ ...base, activite: "INDUSTRIE", chiffreAffairesHt: 0, totalProduits: 10_000_900, totalCharges: 0, produitsEncaissables: 0 });
    expect(synthese.tauxIs).toBe(25);
    expect(synthese.isTheorique).toBe(2_500_000);
  });

  it("BTP en perte : minimum de 3 % des produits encaissables, acomptes à la dizaine", () => {
    const { synthese } = benin.impotSocietes({ ...base, activite: "BTP", chiffreAffairesHt: 95_000_000, totalProduits: 100_000_000, totalCharges: 110_000_000, produitsEncaissables: 99_999_999 });
    expect(synthese.isTheorique).toBe(0);
    expect(synthese.minimum.montant).toBe(2_999_970);
    expect(synthese.impotRetenu).toBe("MINIMUM");
    expect(synthese.impotExigible).toBe(2_999_970);
    expect(synthese.acomptes[0]).toBe(749_990);
  });

  it("plancher de 250 000 F CFA", () => {
    const { synthese } = benin.impotSocietes({ ...base, chiffreAffairesHt: 10_000_000, totalProduits: 10_000_000, totalCharges: 10_000_000, produitsEncaissables: 10_000_000 });
    expect(synthese.minimum.montant).toBe(250_000);
    expect(synthese.impotExigible).toBe(250_000);
  });

  it("refuse de calculer sans produits encaissables", () => {
    expect(() => benin.impotSocietes({ ...base, chiffreAffairesHt: 1, totalProduits: 1, totalCharges: 0 })).toThrow(ParametreIndisponible);
  });
});

describe("paie au Bénin", () => {
  it("400 000 F en mars : CNSS, ITS, redevance ORTB de mars, VPS 4 %", () => {
    const { synthese } = benin.paie({ salaireBrut: 400_000, tauxRisquesProfessionnels: 0.02, dateEffet: "2026-03-31" });
    expect(synthese.cotisations.map((c) => [c.code, c.montantSalarial, c.montantPatronal])).toEqual([
      ["CNSS_PENSION", 14_400, 25_600],
      ["CNSS_PF", 0, 36_000],
      ["CNSS_RP", 0, 8_000],
    ]);
    // ITS : 90 000 × 10 % + 100 000 × 15 % + 150 000 × 19 % = 52 500
    expect(synthese.impots).toEqual([
      { code: "ITS", libelle: "Impôt sur les traitements et salaires", base: 400_000, montant: 52_500 },
      { code: "ORTB", libelle: "Redevance ORTB", base: 400_000, montant: 1_000 },
    ]);
    expect(synthese.impotsEmployeur[0].montant).toBe(16_000);
    expect(synthese.netAPayer).toBe(400_000 - 14_400 - 52_500 - 1_000);
    expect(synthese.coutTotalEmployeur).toBe(400_000 + 69_600 + 16_000);
  });

  it("55 500 F en juin : base dans la première tranche, ni ITS ni redevance de juin", () => {
    const { synthese } = benin.paie({ salaireBrut: 55_500, tauxRisquesProfessionnels: 0.01, dateEffet: "2026-06-30" });
    expect(synthese.impots).toEqual([{ code: "ITS", libelle: "Impôt sur les traitements et salaires", base: 55_000, montant: 0 }]);
    expect(synthese.totalRetenueSalariale).toBe(1_998);
    expect(synthese.netAPayer).toBe(53_502);
  });

  it("école privée : VPS 2 % ; haute tranche à 30 %", () => {
    const { synthese } = benin.paie({ salaireBrut: 1_234_567, tauxRisquesProfessionnels: 0.01, activite: "ENSEIGNEMENT_PRIVE", dateEffet: "2026-07-31" });
    // 9 000 + 15 000 + 47 500 + 734 000 × 30 % = 291 700
    expect(synthese.impots).toEqual([{ code: "ITS", libelle: "Impôt sur les traitements et salaires", base: 1_234_000, montant: 291_700 }]);
    expect(synthese.impotsEmployeur[0].montant).toBe(24_680);
  });

  it("avantages en nature dans l'assiette, hors du net versé ; salarié exonéré de VPS", () => {
    const { synthese } = benin.paie({ salaireBrut: 200_000, avantagesEnNature: 50_000, tauxRisquesProfessionnels: 0.01, exonereTaxePatronale: true, dateEffet: "2026-08-31" });
    expect(synthese.impots[0]).toMatchObject({ base: 250_000, montant: 24_000 });
    expect(synthese.totalRetenueSalariale).toBe(9_000);
    expect(synthese.totalImpotsEmployeur).toBe(0);
    expect(synthese.netAPayer).toBe(200_000 - 9_000 - 24_000);
  });

  it("exige un taux de risques professionnels compris entre 1 % et 4 %", () => {
    expect(() => benin.paie({ salaireBrut: 100_000, dateEffet: "2026-05-31" })).toThrow(ParametreIndisponible);
    expect(() => benin.paie({ salaireBrut: 100_000, tauxRisquesProfessionnels: 0.05, dateEffet: "2026-05-31" })).toThrow(ParametreIndisponible);
  });

  it("taux salariaux : 3,6 % de pension, rien d'autre", () => {
    expect(tauxSalariaux(benin, "2026-05-31")).toEqual({ principal: 0.036, total: 0.036 });
  });
});

describe("produits encaissables (SYSCOHADA)", () => {
  it("garde ventes, subventions, autres produits, financiers et HAO ; exclut production stockée ou immobilisée, transferts et reprises", () => {
    const l = (accountCode: string, credit: number, debit = 0) => ({ accountCode, credit, debit });
    expect(
      produitsEncaissables([
        l("701100", 1_000_000),
        l("701100", 0, 50_000),
        l("711000", 100_000),
        l("758000", 10_000),
        l("759000", 999),
        l("771000", 20_000),
        l("779000", 999),
        l("721000", 999),
        l("734000", 999),
        l("781000", 999),
        l("791000", 999),
        l("822000", 30_000),
        l("849000", 999),
        l("861000", 999),
        l("880000", 5_000),
      ]),
    ).toBe(1_000_000 - 50_000 + 100_000 + 10_000 + 20_000 + 30_000 + 5_000);
  });
});
