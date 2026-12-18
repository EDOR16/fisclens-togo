/**
 * Moteur du Cameroun (en préparation). Les montants attendus sont calculés à la main à
 * partir du CGI 2026 publié par la DGI et du tableau du CLEISS au 01/01/2024 : ils
 * vérifient le code, pas la validité des taux, qui reste à confirmer par un
 * professionnel camerounais.
 */
import { describe, it, expect } from "vitest";
import { MOTEURS, MOTEURS_EN_PREPARATION, moteurFiscal, tauxSalariaux } from "@/lib/fiscal/moteur";
import { ParametreIndisponible, controlerParametres, parametre } from "@/lib/pays/parametres";

const cm = MOTEURS_EN_PREPARATION.CM;
const date = "2026-06-30";
const is = (o: Partial<Parameters<typeof cm.impotSocietes>[0]>) =>
  cm.impotSocietes({ totalProduits: 0, totalCharges: 0, chiffreAffairesHt: 0, dateEffet: date, ...o }).synthese;
const ligne = (s: { impots: { code: string; montant: number }[] }, code: string) => s.impots.find((l) => l.code === code)?.montant;
const paieA = { salaireBrut: 300_000, tauxRisquesProfessionnels: 0.0175, dateEffet: date };

describe("Cameroun : statut", () => {
  it("n'est pas servi : aucun calcul tant que les taux ne sont pas validés", () => {
    expect(MOTEURS).not.toHaveProperty("CM");
    expect(() => moteurFiscal("CM")).toThrow();
    expect(() => parametre("CM", "IS_TAUX", date)).toThrow(ParametreIndisponible);
  });

  it("paramètres cohérents, à partir du 01/01/2026 seulement", () => {
    expect(controlerParametres()).toEqual([]);
    expect(() => cm.tva({ ventesTaxablesHt: 1, tvaDeductibleImmobilisations: 0, tvaDeductibleBiensServices: 0, dateEffet: "2025-12-31" })).toThrow(ParametreIndisponible);
  });

  it("taux salariaux : pension 4,2 %", () => {
    expect(tauxSalariaux(cm, date)).toEqual({ principal: 0.042, total: 0.042 });
  });
});

describe("TVA du Cameroun", () => {
  it("17,5 % plus 10 % de centimes additionnels, soit 19,25 %", () => {
    const { synthese } = cm.tva({ ventesTaxablesHt: 10_000_000, ventesTauxReduitHt: 2_000_000, tvaDeductibleImmobilisations: 100_000, tvaDeductibleBiensServices: 500_000, dateEffet: date });
    expect(synthese.tauxNormal).toBe(19.25);
    expect(synthese.tvaCollectee).toBe(2_145_000); // 1 925 000 + 220 000
    expect(synthese.tvaNetteDue).toBe(1_545_000);
  });
});

describe("IS du Cameroun", () => {
  const benefice = { totalProduits: 3_000_000_000, totalCharges: 2_700_000_700 };
  it("cas A : CA de 2,8 milliards, taux de 25 %", () => {
    const s = is({ ...benefice, chiffreAffairesHt: 2_800_000_000 });
    expect(s.isTheorique).toBe(74_999_750); // 299 999 000 × 25 %
    expect(s.minimum.montant).toBe(56_000_000);
    expect(s.impotRetenu).toBe("IS");
    expect(s.accessoires).toEqual([{ code: "CAC", libelle: expect.any(String), montant: 7_499_975 }]);
  });

  it("cas B : CA de 4 milliards, taux de 30 %", () => {
    const s = is({ ...benefice, chiffreAffairesHt: 4_000_000_000 });
    expect(s.isTheorique).toBe(89_999_700);
    expect(s.minimum.montant).toBe(80_000_000);
    expect(s.accessoires[0].montant).toBe(8_999_970);
  });

  it("cas C : perte, minimum de perception de 2 % du CA arrondi au millier", () => {
    const s = is({ totalProduits: 90_000_000, totalCharges: 95_000_000, chiffreAffairesHt: 1_000_000_500 });
    expect(s.impotRetenu).toBe("MINIMUM");
    expect(s.impotExigible).toBe(20_000_000);
    expect(s.accessoires[0].montant).toBe(2_000_000);
  });

  it("cas D : régime simplifié, minimum de 5 %", () => {
    expect(is({ chiffreAffairesHt: 100_000_000, regimeImposition: "REEL_SIMPLIFIE" }).impotExigible).toBe(5_000_000);
  });
});

describe("Paie du Cameroun", () => {
  it("cas A : 300 000, accidents du travail à 1,75 %", () => {
    const { synthese } = cm.paie(paieA);
    expect(synthese.totalRetenueSalariale).toBe(12_600);
    expect(synthese.totalChargePatronale).toBe(38_850);
    // (300 000 − 90 000 − 12 600) × 12 − 500 000 = 1 868 800 ; × 10 % / 12
    expect(ligne(synthese, "IRPP")).toBe(15_573);
    expect(ligne(synthese, "CAC")).toBe(1_557);
    expect(ligne(synthese, "CFC")).toBe(3_000);
    expect(ligne(synthese, "RAV")).toBe(3_250);
    expect(ligne(synthese, "TDL")).toBe(2_000);
    expect(synthese.totalImpotsSalarie).toBe(25_380);
    expect(synthese.netAPayer).toBe(262_020);
    expect(synthese.totalImpotsEmployeur).toBe(7_500);
    expect(synthese.coutTotalEmployeur).toBe(346_350);
  });

  it("cas B : 1 500 000 dont 1 000 000 de base, accidents du travail à 5 %, plafonds", () => {
    const { synthese } = cm.paie({ salaireBrut: 1_500_000, salaireBase: 1_000_000, tauxRisquesProfessionnels: 0.05, dateEffet: date });
    expect(synthese.totalRetenueSalariale).toBe(31_500);
    expect(synthese.totalChargePatronale).toBe(159_000); // 31 500 + 52 500 + 75 000
    expect(ligne(synthese, "IRPP")).toBe(284_392); // 12 322 000 au barème annuel = 3 412 700
    expect(ligne(synthese, "CAC")).toBe(28_439);
    expect(ligne(synthese, "RAV")).toBe(13_000);
    expect(ligne(synthese, "TDL")).toBe(2_500);
    expect(synthese.netAPayer).toBe(1_125_169);
    expect(synthese.coutTotalEmployeur).toBe(1_696_500);
  });

  it("cas C : SMIG de 60 000, exonéré d'IRPP et de taxe de développement local", () => {
    const { synthese } = cm.paie({ salaireBrut: 60_000, tauxRisquesProfessionnels: 0.025, dateEffet: date });
    expect(ligne(synthese, "IRPP")).toBe(0);
    expect(ligne(synthese, "TDL")).toBe(0);
    expect(synthese.totalImpotsSalarie).toBe(1_350);
    expect(synthese.netAPayer).toBe(56_130);
    expect(synthese.coutTotalEmployeur).toBe(69_720);
  });

  it("enseignement privé : prestations familiales à 3,7 %, ni CFC patronal ni FNE", () => {
    const { synthese } = cm.paie({ ...paieA, activite: "ENSEIGNEMENT_PRIVE" });
    expect(synthese.totalChargePatronale).toBe(28_950);
    expect(synthese.totalImpotsEmployeur).toBe(0);
  });

  it("exige un taux d'accidents du travail de 1,75 %, 2,5 % ou 5 %", () => {
    expect(() => cm.paie({ salaireBrut: 300_000, dateEffet: date })).toThrow(ParametreIndisponible);
    expect(() => cm.paie({ ...paieA, tauxRisquesProfessionnels: 0.03 })).toThrow(ParametreIndisponible);
  });
});
