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
