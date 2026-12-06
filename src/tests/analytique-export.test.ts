import { describe, it, expect, vi } from "vitest";

const written: Array<{ wb: any; name: string }> = [];
vi.mock("xlsx", async () => {
  const actual = await vi.importActual<typeof import("xlsx")>("xlsx");
  return { ...actual, writeFile: (wb: any, name: string) => written.push({ wb, name }) };
});

import * as XLSX from "xlsx";
import { exportResultatAnalytiqueExcel } from "@/lib/export/excel-generator";

describe("Export Excel du résultat analytique", () => {
  it("une colonne par section, totaux et résultat", () => {
    exportResultatAnalytiqueExcel({
      exercice: 2026,
      axe: "Sites d'exploitation",
      colonnes: [{ id: "s1", titre: "LOME" }, { id: "__NA__", titre: "Non affecté" }],
      rubriques: [
        { compte: "70", libelle: "Ventes", nature: "PRODUIT", parSection: { s1: 1000 }, total: 1000 },
        { compte: "60", libelle: "Achats", nature: "CHARGE", parSection: { s1: 300, __NA__: 200 }, total: 500 },
      ],
      parSection: { s1: { charges: 300, produits: 1000, resultat: 700 }, __NA__: { charges: 200, produits: 0, resultat: -200 } },
      total: { charges: 500, produits: 1000, resultat: 500 },
    });
    const { wb, name } = written[0];
    expect(name).toBe("Resultat_analytique_Sites_d_exploitation_2026.xlsx");
    const rows = XLSX.utils.sheet_to_json<any[]>(wb.Sheets[wb.SheetNames[0]], { header: 1, blankrows: false });
    expect(rows[1]).toEqual(["Compte", "Rubrique", "LOME", "Non affecté", "Total"]);
    expect(rows.at(-1)).toEqual(["", "Résultat analytique", 700, -200, 500]);
  });
});
