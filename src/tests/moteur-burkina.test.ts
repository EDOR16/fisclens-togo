/**
 * Moteur du Burkina Faso (en préparation). Les montants attendus sont calculés à la
 * main à partir du CGI version 2024 publié par la DGI et des taux de la CNSS : ils
 * vérifient le code, pas la validité des taux, qui reste à confirmer par un
 * professionnel burkinabè.
 */
import { describe, it, expect } from "vitest";
import { MOTEURS, MOTEURS_EN_PREPARATION, moteurFiscal, tauxSalariaux } from "@/lib/fiscal/moteur";
import { ParametreIndisponible, controlerParametres, parametre } from "@/lib/pays/parametres";

const bf = MOTEURS_EN_PREPARATION.BF;
const date = "2026-06-30";

const is = (o: Partial<Parameters<typeof bf.impotSocietes>[0]>) =>
  bf.impotSocietes({ totalProduits: 0, totalCharges: 0, chiffreAffairesHt: 0, dateEffet: date, ...o }).synthese;

// Cas A : 300 000 de brut dont 200 000 de salaire de base, 60 000 de logement et 20 000 de transport, 2 charges.
const paieA = { salaireBrut: 300_000, salaireBase: 200_000, indemniteLogement: 60_000, indemniteTransport: 20_000, nombreChargesFamille: 2, dateEffet: date };

describe("Burkina Faso : statut", () => {
  it("n'est pas servi : aucun calcul tant que les taux ne sont pas validés", () => {
    expect(MOTEURS).not.toHaveProperty("BF");
    expect(() => moteurFiscal("BF")).toThrow();
    expect(() => parametre("BF", "IS_TAUX", date)).toThrow(ParametreIndisponible);
  });

  it("paramètres cohérents, à partir du 01/01/2026 seulement", () => {
    expect(controlerParametres()).toEqual([]);
    expect(() => bf.tva({ ventesTaxablesHt: 1, tvaDeductibleImmobilisations: 0, tvaDeductibleBiensServices: 0, dateEffet: "2025-12-31" })).toThrow(ParametreIndisponible);
  });

  it("taux salariaux : assurance vieillesse 5,5 %", () => {
    expect(tauxSalariaux(bf, date)).toEqual({ principal: 0.055, total: 0.055 });
    expect(bf.cotisationsSociales(date).reduce((s, c) => s + c.tauxPatronal, 0)).toBeCloseTo(0.16, 10);
  });
});

describe("TVA du Burkina Faso", () => {
  it("18 % et 10 %, fractions arrondies au franc inférieur", () => {
    const { synthese } = bf.tva({ ventesTaxablesHt: 10_000_005, ventesTauxReduitHt: 2_000_005, tvaDeductibleImmobilisations: 300_000, tvaDeductibleBiensServices: 500_000, dateEffet: date });
    // 1 800 000,9 → 1 800 000 ; 200 000,5 → 200 000
    expect(synthese.tvaCollectee).toBe(2_000_000);
    expect(synthese.tvaNetteDue).toBe(1_200_000);
    expect(synthese.creditReportable).toBe(0);
  });
});

describe("IS et minimum forfaitaire de perception", () => {
  it("cas A : IS 27,5 % sur la base arrondie au millier, trois acomptes sur 75 %", () => {
    const s = is({ totalProduits: 100_000_000, totalCharges: 80_000_500, chiffreAffairesHt: 100_000_000 });
    expect(s.isTheorique).toBe(5_499_725); // 19 999 000 × 27,5 %
    expect(s.minimum.montant).toBe(1_000_000); // 0,5 % = 500 000 < plancher
    expect(s.impotRetenu).toBe("IS");
    expect(s.acomptes).toEqual([1_374_931, 1_374_931, 1_374_931]); // 5 499 725 × 75 % / 3
  });

  it("cas B : société déficitaire, 0,5 % du CA arrondi aux 100 000 inférieurs", () => {
    const s = is({ totalProduits: 500_000_000, totalCharges: 510_000_000, chiffreAffairesHt: 500_099_999 });
    expect(s.isTheorique).toBe(0);
    expect(s.impotExigible).toBe(2_500_000);
    expect(s.impotRetenu).toBe("MINIMUM");
    expect(s.acomptes).toEqual([625_000, 625_000, 625_000]);
  });

  it("cas C : plancher selon le régime (réel normal 1 000 000, simplifié 300 000)", () => {
    expect(is({ chiffreAffairesHt: 40_000_000 }).impotExigible).toBe(1_000_000);
    expect(is({ chiffreAffairesHt: 40_000_000, regimeImposition: "REEL_SIMPLIFIE" }).impotExigible).toBe(300_000);
  });

  it("cas D : station-service, le minimum seul quel que soit le CA", () => {
    expect(is({ chiffreAffairesHt: 2_000_000_000, activite: "STATION_SERVICE_GAZ" }).impotExigible).toBe(1_000_000);
  });
});

describe("Paie du Burkina Faso", () => {
  it("cas A : 300 000 de brut, 2 charges", () => {
    const { synthese, detail } = bf.paie(paieA);
    expect(synthese.totalRetenueSalariale).toBe(16_500); // 5,5 %
    expect(synthese.totalChargePatronale).toBe(48_000); // 8,5 + 6 + 1,5 %
    // 300 000 − 16 000 (retraite ≤ 8 % de la base) − 50 000 (25 %) − 56 700 − 14 175 = 163 125 → 163 100
    expect(detail.revenuImposable).toBe(163_100);
    // (2 420 + 4 170 + 6 280 + 7 930,4) × 90 %
    expect(synthese.totalImpotsSalarie).toBe(18_720);
    expect(synthese.impotsEmployeur).toEqual([{ code: "TPA", libelle: "Taxe patronale et d'apprentissage", base: 300_000, montant: 9_000 }]);
    expect(synthese.netAPayer).toBe(264_780);
    expect(synthese.coutTotalEmployeur).toBe(357_000);
  });

  it("cas B : cadre à 1 500 000, plafond CNSS et plafonds des indemnités", () => {
    const { synthese, detail } = bf.paie({
      salaireBrut: 1_500_000, salaireBase: 1_000_000, indemniteLogement: 100_000, indemniteFonction: 60_000, indemniteTransport: 40_000,
      categorieSuperieure: true, dateEffet: date,
    });
    expect(synthese.totalRetenueSalariale).toBe(44_000); // 800 000 × 5,5 %
    expect(synthese.totalChargePatronale).toBe(128_000);
    expect(detail.franchises).toBe(155_000); // 75 000 + 50 000 + 30 000
    expect(detail.revenuImposable).toBe(1_101_000); // − 44 000 − 200 000 (20 %) − 155 000
    expect(synthese.totalImpotsSalarie).toBe(252_180);
    expect(synthese.netAPayer).toBe(1_203_820);
    expect(synthese.coutTotalEmployeur).toBe(1_673_000);
  });

  it("cas C : petit salaire de 50 000", () => {
    const { synthese, detail } = bf.paie({ salaireBrut: 50_000, salaireBase: 50_000, dateEffet: date });
    expect(detail.revenuImposable).toBe(34_700); // 50 000 − 2 750 − 12 500
    expect(synthese.totalImpotsSalarie).toBe(569); // 4 700 × 12,1 %
    expect(synthese.netAPayer).toBe(46_681);
    expect(synthese.coutTotalEmployeur).toBe(59_500);
  });

  it("réduction pour charges de famille plafonnée à 14 % dès 4 charges", () => {
    expect(bf.paie({ ...paieA, nombreChargesFamille: 0 }).synthese.totalImpotsSalarie).toBe(20_800);
    expect(bf.paie({ ...paieA, nombreChargesFamille: 1 }).synthese.totalImpotsSalarie).toBe(19_136);
    expect(bf.paie({ ...paieA, nombreChargesFamille: 4 }).synthese.totalImpotsSalarie).toBe(17_888);
    expect(bf.paie({ ...paieA, nombreChargesFamille: 7 }).synthese.totalImpotsSalarie).toBe(17_888);
  });

  it("employeur exonéré de TPA", () => {
    expect(bf.paie({ ...paieA, exonereTaxePatronale: true }).synthese.totalImpotsEmployeur).toBe(0);
  });

  it("refuse sans salaire de base, ou si les indemnités dépassent le brut", () => {
    expect(() => bf.paie({ salaireBrut: 300_000, dateEffet: date })).toThrow(ParametreIndisponible);
    expect(() => bf.paie({ ...paieA, indemniteLogement: 200_000 })).toThrow(ParametreIndisponible);
    expect(() => bf.paie({ ...paieA, nombreChargesFamille: 1.5 })).toThrow(ParametreIndisponible);
  });
});
