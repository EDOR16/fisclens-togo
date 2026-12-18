/**
 * Moteur du Niger (en préparation). Les montants attendus sont calculés à la main à
 * partir du CGI 2026 publié par la DGI et du tableau du CLEISS au 01/01/2024 : ils
 * vérifient le code, pas la validité des taux, qui reste à confirmer par un
 * professionnel nigérien.
 */
import { describe, it, expect } from "vitest";
import { MOTEURS, MOTEURS_EN_PREPARATION, moteurFiscal, tauxSalariaux } from "@/lib/fiscal/moteur";
import { ParametreIndisponible, controlerParametres, parametre } from "@/lib/pays/parametres";

const ne = MOTEURS_EN_PREPARATION.NE;
const date = "2026-06-30";

const is = (o: Partial<Parameters<typeof ne.impotSocietes>[0]>) =>
  ne.impotSocietes({ totalProduits: 0, totalCharges: 0, chiffreAffairesHt: 0, dateEffet: date, ...o }).synthese;

// Cas A : 300 000 de brut, tout en salaire de base, 2 charges de famille.
const paieA = { salaireBrut: 300_000, nombreChargesFamille: 2, dateEffet: date };

describe("Niger : statut", () => {
  it("n'est pas servi : aucun calcul tant que les taux ne sont pas validés", () => {
    expect(MOTEURS).not.toHaveProperty("NE");
    expect(() => moteurFiscal("NE")).toThrow();
    expect(() => parametre("NE", "IS_TAUX", date)).toThrow(ParametreIndisponible);
  });

  it("paramètres cohérents, à partir du 01/01/2026 seulement", () => {
    expect(controlerParametres()).toEqual([]);
    expect(() => ne.tva({ ventesTaxablesHt: 1, tvaDeductibleImmobilisations: 0, tvaDeductibleBiensServices: 0, dateEffet: "2025-12-31" })).toThrow(ParametreIndisponible);
  });

  it("taux salariaux : pension 5,25 %", () => {
    expect(tauxSalariaux(ne, date)).toEqual({ principal: 0.0525, total: 0.0525 });
  });
});

describe("TVA du Niger", () => {
  it("19 % et 10 %", () => {
    const { synthese } = ne.tva({ ventesTaxablesHt: 10_000_000, ventesTauxReduitHt: 2_000_000, tvaDeductibleImmobilisations: 100_000, tvaDeductibleBiensServices: 500_000, dateEffet: date });
    expect(synthese.tauxNormal).toBe(19);
    expect(synthese.tvaCollectee).toBe(2_100_000);
    expect(synthese.tvaNetteDue).toBe(1_500_000);
  });
});

describe("IS et impôt minimum forfaitaire", () => {
  it("cas A : 30 %, minimum de 1,75 % du CA, trois acomptes de 20 %", () => {
    const s = is({ totalProduits: 200_000_000, totalCharges: 180_000_700, chiffreAffairesHt: 150_000_000 });
    expect(s.isTheorique).toBe(5_999_700); // 19 999 000 × 30 %
    expect(s.minimum.montant).toBe(2_625_000);
    expect(s.impotRetenu).toBe("IS");
    expect(s.acomptes).toEqual([1_199_940, 1_199_940, 1_199_940]);
  });

  it("cas B : industrie, IS à 26 % et minimum de 0,75 %", () => {
    const s = is({ totalProduits: 200_000_000, totalCharges: 180_000_700, chiffreAffairesHt: 1_000_000_000, activite: "INDUSTRIE" });
    expect(s.isTheorique).toBe(5_199_740);
    expect(s.minimum.montant).toBe(7_500_000);
    expect(s.impotRetenu).toBe("MINIMUM");
    expect(s.acomptes).toEqual([1_500_000, 1_500_000, 1_500_000]);
  });

  it("cas C : enseignement, exonéré du minimum", () => {
    expect(is({ chiffreAffairesHt: 100_000_000, activite: "ENSEIGNEMENT_PRIVE" }).impotExigible).toBe(0);
  });

  it("cas D : déficit, le minimum seul", () => {
    const s = is({ totalProduits: 90_000_000, totalCharges: 95_000_000, chiffreAffairesHt: 100_000_000 });
    expect(s.impotExigible).toBe(1_750_000);
    expect(s.acomptes).toEqual([350_000, 350_000, 350_000]);
  });
});

describe("Paie du Niger", () => {
  it("cas A : 300 000, 2 charges", () => {
    const { synthese, detail } = ne.paie(paieA);
    expect(synthese.totalRetenueSalariale).toBe(15_750);
    expect(synthese.totalChargePatronale).toBe(52_200); // 6,25 + 8,4 + 1,75 + 1 (ANPE) %
    // (300 000 − 15 750) × 87 % × 88 % = 217 621,8 → 217 000
    expect(detail.revenuImposable).toBe(217_000);
    expect(synthese.totalImpotsSalarie).toBe(27_000);
    expect(synthese.totalImpotsEmployeur).toBe(9_000);
    expect(synthese.netAPayer).toBe(257_250);
    expect(synthese.coutTotalEmployeur).toBe(361_200);
  });

  it("cas B : 800 000 dont 600 000 de base, 100 000 d'avantages, plafond CNSS", () => {
    const { synthese, detail } = ne.paie({ salaireBrut: 800_000, salaireBase: 600_000, avantagesEnNature: 100_000, dateEffet: date });
    expect(synthese.totalRetenueSalariale).toBe(26_250); // 500 000 × 5,25 %
    expect(synthese.totalChargePatronale).toBe(87_000);
    expect(detail.revenuImposable).toBe(760_000); // (900 000 − 26 250) × 87 %
    expect(synthese.totalImpotsSalarie).toBe(194_150);
    expect(synthese.netAPayer).toBe(579_600);
    expect(synthese.coutTotalEmployeur).toBe(1_014_000);
  });

  it("cas C : SMIG de 42 000", () => {
    const { synthese, detail } = ne.paie({ salaireBrut: 42_000, dateEffet: date });
    expect(detail.revenuImposable).toBe(34_000);
    expect(synthese.totalImpotsSalarie).toBe(430); // 250 + 9 000 × 2 %
    expect(synthese.netAPayer).toBe(39_365);
    expect(synthese.coutTotalEmployeur).toBe(50_568);
  });

  it("abattement pour charges de famille plafonné à 30 % dès 7 charges", () => {
    expect(ne.paie({ ...paieA, nombreChargesFamille: 0 }).synthese.totalImpotsSalarie).toBe(34_500);
    expect(ne.paie({ ...paieA, nombreChargesFamille: 7 }).synthese.totalImpotsSalarie).toBe(16_000);
    expect(ne.paie({ ...paieA, nombreChargesFamille: 9 }).synthese.totalImpotsSalarie).toBe(16_000);
  });

  it("taxe d'apprentissage : exonération du salarié ou de l'enseignement", () => {
    expect(ne.paie({ ...paieA, exonereTaxePatronale: true }).synthese.totalImpotsEmployeur).toBe(0);
    expect(ne.paie({ ...paieA, activite: "ENSEIGNEMENT_PRIVE" }).synthese.totalImpotsEmployeur).toBe(0);
  });

  it("refuse un nombre de charges invalide ou un salaire de base supérieur au brut", () => {
    expect(() => ne.paie({ ...paieA, nombreChargesFamille: 1.5 })).toThrow(ParametreIndisponible);
    expect(() => ne.paie({ ...paieA, salaireBase: 400_000 })).toThrow(ParametreIndisponible);
  });
});
