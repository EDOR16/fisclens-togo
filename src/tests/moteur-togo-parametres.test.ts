import { describe, it, expect } from "vitest";
import {
  TAUX_SOCIAUX_TOGO,
  calculateTogoIS,
  calculateTogoPayroll,
  calculateTogoTva,
  parametreTogo,
  tauxSociauxTogo,
} from "@/lib/fiscal/togo-rules";
import { tvaMensuelle } from "@/lib/fiscal/tva-report";
import { ParametreIndisponible } from "@/lib/pays/parametres";

// Valeurs attendues écrites à la main : celles que donnait le moteur avant qu'il lise
// les paramètres datés (TVA 18 %, IS 27 %, MFP 1 % min. 20 000, CNSS 4 / 17,5 %, AMU 5 / 5 %).
describe("moteur Togo branché sur les paramètres datés : mêmes résultats qu'avant", () => {
  it("TVA", () => {
    const r = calculateTogoTva({ ventesTaxablesHt: 2_500_000, achatsImmoTva: 90_000, achatsBiensServicesTva: 120_000 });
    expect(r.tauxTva).toBe(18);
    expect(r.tvaCollectee).toBe(450_000);
    expect(r.tvaNetteDue).toBe(240_000);
  });

  it("TVA mensuelle sans compte 443", () => {
    const m = tvaMensuelle([{ mois: "2026-03", accountCode: "701100", debit: 0, credit: 1_000_000 }]);
    expect(m.tvaCollectee).toBe(180_000);
  });

  it("IS et MFP", () => {
    const is = calculateTogoIS({ chiffreAffairesHt: 50_000_000, totalProduits: 50_000_000, totalCharges: 40_000_000 });
    expect(is.tauxIs).toBe(27);
    expect(is.tauxMfp).toBe(1);
    expect(is.isTheorique).toBe(2_700_000);
    expect(is.mfpTheorique).toBe(500_000);
    expect(is.impotRetenu).toBe("IS");
    const petit = calculateTogoIS({ chiffreAffairesHt: 1_000_000, totalProduits: 1_000_000, totalCharges: 1_000_000 });
    expect(petit.mfpTheorique).toBe(20_000);
    expect(petit.impotRetenu).toBe("MFP");
  });

  it("cotisations sociales", () => {
    const p = calculateTogoPayroll({ salaireBrut: 300_000 });
    expect(p.cnssSalariale).toBe(12_000);
    expect(p.amuSalariale).toBe(15_000);
    expect(p.cnssPatronale).toBe(52_500);
    expect(p.amuPatronale).toBe(15_000);
    expect(TAUX_SOCIAUX_TOGO).toEqual({
      CNSS_SALARIALE: 0.04,
      CNSS_PATRONALE: 0.175,
      AMU_SALARIALE: 0.05,
      AMU_PATRONALE: 0.05,
      TOTAL_SALARIAL: 0.09,
      TOTAL_PATRONAL: 0.225,
    });
  });
});

describe("le moteur lit bien les paramètres datés", () => {
  it("refuse une date sans paramètre au lieu d'appliquer un taux au hasard", () => {
    expect(() => parametreTogo("TVA_TAUX_NORMAL", "2019-06-30")).toThrow(ParametreIndisponible);
    expect(() => calculateTogoTva({ ventesTaxablesHt: 1, achatsImmoTva: 0, achatsBiensServicesTva: 0, dateEffet: "2019-06-30" })).toThrow(ParametreIndisponible);
    expect(() => calculateTogoIS({ chiffreAffairesHt: 1, totalProduits: 1, totalCharges: 0, dateEffet: "2019-06-30" })).toThrow(ParametreIndisponible);
    expect(() => tauxSociauxTogo("2019-06-30")).toThrow(ParametreIndisponible);
  });

  it("applique la valeur en vigueur à la date demandée", () => {
    expect(parametreTogo("IS_TAUX", "2026-12-31")).toBe(0.27);
    expect(calculateTogoPayroll({ salaireBrut: 100_000, dateEffet: "2025-01-15" }).cnssSalariale).toBe(4_000);
  });
});

// Barèmes et retenues (phase 2, deuxième partie) : valeurs attendues écrites à la main.
import {
  BAREME_IRPP_ANNUEL,
  calculatePrelevementBIC,
  calculateRetenueLoyers,
  calculateRSNR,
  calculateRSR,
  calculateTogoPatente,
  calculateTogoTPU,
} from "@/lib/fiscal/togo-rules";
import { PARAMETRES, controlerBareme, controlerParametres, valeurTranche } from "@/lib/pays/parametres";

describe("barèmes à tranches", () => {
  it("le jeu de paramètres, barèmes compris, est cohérent", () => {
    expect(controlerParametres(PARAMETRES)).toEqual([]);
    expect(controlerBareme([{ jusqua: 10, valeur: 0.1 }], true)).toEqual(["la dernière tranche doit être sans limite"]);
    expect(controlerBareme([{ jusqua: 10, valeur: 0 }, { jusqua: 5, valeur: 0 }, { jusqua: null, valeur: 0 }], true)).toContain("tranche 2 : bornes non croissantes");
    expect(valeurTranche([{ jusqua: 10, valeur: 1 }, { jusqua: null, valeur: 2 }], 10)).toBe(1);
    expect(valeurTranche([{ jusqua: 10, valeur: 1 }, { jusqua: null, valeur: 2 }], 11)).toBe(2);
  });

  it("barème IRPP : 8 tranches, de 0 % à 35 %, libellés comme avant", () => {
    expect(BAREME_IRPP_ANNUEL).toHaveLength(8);
    expect(BAREME_IRPP_ANNUEL[0].label).toBe("0 à 900 000 FCFA : Exonéré");
    expect(BAREME_IRPP_ANNUEL[1].label).toBe("900 001 à 3 000 000 FCFA : 3%");
    expect(BAREME_IRPP_ANNUEL[7]).toMatchObject({ min: 20_000_000, max: Infinity, taux: 0.35, label: "Au-delà de 20 000 000 FCFA : 35%" });
  });

  it("IRPP sur un salaire de 500 000 F avec 2 charges de famille", () => {
    const p = calculateTogoPayroll({ salaireBrut: 500_000, nombreChargesFamille: 2 });
    // cotisations salariales 9 % = 45 000 ; abattement 28 % de 455 000 = 127 400
    expect(p.abattementFraisPro).toBe(127_400);
    // art. 73 : 2 × 10 000 déduits du revenu ; 455 000 − 127 400 − 20 000 = 307 600, arrondi au millier
    expect(p.reductionChargeFamille).toBe(20_000);
    expect(p.baseImposableIrpp).toBe(307_000);
    // tranches mensuelles : 75 000 à 250 000 à 3 % = 5 250 ; 250 000 à 307 000 à 10 % = 5 700
    expect(p.irppNet).toBe(10_950);
    expect(p.netAPayer).toBe(500_000 - 45_000 - 10_950);
  });

  it("IRPP : sept personnes à charge comptent pour six, et le revenu ne devient pas négatif", () => {
    const six = calculateTogoPayroll({ salaireBrut: 500_000, nombreChargesFamille: 6 });
    expect(calculateTogoPayroll({ salaireBrut: 500_000, nombreChargesFamille: 7 })).toEqual(six);
    expect(calculateTogoPayroll({ salaireBrut: 50_000, nombreChargesFamille: 6 })).toMatchObject({ baseImposableIrpp: 0, irppNet: 0 });
  });

  it("IRPP d'un haut salaire : les 28 % portent sur 10 000 000 F de revenu par an au plus (art. 26)", () => {
    const p = calculateTogoPayroll({ salaireBrut: 2_000_000 });
    // 2 000 000 − 9 % = 1 820 000 ; 28 % de 833 333 = 233 333 ; base = 1 586 000
    expect(p.abattementFraisPro).toBe(233_333);
    expect(p.baseImposableIrpp).toBe(1_586_000);
    // 5 250 + 25 000 + 37 500 + 50 000 + 62 500 + 30 % de 336 000
    expect(p.irppNet).toBe(281_050);
  });

  it("TPU : barème forfaitaire et régime déclaratif", () => {
    expect(calculateTogoTPU({ typeRegime: "FORFAITAIRE", secteur: "COMMERCE", chiffreAffairesHt: 5_000_000 }).montantAnnuel).toBe(30_000);
    expect(calculateTogoTPU({ typeRegime: "FORFAITAIRE", secteur: "COMMERCE", chiffreAffairesHt: 5_000_001 }).montantAnnuel).toBe(80_000);
    expect(calculateTogoTPU({ typeRegime: "DECLARATIF", secteur: "SERVICES", chiffreAffairesHt: 40_000_000 })).toMatchObject({ montantAnnuel: 3_200_000, tauxOuTarif: "8% (Services)" });
    expect(calculateTogoTPU({ typeRegime: "DECLARATIF", secteur: "COMMERCE", chiffreAffairesHt: 40_000_000 }).montantAnnuel).toBe(800_000);
  });

  it("patente : taux par tranche et réduction des revendeurs de tissus", () => {
    expect(calculateTogoPatente({ chiffreAffairesHt: 100_000_000 })).toMatchObject({ tauxMoyen: 0.7, montantBrut: 700_000, montantNet: 700_000 });
    expect(calculateTogoPatente({ chiffreAffairesHt: 1_000_000_000 }).montantBrut).toBe(8_000_000);
    expect(calculateTogoPatente({ chiffreAffairesHt: 100_000_000, secteur: "REVENDEDEUR_TISSUS" }).montantNet).toBe(280_000);
  });

  it("retenues à la source", () => {
    expect(calculateRSR(1_000_000, "AVEC_ATTESTATION").retenueRSR).toBe(30_000);
    expect(calculateRSR(1_000_000, "AVEC_NIF_SANS_ATTESTATION").retenueRSR).toBe(50_000);
    expect(calculateRSR(1_000_000, "SANS_NIF").retenueRSR).toBe(200_000);
    expect(calculateRSNR(1_000_000).retenueRSNR).toBe(200_000);
    expect(calculateRetenueLoyers(1_000_000)).toMatchObject({ tauxPct: 8.75, retenueTotale: 87_500, ventilationTfpb: 37_500, ventilationIrpp: 50_000 });
    expect(calculatePrelevementBIC(1_000_000, "CARTE_IMMATRICULATION").montantPrelevement).toBe(10_000);
    expect(calculatePrelevementBIC(1_000_000, "SANS_NIF").montantPrelevement).toBe(200_000);
  });
});
