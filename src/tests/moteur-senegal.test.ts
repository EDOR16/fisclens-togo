/**
 * Moteur du Sénégal (en préparation). Les montants attendus sont calculés à la main
 * à partir du CGI annoté (octobre 2025), de la LFR 2026 et du tableau du CLEISS :
 * ils vérifient le code, pas la validité des taux, qui reste à confirmer par un
 * professionnel sénégalais.
 */
import { describe, it, expect } from "vitest";
import { MOTEURS, MOTEURS_EN_PREPARATION, moteurFiscal, tauxSalariaux } from "@/lib/fiscal/moteur";
import { partsSenegal } from "@/lib/fiscal/moteurs/senegal";
import { ParametreIndisponible, controlerParametres, parametre } from "@/lib/pays/parametres";

const sn = MOTEURS_EN_PREPARATION.SN;
const date = "2026-06-30";

describe("Sénégal : statut", () => {
  it("n'est pas servi : aucun calcul tant que les taux ne sont pas validés", () => {
    expect(MOTEURS).not.toHaveProperty("SN");
    expect(() => moteurFiscal("SN")).toThrow();
    expect(() => parametre("SN", "IS_TAUX", date)).toThrow(ParametreIndisponible);
  });

  it("paramètres cohérents, à partir du 01/01/2026 seulement", () => {
    expect(controlerParametres()).toEqual([]);
    expect(() => sn.tva({ ventesTaxablesHt: 1, tvaDeductibleImmobilisations: 0, tvaDeductibleBiensServices: 0, dateEffet: "2025-12-31" })).toThrow(ParametreIndisponible);
  });

  it("taux salariaux : IPRES régime général 5,6 %", () => {
    expect(tauxSalariaux(sn, date)).toEqual({ principal: 0.056, total: 0.056 });
  });
});

describe("TVA du Sénégal", () => {
  it("18 % et 10 %, prorata arrondi à l'excès à la deuxième décimale", () => {
    const { synthese } = sn.tva({
      ventesTaxablesHt: 10_000_000,
      ventesTauxReduitHt: 2_000_000,
      tvaDeductibleImmobilisations: 300_000,
      tvaDeductibleBiensServices: 700_000,
      prorataDeductionPct: 72.121,
      dateEffet: date,
    });
    expect(synthese.tvaCollectee).toBe(2_000_000);
    expect(synthese.prorataApplique).toBe(72.13);
    expect(synthese.tvaDeductibleApresProrata).toBe(721_300);
    expect(synthese.tvaNetteDue).toBe(1_278_700);
  });
});

describe("IS et IMF du Sénégal", () => {
  const is = (x: Partial<Parameters<typeof sn.impotSocietes>[0]>) =>
    sn.impotSocietes({ chiffreAffairesHt: 0, totalProduits: 0, totalCharges: 0, dateEffet: date, ...x }).synthese;

  it("A : bénéfice 20 M → IS 30 % = 6 M ; acomptes de l'année suivante 2 × 2 M", () => {
    const s = is({ totalProduits: 100_000_000, totalCharges: 80_000_000, chiffreAffairesHt: 100_000_000 });
    expect(s.isTheorique).toBe(6_000_000);
    expect(s.minimum.montant).toBe(500_000);
    expect(s.impotRetenu).toBe("IS");
    expect(s.acomptes).toEqual([2_000_000, 2_000_000]);
  });

  it("B : avant le 19/11/2026, IMF plafonné à 5 M, sans minimum", () => {
    expect(is({ chiffreAffairesHt: 2_000_000_000 }).impotExigible).toBe(5_000_000);
    expect(is({ chiffreAffairesHt: 10_000_000 }).impotExigible).toBe(50_000);
  });

  it("C : depuis la LFR 2026, bornes selon le service de rattachement", () => {
    const fin = { dateEffet: "2026-12-31" };
    expect(is({ ...fin, chiffreAffairesHt: 30_000_000, serviceFiscal: "AUTRES" }).impotExigible).toBe(250_000);
    expect(is({ ...fin, chiffreAffairesHt: 30_000_000, serviceFiscal: "MOYENNES_ENTREPRISES" }).impotExigible).toBe(500_000);
    expect(is({ ...fin, chiffreAffairesHt: 3_000_000_000, serviceFiscal: "GRANDES_ENTREPRISES" }).impotExigible).toBe(10_000_000);
    expect(() => is({ ...fin, chiffreAffairesHt: 30_000_000 })).toThrow(ParametreIndisponible);
  });

  it("D : bénéfice arrondi au millier inférieur, acomptes à la centaine inférieure", () => {
    const s = is({ dateEffet: "2026-12-31", totalProduits: 12_345_678, chiffreAffairesHt: 100_000_000, serviceFiscal: "GRANDES_ENTREPRISES" });
    expect(s.isTheorique).toBe(3_703_500); // 12 345 000 × 30 %
    expect(s.minimum.montant).toBe(1_000_000);
    expect(s.acomptes).toEqual([1_234_500, 1_234_500]);
  });
});

describe("parts (art. 174)", () => {
  it.each([
    ["CELIBATAIRE", 0, false, 1],
    ["VEUF", 0, false, 1],
    ["MARIE", 0, false, 1.5],
    ["MARIE", 0, true, 2],
    ["CELIBATAIRE", 1, false, 1.5],
    ["MARIE", 1, false, 2],
    ["VEUF", 1, false, 2],
    ["DIVORCE", 4, false, 3],
    ["MARIE", 3, true, 3.5],
    ["MARIE", 10, true, 5],
  ] as const)("%s, %i enfant(s), conjoint sans revenu : %s → %d", (situation, enfants, conjoint, parts) => {
    expect(partsSenegal(situation, enfants, conjoint)).toBe(parts);
  });
});

describe("paie du Sénégal", () => {
  const ligne = (s: { cotisations: { code: string; montantSalarial: number; montantPatronal: number }[] }, code: string) =>
    s.cotisations.find((l) => l.code === code);

  it("A : 400 000, célibataire (1 part), AT 1 %", () => {
    const { synthese: s, detail } = sn.paie({ salaireBrut: 400_000, tauxRisquesProfessionnels: 0.01, dateEffet: date });
    expect(ligne(s, "IPRES_RG")).toMatchObject({ montantSalarial: 22_400, montantPatronal: 33_600 });
    expect(ligne(s, "CSS_PF")?.montantPatronal).toBe(4_410); // plafond 63 000
    expect(ligne(s, "CSS_AT")?.montantPatronal).toBe(630);
    expect(detail).toMatchObject({ abattement: 900_000, revenuImposable: 3_900_000, impotBrut: 894_000, reduction: 0 });
    expect(s.impots.map((l) => [l.code, l.montant])).toEqual([["IR", 74_500], ["TRIMF", 1_000]]);
    expect(s.impotsEmployeur.map((l) => [l.code, l.montant])).toEqual([["CFCE", 12_000]]);
    expect(s.netAPayer).toBe(302_100);
    expect(s.coutTotalEmployeur).toBe(450_640);
  });

  it("B : 1 000 000, cadre, marié deux enfants, conjoint sans revenu (3 parts), AT 3 %", () => {
    const { synthese: s, detail } = sn.paie({
      salaireBrut: 1_000_000, regimeCadre: true, conjointSansRevenu: true, nombreParts: partsSenegal("MARIE", 2, true), tauxRisquesProfessionnels: 0.03, dateEffet: date,
    });
    expect(ligne(s, "IPRES_RG")).toMatchObject({ montantSalarial: 24_192, montantPatronal: 36_288 }); // plafond 432 000
    expect(ligne(s, "IPRES_RCC")).toMatchObject({ montantSalarial: 13_632, montantPatronal: 20_448 }); // 568 000
    expect(detail).toMatchObject({ revenuImposable: 11_100_000, impotBrut: 3_471_000, reduction: 867_750 });
    expect(s.impots.map((l) => [l.code, l.montant])).toEqual([["IR", 216_938], ["TRIMF", 6_000]]);
    expect(s.totalChargePatronale).toBe(63_036);
    expect(s.netAPayer).toBe(739_238);
    expect(s.coutTotalEmployeur).toBe(1_093_036);
  });

  it("C : 150 000, 1,5 part : la réduction minimale (100 000) s'applique ; exonéré de CFCE", () => {
    const { synthese: s, detail } = sn.paie({ salaireBrut: 150_000, nombreParts: 1.5, exonereTaxePatronale: true, tauxRisquesProfessionnels: 0.05, dateEffet: date });
    expect(detail).toMatchObject({ revenuImposable: 1_260_000, impotBrut: 126_000, reduction: 100_000, irAnnuel: 26_000 });
    expect(s.impots.map((l) => [l.code, l.montant])).toEqual([["IR", 2_167], ["TRIMF", 400]]);
    expect(s.impotsEmployeur).toEqual([]);
    expect(s.netAPayer).toBe(139_033);
    expect(s.coutTotalEmployeur).toBe(170_160);
  });

  it("D : 70 000 : revenu imposable sous 630 000, pas d'IR, TRIMF 300", () => {
    const { synthese: s } = sn.paie({ salaireBrut: 70_000, tauxRisquesProfessionnels: 0.01, dateEffet: date });
    expect(s.impots.map((l) => [l.code, l.montant])).toEqual([["IR", 0], ["TRIMF", 300]]);
    expect(s.netAPayer).toBe(65_780);
  });

  it("E : la réduction ne dépasse pas l'impôt (150 000, 5 parts → IR 0)", () => {
    const { synthese: s } = sn.paie({ salaireBrut: 150_000, nombreParts: 5, tauxRisquesProfessionnels: 0.01, dateEffet: date });
    expect(s.impots[0].montant).toBe(0);
  });

  it("refuse un taux AT hors 1–5 %, l'absence de taux AT, ou un nombre de parts invalide", () => {
    expect(() => sn.paie({ salaireBrut: 1, tauxRisquesProfessionnels: 0.06, dateEffet: date })).toThrow(ParametreIndisponible);
    expect(() => sn.paie({ salaireBrut: 1, dateEffet: date })).toThrow(ParametreIndisponible);
    expect(() => sn.paie({ salaireBrut: 1, tauxRisquesProfessionnels: 0.01, nombreParts: 5.5, dateEffet: date })).toThrow(ParametreIndisponible);
  });
});
