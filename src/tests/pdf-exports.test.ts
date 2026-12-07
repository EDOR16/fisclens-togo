import { describe, it, expect, vi, beforeEach } from "vitest";

// jsPDF définit `save` dans son constructeur : on intercepte via une sous-classe.
const store = vi.hoisted(() => ({ saved: [] as { name: string; text: string }[] }));
vi.mock("jspdf", async (importOriginal) => {
  const mod: any = await importOriginal();
  class PdfCapture extends mod.default {
    constructor(...args: any[]) {
      super(...args);
      (this as any).save = (name: string) => {
        store.saved.push({ name, text: (this as any).output() });
        return this;
      };
    }
  }
  return { ...mod, default: PdfCapture };
});

import {
  exportTvaDeclarationPdf,
  exportIsDeclarationPdf,
  exportGrandLivrePdf,
  exportIrppRecapPdf,
  exportPatentePdf,
  formatAmount,
} from "@/lib/export/pdf-generator";
import { calculateTogoTva, calculateTogoIS } from "@/lib/fiscal/togo-rules";

const saved = store.saved;
beforeEach(() => {
  saved.length = 0;
});

const dernier = () => saved[saved.length - 1];

describe("Exports PDF (documents de travail)", () => {
  it("formatAmount n'utilise pas d'espace fine insécable illisible par jsPDF", () => {
    expect(formatAmount(1234567)).not.toMatch(/[  ]/);
    expect(formatAmount(1234567).replace(/\s/g, "")).toBe("1234567");
  });

  it("chaque export produit un PDF sans mention officielle de l'État", () => {
    exportTvaDeclarationPdf(
      "Démo SARL",
      "1000123456",
      "2026-11",
      calculateTogoTva({
        ventesTaxablesHt: 10_000_000,
        ventesExonereesHt: 0,
        achatsImmoTva: 0,
        achatsBiensServicesTva: 500_000,
        creditReportePrecedent: 0,
        prorataDeductionPct: 100,
      })
    );
    exportIsDeclarationPdf(
      "Démo SARL",
      "2026",
      calculateTogoIS({ chiffreAffairesHt: 50_000_000, totalProduits: 50_000_000, totalCharges: 40_000_000 })
    );
    exportGrandLivrePdf("Démo SARL", "521000", "Banque", [
      { date: "2026-01-02", piece: "B1", journal: "BANQUE", libelle: "Versement", debit: 100_000, credit: 0, balance: 100_000 },
    ]);
    exportIrppRecapPdf("Démo SARL", "1000123456", "2026", {
      totals: {
        totalBrut: 1_000_000,
        totalCnssSalariale: 40_000,
        totalCnssPatronale: 150_000,
        totalIrpp: 50_000,
        totalNet: 910_000,
        coutTotalEmployeur: 1_150_000,
      },
      mois: [{ mois: "2026-01", brut: 1_000_000, cnssPatronale: 150_000, irpp: 50_000, net: 910_000, nbEcritures: 2 }],
    });
    exportPatentePdf("Démo SARL", "2026", {
      valeurLocative: 1_200_000,
      chiffreAffaires: 20_000_000,
      droitFixe: 75_000,
      droitProportionnel: 180_000,
      total: 255_000,
    });

    expect(saved.map((s) => s.name)).toEqual([
      "Recapitulatif_TVA_2026-11_Demo_SARL.pdf",
      "Liquidation_IS_MFP_2026_Demo_SARL.pdf",
      "Grand_Livre_521000_Demo_SARL.pdf",
      "Etat_recapitulatif_salaires_2026_Demo_SARL.pdf",
      "Estimation_patente_2026_Demo_SARL.pdf",
    ]);
    for (const s of saved) {
      expect(s.text.startsWith("%PDF-")).toBe(true);
      expect(s.text).not.toContain("REPUBLIQUE");
      expect(s.text).not.toContain("RÉPUBLIQUE");
      expect(s.text).toContain("Document de travail");
    }
    expect(dernier().text).toContain("ESTIMATION DE LA CONTRIBUTION DES PATENTES");
  });
});
