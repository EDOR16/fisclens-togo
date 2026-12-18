/**
 * Moteur de la Côte d'Ivoire (en préparation). Les montants attendus sont calculés
 * à la main à partir du CGI 2026 et du document « Recouvrement » de la CNPS : ils
 * vérifient le code, pas la validité des taux, qui reste à confirmer par un
 * professionnel ivoirien.
 */
import { describe, it, expect } from "vitest";
import { MOTEURS, MOTEURS_EN_PREPARATION, moteurFiscal, tauxSalariaux } from "@/lib/fiscal/moteur";
import { partsCoteDIvoire } from "@/lib/fiscal/moteurs/cote-divoire";
import { ParametreIndisponible, controlerParametres, parametre } from "@/lib/pays/parametres";

const ci = MOTEURS_EN_PREPARATION.CI;
const date = "2026-06-30";

describe("Côte d'Ivoire : statut", () => {
  it("n'est pas servie : aucun calcul tant que les taux ne sont pas validés", () => {
    expect(MOTEURS).not.toHaveProperty("CI");
    expect(() => moteurFiscal("CI")).toThrow();
    expect(() => parametre("CI", "IS_TAUX", date)).toThrow(ParametreIndisponible);
  });

  it("paramètres cohérents, à partir du 01/01/2026 seulement", () => {
    expect(controlerParametres()).toEqual([]);
    expect(() => ci.tva({ ventesTaxablesHt: 1, tvaDeductibleImmobilisations: 0, tvaDeductibleBiensServices: 0, dateEffet: "2025-12-31" })).toThrow(ParametreIndisponible);
  });

  it("taux salariaux : retraite 6,3 % (aucune autre branche à la charge du salarié)", () => {
    expect(tauxSalariaux(ci, date)).toEqual({ principal: 0.063, total: 0.063 });
  });
});

describe("TVA de la Côte d'Ivoire", () => {
  it("18 % et taux réduit de 9 %", () => {
    const { synthese } = ci.tva({
      ventesTaxablesHt: 10_000_000,
      ventesTauxReduitHt: 2_000_000,
      tvaDeductibleImmobilisations: 500_000,
      tvaDeductibleBiensServices: 700_000,
      dateEffet: date,
    });
    expect(synthese.tauxNormal).toBe(18);
    expect(synthese.tvaCollectee).toBe(1_800_000 + 180_000);
    expect(synthese.tvaNetteDue).toBe(780_000);
  });

  it("le Togo et le Bénin refusent des ventes au taux réduit au lieu de les ignorer", () => {
    const e = { ventesTaxablesHt: 1_000, ventesTauxReduitHt: 1_000, tvaDeductibleImmobilisations: 0, tvaDeductibleBiensServices: 0, dateEffet: date };
    expect(() => MOTEURS.TG.tva(e)).toThrow(ParametreIndisponible);
    expect(() => MOTEURS_EN_PREPARATION.BJ.tva(e)).toThrow(ParametreIndisponible);
  });
});

describe("BIC et IMF de la Côte d'Ivoire", () => {
  const is = (x: Partial<Parameters<typeof ci.impotSocietes>[0]>) =>
    ci.impotSocietes({ chiffreAffairesHt: 0, totalProduits: 0, totalCharges: 0, dateEffet: "2026-12-31", ...x }).synthese;

  it("A : bénéfice 20 M → BIC 25 % = 5 M, au-dessus de l'IMF (3 M), trois fractions", () => {
    const s = is({ totalProduits: 100_000_000, totalCharges: 80_000_000, chiffreAffairesTtc: 118_000_000 });
    expect(s.isTheorique).toBe(5_000_000);
    expect(s.minimum).toEqual({ code: "IMF", libelle: "Impôt minimum forfaitaire", montant: 3_000_000 });
    expect(s.impotRetenu).toBe("IS");
    expect(s.acomptes).toEqual([1_666_666, 1_666_666, 1_666_668]);
  });

  it("B : perte, CA TTC 590 M → 0,5 % = 2,95 M, relevé au minimum de 3 M", () => {
    const s = is({ totalProduits: 500_000_000, totalCharges: 520_000_000, chiffreAffairesTtc: 590_000_000 });
    expect(s.resultatFiscal).toBe(0);
    expect(s.impotRetenu).toBe("MINIMUM");
    expect(s.impotExigible).toBe(3_000_000);
    expect(s.acomptes).toEqual([1_000_000, 1_000_000, 1_000_000]);
  });

  it("C : CA TTC 10 Md → 50 M, plafonné à 35 M", () => {
    const s = is({ totalProduits: 60_000_000, totalCharges: 50_000_000, chiffreAffairesTtc: 10_000_000_000 });
    expect(s.isTheorique).toBe(2_500_000);
    expect(s.impotExigible).toBe(35_000_000);
  });

  it("D : télécoms 30 %, bénéfice arrondi à la centaine inférieure", () => {
    const s = is({ totalProduits: 12_345_678, totalCharges: 0, chiffreAffairesTtc: 200_000_000, activite: "TELECOMS_TIC" });
    expect(s.tauxIs).toBe(30);
    expect(s.isTheorique).toBe(3_703_680); // 12 345 600 × 30 %
    expect(s.impotRetenu).toBe("IS");
  });

  it("E : banque, IMF 0,15 % de 5 Md = 7,5 M", () => {
    expect(is({ chiffreAffairesTtc: 5_000_000_000, activite: "BANQUE_ASSURANCE" }).impotExigible).toBe(7_500_000);
  });

  it("F : station-service, 0,10 % de 300 M = 300 000, relevé au minimum de 500 000", () => {
    expect(is({ chiffreAffairesTtc: 300_000_000, activite: "STATION_SERVICE_GAZ" }).impotExigible).toBe(500_000);
  });

  it("refuse de calculer sans chiffre d'affaires TTC", () => {
    expect(() => is({ totalProduits: 1 })).toThrow(ParametreIndisponible);
  });
});

describe("parts pour la RICF (art. 120)", () => {
  it.each([
    ["CELIBATAIRE", 0, 0, 1],
    ["VEUF", 0, 0, 1],
    ["MARIE", 0, 0, 2],
    ["CELIBATAIRE", 1, 0, 2],
    ["MARIE", 1, 0, 2.5],
    ["VEUF", 1, 0, 2.5],
    ["DIVORCE", 2, 0, 2.5],
    ["CELIBATAIRE", 4, 0, 3.5],
    ["MARIE", 3, 1, 4],
    ["MARIE", 8, 0, 5],
  ] as const)("%s, %i enfant(s) dont %i infirme(s) → %d", (situation, enfants, infirmes, parts) => {
    expect(partsCoteDIvoire(situation, enfants, infirmes)).toBe(parts);
  });
});

describe("paie de la Côte d'Ivoire", () => {
  const ligne = (s: { cotisations: { code: string; montantSalarial: number; montantPatronal: number }[] }, code: string) =>
    s.cotisations.find((l) => l.code === code);

  it("A : 400 000, 1 part, AT 2 %, personnel local", () => {
    const { synthese: s } = ci.paie({ salaireBrut: 400_000, tauxRisquesProfessionnels: 0.02, dateEffet: date });
    expect(ligne(s, "CNPS_RETRAITE")).toMatchObject({ montantSalarial: 25_200, montantPatronal: 30_800 });
    expect(ligne(s, "CNPS_PF")?.montantPatronal).toBe(3_500); // plafond 70 000
    expect(ligne(s, "CNPS_AM")?.montantPatronal).toBe(525);
    expect(ligne(s, "CNPS_AT")?.montantPatronal).toBe(1_400);
    expect(s.impots[0].montant).toBe(60_000); // 26 400 + 33 600
    expect(s.impotsEmployeur.map((l) => [l.code, l.montant])).toEqual([["CN", 4_800], ["TA", 1_600], ["FPC", 4_800]]);
    expect(s.totalChargePatronale).toBe(36_225);
    expect(s.netAPayer).toBe(314_800);
    expect(s.coutTotalEmployeur).toBe(447_425);
  });

  it("B : 1 200 000, marié deux enfants (3 parts), expatrié, AT 3 %", () => {
    const { synthese: s, detail } = ci.paie({
      salaireBrut: 1_200_000, nombreParts: partsCoteDIvoire("MARIE", 2), personnelExpatrie: true, tauxRisquesProfessionnels: 0.03, dateEffet: date,
    });
    expect(detail).toMatchObject({ impotBrut: 240_000, ricf: 22_000 });
    expect(s.totalImpotsSalarie).toBe(218_000);
    expect(s.impotsEmployeur.map((l) => [l.code, l.montant])).toEqual([["CE", 110_400], ["CN", 14_400], ["TA", 4_800], ["FPC", 14_400]]);
    expect(s.totalImpotsEmployeur).toBe(144_000);
    expect(s.netAPayer).toBe(906_400);
    expect(s.coutTotalEmployeur).toBe(1_442_525);
  });

  it("C : 4 000 000, 1,5 part, premier emploi (sans CN), AT 5 % : retraite plafonnée", () => {
    const { synthese: s } = ci.paie({
      salaireBrut: 4_000_000, nombreParts: 1.5, exonereTaxePatronale: true, tauxRisquesProfessionnels: 0.05, dateEffet: date,
    });
    expect(ligne(s, "CNPS_RETRAITE")).toMatchObject({ montantSalarial: 212_625, montantPatronal: 259_875 }); // 3 375 000
    expect(s.totalImpotsSalarie).toBe(970_500); // 976 000 − 5 500
    expect(s.impotsEmployeur.map((l) => l.code)).toEqual(["TA", "FPC"]);
    expect(s.totalChargePatronale).toBe(267_400);
    expect(s.netAPayer).toBe(2_816_875);
  });

  it("D : 60 000, sous le SMIG : cotisations sur le plancher de 75 000, pas d'ITS", () => {
    const { synthese: s } = ci.paie({ salaireBrut: 60_000, tauxRisquesProfessionnels: 0.02, dateEffet: date });
    expect(ligne(s, "CNPS_RETRAITE")?.montantSalarial).toBe(4_725);
    expect(s.totalImpotsSalarie).toBe(0);
    expect(s.netAPayer).toBe(55_275);
  });

  it("refuse un taux AT hors 2–5 %, un nombre de parts invalide, ou l'absence de taux AT", () => {
    expect(() => ci.paie({ salaireBrut: 1, tauxRisquesProfessionnels: 0.06, dateEffet: date })).toThrow(ParametreIndisponible);
    expect(() => ci.paie({ salaireBrut: 1, dateEffet: date })).toThrow(ParametreIndisponible);
    expect(() => ci.paie({ salaireBrut: 1, tauxRisquesProfessionnels: 0.02, nombreParts: 5.5, dateEffet: date })).toThrow(ParametreIndisponible);
    expect(() => ci.paie({ salaireBrut: 1, tauxRisquesProfessionnels: 0.02, nombreParts: 1.25, dateEffet: date })).toThrow(ParametreIndisponible);
  });
});
