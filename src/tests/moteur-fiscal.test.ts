import { describe, it, expect } from "vitest";
import { MOTEURS, MOTEURS_EN_PREPARATION, MoteurIndisponible, moteurFiscal, tauxSalariaux } from "@/lib/fiscal/moteur";
import { PAYS_OHADA } from "@/lib/pays/registre";
import { calculateTogoIS, calculateTogoPayroll, calculateTogoTva } from "@/lib/fiscal/togo-rules";

/** Générateur pseudo-aléatoire reproductible. */
function alea(graine: number) {
  let s = graine;
  return (max: number) => {
    s = (s * 1103515245 + 12345) % 2 ** 31;
    return Math.floor((s / 2 ** 31) * max);
  };
}

describe("registre des moteurs fiscaux", () => {
  it("un moteur pour chaque pays au niveau CALCULS, et aucun autre", () => {
    const calculs = PAYS_OHADA.filter((p) => p.niveau === "CALCULS").map((p) => p.code).sort();
    expect(Object.keys(MOTEURS).sort()).toEqual(calculs);
    for (const [code, m] of Object.entries(MOTEURS)) expect(m.pays).toBe(code);
  });

  it("un moteur en préparation n'est jamais servi : son pays n'est pas au niveau CALCULS", () => {
    for (const [code, m] of Object.entries(MOTEURS_EN_PREPARATION)) {
      expect(m.pays).toBe(code);
      expect(MOTEURS[code]).toBeUndefined();
      expect(PAYS_OHADA.find((p) => p.code === code)?.niveau).not.toBe("CALCULS");
      expect(() => moteurFiscal(code)).toThrow(MoteurIndisponible);
    }
  });

  it("refuse les pays sans calculs validés ; un dossier sans pays reste au Togo", () => {
    expect(() => moteurFiscal("SN")).toThrow(MoteurIndisponible);
    expect(() => moteurFiscal("CM")).toThrow(MoteurIndisponible);
    expect(() => moteurFiscal("CD")).toThrow(MoteurIndisponible);
    expect(moteurFiscal(undefined).pays).toBe("TG");
    expect(moteurFiscal("tg").administrationFiscale.sigle).toBe("OTR");
  });
});

describe("moteur du Togo", () => {
  const togo = moteurFiscal("TG");
  const date = "2026-06-30";

  it("taux salariaux : CNSS 4 %, total 9 %", () => {
    expect(tauxSalariaux(togo, date)).toEqual({ principal: 0.04, total: 0.09 });
  });

  it("TVA : detail identique à calculateTogoTva, synthèse cohérente", () => {
    const r = alea(1);
    for (let i = 0; i < 500; i++) {
      const e = {
        ventesTaxablesHt: r(500_000_000),
        tvaDeductibleImmobilisations: r(20_000_000),
        tvaDeductibleBiensServices: r(60_000_000),
        creditReportePrecedent: r(10_000_000),
        prorataDeductionPct: 50 + r(51),
        dateEffet: date,
      };
      const { synthese, detail } = togo.tva(e);
      const attendu = calculateTogoTva({
        ventesTaxablesHt: e.ventesTaxablesHt,
        achatsImmoTva: e.tvaDeductibleImmobilisations,
        achatsBiensServicesTva: e.tvaDeductibleBiensServices,
        creditReportePrecedent: e.creditReportePrecedent,
        prorataDeductionPct: e.prorataDeductionPct,
        dateEffet: date,
      });
      expect(detail).toEqual(attendu);
      expect(synthese.tauxNormal).toBe(18);
      expect(synthese.tvaNetteDue).toBe(attendu.tvaNetteDue);
      expect(synthese.creditReportable).toBe(attendu.creditReportable);
    }
  });

  it("IS : detail identique à calculateTogoIS, minimum = MFP, 4 acomptes", () => {
    const r = alea(2);
    for (let i = 0; i < 500; i++) {
      const e = {
        chiffreAffairesHt: r(2_000_000_000),
        totalProduits: r(2_000_000_000),
        totalCharges: r(2_000_000_000),
        impotExercicePrecedent: i % 2 ? r(50_000_000) : undefined,
        dateEffet: date,
      };
      const { synthese, detail } = togo.impotSocietes(e);
      const attendu = calculateTogoIS(e);
      expect(detail).toEqual(attendu);
      expect(synthese.minimum).toEqual({ code: "MFP", libelle: "Minimum forfaitaire de perception", montant: attendu.mfpTheorique });
      expect(synthese.impotRetenu).toBe(attendu.impotRetenu === "IS" ? "IS" : "MINIMUM");
      expect(synthese.impotExigible).toBe(attendu.impotExigible);
      expect(synthese.acomptes).toEqual([attendu.acompte1, attendu.acompte2, attendu.acompte3, attendu.acompte4]);
    }
  });

  it("paie : detail identique à calculateTogoPayroll, totaux de la synthèse justes", () => {
    const r = alea(3);
    for (let i = 0; i < 500; i++) {
      const e = { salaireBrut: 35_000 + r(5_000_000), nombreChargesFamille: r(8), dateEffet: date };
      const { synthese, detail } = togo.paie(e);
      expect(detail).toEqual(calculateTogoPayroll(e));
      expect(synthese.cotisations.map((c) => c.code)).toEqual(["CNSS", "AMU"]);
      expect(synthese.cotisations.reduce((s, c) => s + c.montantSalarial, 0)).toBe(synthese.totalRetenueSalariale);
      expect(synthese.cotisations.reduce((s, c) => s + c.montantPatronal, 0)).toBe(synthese.totalChargePatronale);
      expect(synthese.impots.reduce((s, x) => s + x.montant, 0)).toBe(synthese.totalImpotsSalarie);
      expect(synthese.netAPayer).toBe(synthese.salaireBrut - synthese.totalRetenueSalariale - synthese.totalImpotsSalarie);
      expect(synthese.impotsEmployeur).toEqual([]);
      expect(synthese.coutTotalEmployeur).toBe(synthese.salaireBrut + synthese.totalChargePatronale);
    }
  });
});
