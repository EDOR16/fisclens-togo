import { describe, it, expect } from "vitest";
import { syntheseRapport360, prochaineEcheance, moisEcoulesExercice } from "@/lib/bi/rapport-360";

const base = {
  exercice: 2026,
  periode: { debut: "2026-01-01", fin: "2026-12-31" },
  dateArrete: "2026-07-01",
  chiffreAffaires: 10_000_000,
  totalCharges: 6_000_000,
  achatsDirects: 4_000_000,
  chargesStructure: 1_500_000,
  amortissements: 300_000,
  chargesFinancieres: 200_000,
  resultatNet: 4_000_000,
  tresorerie: 3_000_000,
  encoursClients: 1_000_000,
  encoursFournisseurs: 500_000,
  tvaADeclarer: 250_000,
  totalEcrituresCount: 42,
  echeances: [],
};

describe("Rapport 360° — synthèse", () => {
  it("lit les vrais postes de charges, sans ventilation estimée", () => {
    const s = syntheseRapport360(base, []);
    expect(s.achatsDirects).toBe(4_000_000);
    expect(s.chargesStructure).toBe(1_500_000);
    expect(s.resultatNet).toBe(4_000_000);
    expect(s.tauxMargeNette).toBe(40);
  });

  it("calcule l'autonomie de trésorerie sur les mois écoulés, pas sur 12", () => {
    const s = syntheseRapport360(base, []);
    expect(s.moisEcoules).toBeCloseTo(6, 0);
    // 6 M de charges sur ~6 mois → ~1 M/mois → ~3 mois
    expect(s.moisAutonomie).toBeGreaterThan(2.8);
    expect(s.moisAutonomie).toBeLessThan(3.2);
  });

  it("dossier vide : aucun chiffre inventé, taux et autonomie indisponibles", () => {
    const s = syntheseRapport360({ totalEcrituresCount: 0 }, []);
    expect(s.aDesEcritures).toBe(false);
    expect(s.ca).toBe(0);
    expect(s.tauxMargeNette).toBeNull();
    expect(s.moisAutonomie).toBeNull();
    expect(s.constats[0]).toMatch(/Aucune écriture validée/);
  });

  it("ne dit pas « bénéficiaire » quand le résultat est négatif", () => {
    const s = syntheseRapport360({ ...base, resultatNet: -500_000 }, []);
    expect(s.constats[0]).toMatch(/déficitaire/);
    expect(s.actions.some((a) => /déficitaire/.test(a))).toBe(true);
  });

  it("compte les anomalies ouvertes de gravité HAUTE (enum réel de l'API)", () => {
    const s = syntheseRapport360(base, [
      { gravite: "HAUTE", statut: "OUVERT" },
      { gravite: "HAUTE", statut: "RESOLU" },
      { gravite: "BASSE", statut: "OUVERT" },
    ]);
    expect(s.anomaliesOuvertes).toHaveLength(2);
    expect(s.anomaliesHautes).toBe(1);
  });

  it("prochaine échéance : ignore transmises et à paramétrer, privilégie la prochaine à venir", () => {
    const e = prochaineEcheance([
      { label: "TVA mai", dueDate: "2026-06-15", joursRestants: -10, statut: "DEPASSEE" },
      { label: "CNSS", dueDate: "2026-07-15", joursRestants: 14, statut: "A_VENIR" },
      { label: "TVA juin", dueDate: "2026-07-10", joursRestants: 9, statut: "TRANSMISE" },
      { label: "Perso", dueDate: "2026-07-01", joursRestants: 0, statut: "A_PARAMETRER" },
    ]);
    expect(e?.label).toBe("CNSS");
    expect(prochaineEcheance([])).toBeNull();
  });

  it("moisEcoulesExercice borne entre 1 et 12", () => {
    expect(moisEcoulesExercice("2026-01-01", "2026-01-03")).toBe(1);
    expect(moisEcoulesExercice("2025-01-01", "2025-12-31")).toBe(12);
    expect(moisEcoulesExercice(undefined, undefined)).toBe(12);
  });
});
