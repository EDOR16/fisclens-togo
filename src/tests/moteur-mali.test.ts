/**
 * Moteur du Mali (en préparation). Les montants attendus sont calculés à la main à
 * partir du CGI publié par la DGI (à jour du 02/08/2017) et du tableau du CLEISS au
 * 01/01/2025 : ils vérifient le code, pas la validité des taux, qui reste à
 * confirmer par un professionnel malien.
 */
import { describe, it, expect } from "vitest";
import { MOTEURS, MOTEURS_EN_PREPARATION, moteurFiscal, tauxSalariaux } from "@/lib/fiscal/moteur";
import { ParametreIndisponible, controlerParametres, parametre } from "@/lib/pays/parametres";

const ml = MOTEURS_EN_PREPARATION.ML;
const date = "2026-06-30";

const is = (o: Partial<Parameters<typeof ml.impotSocietes>[0]>) =>
  ml.impotSocietes({ totalProduits: 0, totalCharges: 0, chiffreAffairesHt: 0, dateEffet: date, ...o }).synthese;

// Cas A : 300 000 de brut, marié, deux enfants, accident du travail 1 %.
const paieA = { salaireBrut: 300_000, marie: true, nombreChargesFamille: 2, tauxRisquesProfessionnels: 0.01, dateEffet: date };

describe("Mali : statut", () => {
  it("n'est pas servi : aucun calcul tant que les taux ne sont pas validés", () => {
    expect(MOTEURS).not.toHaveProperty("ML");
    expect(() => moteurFiscal("ML")).toThrow();
    expect(() => parametre("ML", "IS_TAUX", date)).toThrow(ParametreIndisponible);
  });

  it("paramètres cohérents, à partir du 01/01/2026 seulement", () => {
    expect(controlerParametres()).toEqual([]);
    expect(() => ml.tva({ ventesTaxablesHt: 1, tvaDeductibleImmobilisations: 0, tvaDeductibleBiensServices: 0, dateEffet: "2025-12-31" })).toThrow(ParametreIndisponible);
  });

  it("taux salariaux : vieillesse 3,6 %, avec l'AMO 6,66 %", () => {
    const t = tauxSalariaux(ml, date);
    expect(t.principal).toBe(0.036);
    expect(t.total).toBeCloseTo(0.0666, 10);
  });
});

describe("TVA du Mali", () => {
  it("18 % et 5 %", () => {
    const { synthese } = ml.tva({ ventesTaxablesHt: 10_000_000, ventesTauxReduitHt: 2_000_000, tvaDeductibleImmobilisations: 200_000, tvaDeductibleBiensServices: 500_000, dateEffet: date });
    expect(synthese.tvaCollectee).toBe(1_900_000);
    expect(synthese.tvaNetteDue).toBe(1_200_000);
  });
});

describe("IS et minimum forfaitaire", () => {
  it("cas A : IS 30 % sur la base arrondie au millier, acomptes du quart", () => {
    const s = is({ totalProduits: 200_000_000, totalCharges: 180_000_700, chiffreAffairesHt: 150_000_500 });
    expect(s.isTheorique).toBe(5_999_700); // 19 999 000 × 30 %
    expect(s.minimum.montant).toBe(1_500_000); // 1 % de 150 000 000
    expect(s.impotRetenu).toBe("IS");
    expect(s.acomptes).toEqual([1_499_925, 1_499_925, 1_499_925]);
  });

  it("cas B : déficit, 1 % du CA arrondi au millier inférieur", () => {
    const s = is({ totalProduits: 250_000_000, totalCharges: 260_000_000, chiffreAffairesHt: 250_400_999 });
    expect(s.impotExigible).toBe(2_504_000);
    expect(s.impotRetenu).toBe("MINIMUM");
    expect(s.acomptes).toEqual([626_000, 626_000, 626_000]);
  });
});

describe("Paie du Mali", () => {
  it("cas A : 300 000, marié, deux enfants", () => {
    const { synthese, detail } = ml.paie(paieA);
    expect(synthese.totalRetenueSalariale).toBe(19_980); // 3,6 % + 3,06 %
    expect(synthese.totalChargePatronale).toBe(53_700); // 5,4 + 3,5 + 8 + 1 %
    expect(detail.revenuAnnuel).toBe(3_470_400); // (300 000 − 10 800) × 12
    expect(detail.impotBrutAnnuel).toBeCloseTo(685_863.61, 2);
    // (685 863,61 × 85 % − 2 % × 3 470 400) / 12
    expect(synthese.totalImpotsSalarie).toBe(42_798);
    expect(synthese.totalImpotsEmployeur).toBe(25_500); // 3,5 + 2 + 2 + 1 %
    expect(synthese.netAPayer).toBe(237_222);
    expect(synthese.coutTotalEmployeur).toBe(379_200);
  });

  it("cas B : SMIG de 40 000, le taux réel est sous les deux points", () => {
    const { synthese, detail } = ml.paie({ salaireBrut: 40_000, tauxRisquesProfessionnels: 0.02, dateEffet: date });
    expect(detail.impotBrutAnnuel).toBeCloseTo(6_636, 6); // 5 % de 132 720
    expect(synthese.totalImpotsSalarie).toBe(0);
    expect(synthese.netAPayer).toBe(37_336);
    expect(synthese.coutTotalEmployeur).toBe(50_960);
  });

  it("cas C : 1 000 000 et 200 000 d'avantages en nature retenus pour moitié", () => {
    const { synthese, detail } = ml.paie({ salaireBrut: 1_000_000, avantagesEnNature: 200_000, tauxRisquesProfessionnels: 0.04, dateEffet: date });
    expect(synthese.totalRetenueSalariale).toBe(79_920); // cotisations sur 1 200 000, sans plafond
    expect(detail.brutImposable).toBe(1_100_000);
    expect(detail.revenuAnnuel).toBe(12_681_600); // (1 100 000 − 43 200) × 12
    expect(synthese.totalImpotsSalarie).toBe(319_913); // (4 092 583,81 − 253 632) / 12
    expect(synthese.netAPayer).toBe(600_167);
    expect(synthese.totalChargePatronale).toBe(250_800);
    expect(synthese.totalImpotsEmployeur).toBe(102_000);
    expect(synthese.coutTotalEmployeur).toBe(1_552_800);
  });

  it("réduction pour enfants limitée à dix", () => {
    expect(ml.paie({ ...paieA, nombreChargesFamille: 10 }).synthese.totalImpotsSalarie).toBe(31_367);
    expect(ml.paie({ ...paieA, nombreChargesFamille: 12 }).synthese.totalImpotsSalarie).toBe(31_367);
  });

  it("employeur exonéré des taxes sur salaires", () => {
    expect(ml.paie({ ...paieA, exonereTaxePatronale: true }).synthese.totalImpotsEmployeur).toBe(0);
  });

  it("refuse sans taux d'accident du travail, hors de 1 à 4 %, ou avec un nombre d'enfants invalide", () => {
    expect(() => ml.paie({ salaireBrut: 300_000, dateEffet: date })).toThrow(ParametreIndisponible);
    expect(() => ml.paie({ ...paieA, tauxRisquesProfessionnels: 0.05 })).toThrow(ParametreIndisponible);
    expect(() => ml.paie({ ...paieA, nombreChargesFamille: 1.5 })).toThrow(ParametreIndisponible);
  });
});
