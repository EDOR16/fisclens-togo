import { describe, it, expect } from "vitest";
import { tvaMensuelle, creditTvaReporte, type LigneTva } from "@/lib/fiscal/tva-report";

const vente = (mois: string, ht: number, avec443 = true): LigneTva[] => [
  { mois, accountCode: "701000", debit: 0, credit: ht },
  ...(avec443 ? [{ mois, accountCode: "443100", debit: 0, credit: Math.round(ht * 0.18) }] : []),
];
const achat = (mois: string, tva: number, compte = "445200"): LigneTva => ({ mois, accountCode: compte, debit: tva, credit: 0 });

describe("TVA mensuelle", () => {
  it("prend la TVA comptabilisée en 443 quand elle existe", () => {
    const m = tvaMensuelle([
      { mois: "2026-03", accountCode: "701000", debit: 0, credit: 1_000_000 },
      { mois: "2026-03", accountCode: "443100", debit: 0, credit: 170_000 },
    ]);
    expect(m.tvaCollectee).toBe(170_000);
    expect(m.tvaComptabilisee).toBe(true);
  });

  it("à défaut, applique 18 % aux ventes", () => {
    const m = tvaMensuelle(vente("2026-03", 1_000_000, false));
    expect(m.tvaCollectee).toBe(180_000);
    expect(m.tvaComptabilisee).toBe(false);
  });

  it("sépare TVA sur immobilisations et sur biens et services", () => {
    const m = tvaMensuelle([achat("2026-03", 50_000, "445100"), achat("2026-03", 30_000, "445200")]);
    expect(m.tvaImmo).toBe(50_000);
    expect(m.tvaBiensServices).toBe(30_000);
    expect(m.tvaDeductible).toBe(80_000);
  });
});

describe("Report du crédit de TVA", () => {
  it("reporte un crédit né d'un mois d'investissement", () => {
    const lignes = [...vente("2026-01", 100_000), achat("2026-01", 500_000, "445100")]; // crédit 482 000
    expect(creditTvaReporte(lignes, "2026-02")).toBe(482_000);
  });

  it("consomme le crédit sur les mois suivants, sans devenir négatif", () => {
    const lignes = [
      ...vente("2026-01", 100_000), achat("2026-01", 500_000, "445100"), // crédit 482 000
      ...vente("2026-02", 2_000_000), // TVA due 360 000 → crédit restant 122 000
      ...vente("2026-03", 2_000_000), // TVA due 360 000 → crédit épuisé
    ];
    expect(creditTvaReporte(lignes, "2026-03")).toBe(122_000);
    expect(creditTvaReporte(lignes, "2026-04")).toBe(0);
  });

  it("ignore la période déclarée et les mois suivants", () => {
    const lignes = [achat("2026-05", 90_000), achat("2026-06", 90_000)];
    expect(creditTvaReporte(lignes, "2026-05")).toBe(0);
  });
});
