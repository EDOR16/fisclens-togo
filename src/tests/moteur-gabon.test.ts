/**
 * Moteur du Gabon (en préparation). Les montants attendus sont calculés à la main à
 * partir du CGI 2025 de la DGI, des lois de finances 2026 et du tableau du CLEISS au
 * 01/01/2026 : ils vérifient le code, pas la validité des taux, qui reste à confirmer
 * par un professionnel gabonais.
 */
import { describe, it, expect } from "vitest";
import { MOTEURS, MOTEURS_EN_PREPARATION, moteurFiscal, tauxSalariaux } from "@/lib/fiscal/moteur";
import { ParametreIndisponible, controlerParametres, parametre } from "@/lib/pays/parametres";

const ga = MOTEURS_EN_PREPARATION.GA;
const date = "2026-06-30";
const is = (o: Partial<Parameters<typeof ga.impotSocietes>[0]>) =>
  ga.impotSocietes({ totalProduits: 0, totalCharges: 0, chiffreAffairesHt: 0, dateEffet: date, ...o }).synthese;
const ligne = (s: { impots: { code: string; montant: number }[] }, code: string) => s.impots.find((l) => l.code === code)?.montant;
const parts = (o: object) => (ga.paie({ salaireBrut: 400_000, dateEffet: date, ...o }).detail as { parts: number }).parts;

describe("Gabon : statut", () => {
  it("n'est pas servi : aucun calcul tant que les taux ne sont pas validés", () => {
    expect(MOTEURS).not.toHaveProperty("GA");
    expect(() => moteurFiscal("GA")).toThrow();
    expect(() => parametre("GA", "IS_TAUX", date)).toThrow(ParametreIndisponible);
  });

  it("paramètres cohérents, à partir du 01/01/2026 seulement", () => {
    expect(controlerParametres()).toEqual([]);
    expect(() => ga.tva({ ventesTaxablesHt: 1, tvaDeductibleImmobilisations: 0, tvaDeductibleBiensServices: 0, dateEffet: "2025-12-31" })).toThrow(ParametreIndisponible);
  });

  it("taux salariaux : pension 5 %, assurance maladie 2 %", () => {
    expect(tauxSalariaux(ga, date)).toEqual({ principal: 0.05, total: 0.07 });
  });
});

describe("TVA du Gabon", () => {
  it("18 % et 10 %", () => {
    const { synthese } = ga.tva({ ventesTaxablesHt: 10_000_000, ventesTauxReduitHt: 2_000_000, tvaDeductibleImmobilisations: 100_000, tvaDeductibleBiensServices: 500_000, dateEffet: date });
    expect(synthese.tauxNormal).toBe(18);
    expect(synthese.tvaCollectee).toBe(2_000_000);
    expect(synthese.tvaNetteDue).toBe(1_400_000);
  });
});

describe("IS et impôt minimum forfaitaire", () => {
  it("cas A : 30 %, acomptes du quart et du tiers", () => {
    const s = is({ totalProduits: 200_000_000, totalCharges: 180_000_700, chiffreAffairesHt: 150_000_000 });
    expect(s.isTheorique).toBe(5_999_700);
    expect(s.minimum.montant).toBe(1_500_000);
    expect(s.acomptes).toEqual([1_499_925, 1_999_900]);
  });

  it("cas B : perte et petit CA, minimum de perception de 500 000", () => {
    const s = is({ totalProduits: 30_000_000, totalCharges: 35_000_000, chiffreAffairesHt: 30_000_000 });
    expect(s.impotRetenu).toBe("MINIMUM");
    expect(s.impotExigible).toBe(500_000);
    expect(s.acomptes).toEqual([125_000, 166_667]);
  });

  it("cas C : perte, 1 % du CA arrondi au millier", () => {
    expect(is({ totalProduits: 90_000_000, totalCharges: 95_000_000, chiffreAffairesHt: 100_000_500 }).impotExigible).toBe(1_000_000);
  });
});

describe("Paie du Gabon", () => {
  it("cas A : 400 000, célibataire", () => {
    const { synthese, detail } = ga.paie({ salaireBrut: 400_000, dateEffet: date });
    expect(synthese.totalRetenueSalariale).toBe(28_000);
    expect(ligne(synthese, "TCS")).toBe(11_100); // (372 000 − 150 000) × 5 %
    expect((detail as { revenuAnnuel: number }).revenuAnnuel).toBe(3_464_000);
    expect(ligne(synthese, "IRPP")).toBe(17_800); // 15 % × 3 464 000 − 306 000 = 213 600 par an
    expect(synthese.netAPayer).toBe(343_100);
    expect(synthese.totalChargePatronale).toBe(88_400);
    expect(synthese.totalImpotsEmployeur).toBe(8_000);
    expect(synthese.coutTotalEmployeur).toBe(496_400);
  });

  it("Fonds national de l'habitat : 3 % après la LFR du 17/07/2026", () => {
    expect(ga.paie({ salaireBrut: 400_000, dateEffet: "2026-07-16" }).synthese.totalImpotsEmployeur).toBe(8_000);
    expect(ga.paie({ salaireBrut: 400_000, dateEffet: "2026-07-17" }).synthese.totalImpotsEmployeur).toBe(12_000);
  });

  it("cas B : 2 000 000, marié, 2 enfants (3 parts), plafonds", () => {
    const { synthese } = ga.paie({ salaireBrut: 2_000_000, marie: true, nombreChargesFamille: 2, dateEffet: date });
    expect(synthese.totalRetenueSalariale).toBe(115_000); // 75 000 + 40 000
    expect(ligne(synthese, "TCS")).toBe(86_750);
    expect(ligne(synthese, "IRPP")).toBe(173_646); // 2 083 750 par an
    expect(synthese.netAPayer).toBe(1_624_604);
    expect(synthese.totalChargePatronale).toBe(352_000);
    expect(synthese.totalImpotsEmployeur).toBe(30_000);
    expect(synthese.coutTotalEmployeur).toBe(2_382_000);
  });

  it("cas C : 150 000, sous le barème et la franchise de TCS", () => {
    const { synthese } = ga.paie({ salaireBrut: 150_000, dateEffet: date });
    expect(synthese.totalImpotsSalarie).toBe(0);
    expect(synthese.netAPayer).toBe(139_500);
    expect(synthese.coutTotalEmployeur).toBe(186_150);
  });

  it("nombre de parts de l'art. 170", () => {
    expect(parts({})).toBe(1);
    expect(parts({ nombreChargesFamille: 1 })).toBe(2);
    expect(parts({ nombreChargesFamille: 2 })).toBe(2.5);
    expect(parts({ marie: true })).toBe(2);
    expect(parts({ marie: true, nombreChargesFamille: 3 })).toBe(3.5);
    expect(parts({ marie: true, nombreChargesFamille: 8 })).toBe(5);
    expect(parts({ nombreParts: 1.5 })).toBe(1.5);
  });
});
