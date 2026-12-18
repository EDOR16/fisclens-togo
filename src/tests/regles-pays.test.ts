import { describe, expect, it } from "vitest";
import { categorieDe, libelleCle, reglesDuPays, valeurAffichee } from "@/lib/pays/regles-pays";
import { PAYS_OHADA, reglesFiscalesConsultables, calculsFiscauxAutorises } from "@/lib/pays/registre";

const TREIZE = ["BJ", "CI", "SN", "BF", "ML", "NE", "GW", "CM", "GA", "CG", "TD", "CF", "GQ"];

describe("règles fiscales consultables", () => {
  it("les 13 pays préparés ont leurs règles et leur administration, sans calcul", () => {
    for (const code of TREIZE) {
      expect(reglesFiscalesConsultables(code)).toBe(true);
      expect(calculsFiscauxAutorises(code)).toBe(false);
      const r = reglesDuPays(code, "2026-12-18");
      expect(r.calculsActifs).toBe(false);
      expect(r.administrationFiscale).not.toBeNull();
      expect(r.nombreRegles).toBeGreaterThan(5);
      expect(r.categories.some((c) => c.code === "TVA")).toBe(true);
      expect(PAYS_OHADA.find((p) => p.code === code)?.administrationFiscale).toBeTruthy();
    }
  });

  it("le Togo reste au niveau calculs ; les pays hors zone n'ont pas de règles", () => {
    expect(reglesDuPays("TG", "2026-12-18").calculsActifs).toBe(true);
    expect(reglesFiscalesConsultables("CD")).toBe(false);
  });

  it("met en forme taux, montants et barèmes sans recalculer", () => {
    const base = { pays: "CF", debut: "2026-01-01", fin: null, reference: "x", validePar: null } as const;
    expect(valeurAffichee({ ...base, cle: "TVA_TAUX_NORMAL", valeur: 0.19, unite: "TAUX" }, "XAF")).toBe("19 %");
    expect(valeurAffichee({ ...base, cle: "IMPOT_MINIMUM_TAUX", valeur: 0.0185, unite: "TAUX" }, "XAF")).toBe("1,85 %");
    expect(valeurAffichee({ ...base, cle: "IMPOT_MINIMUM_PLANCHER", valeur: 1850000, unite: "MONTANT" }, "XAF")).toBe(
      "1 850 000 F CFA"
    );
    expect(
      valeurAffichee(
        { ...base, cle: "IRPP_BAREME_ANNUEL", valeur: [{ jusqua: 378000, valeur: 0 }, { jusqua: null, valeur: 0.4 }], unite: "BAREME_TAUX" },
        "XAF"
      )
    ).toBe("jusqu'à 378 000 F CFA : 0 % ; au-delà de 378 000 F CFA : 40 %");
  });

  it("classe et nomme les clés", () => {
    expect(libelleCle("TVA_TAUX_NORMAL")).toBe("TVA · taux normal");
    expect(libelleCle("CNPS_AT_GROUPE_A")).toBe("CNPS AT · groupe A");
    expect(libelleCle("IP_PARCELLE_A_ABATTRE")).toBe("IP · parcelle à abattre");
    expect(categorieDe("CNSS_PENSION_SALARIALE")).toBe("COTISATIONS_SOCIALES");
    expect(categorieDe("IMPOT_MINIMUM_TAUX")).toBe("IMPOT_SOCIETES");
    expect(categorieDe("ITS_BAREME_ANNUEL")).toBe("IMPOT_SALAIRES");
    expect(categorieDe("TUS_TAUX")).toBe("TAXES_EMPLOYEUR");
  });

  it("garde une période à venir et écarte une période échue", () => {
    const source = [
      { pays: "GA", cle: "TVA_TAUX_NORMAL", valeur: 0.18, unite: "TAUX", debut: "2020-01-01", fin: "2025-12-31", reference: "ancien", validePar: null },
      { pays: "GA", cle: "TVA_TAUX_NORMAL", valeur: 0.2, unite: "TAUX", debut: "2027-01-01", fin: null, reference: "futur", validePar: null },
    ] as const;
    const r = reglesDuPays("GA", "2026-12-18", source as never);
    expect(r.nombreRegles).toBe(1);
    expect(r.categories[0].lignes[0]).toMatchObject({ valeur: "20 %", aVenir: true });
  });
});
