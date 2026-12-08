import { describe, it, expect } from "vitest";
import {
  attrition,
  attritionClient,
  concentration,
  dateArret,
  mediane,
  niveauHHI,
  periode12Mois,
  type VenteClient,
} from "@/lib/bi/clients-analyse";

const v = (clientId: string, date: string, montantHT: number): VenteClient => ({ clientId, date, montantHT });

describe("Concentration du CA", () => {
  const p = periode12Mois("2026-12-31");

  it("parts des premiers clients, HHI et nombre de clients équivalents", () => {
    // 6 clients : 50, 20, 10, 10, 5, 5 (%)
    const ventes = [
      v("a", "2026-03-01", 500), v("b", "2026-04-01", 200), v("c", "2026-05-01", 100),
      v("d", "2026-06-01", 100), v("e", "2026-07-01", 50), v("f", "2026-08-01", 50),
    ];
    const c = concentration(ventes, p);
    expect(c.caTotal).toBe(1000);
    expect(c.nbClientsActifs).toBe(6);
    expect(c.parts[0]).toEqual({ n: 1, part: 50, raison: null });
    expect(c.parts[1].part).toBe(95);
    // 10 premiers alors qu'il n'y a que 6 clients → pas de chiffre trompeur
    expect(c.parts[2].part).toBeNull();
    expect(c.parts[2].raison).toMatch(/6 clients actifs/);
    // 2500 + 400 + 100 + 100 + 25 + 25 = 3150
    expect(c.hhi).toBe(3150);
    expect(c.niveau).toBe("FORTE");
    expect(c.clientsEquivalents).toBe(3.2);
  });

  it("ignore les ventes hors période et les clients à CA net nul", () => {
    const c = concentration(
      [v("a", "2025-01-01", 900), v("a", "2026-06-01", 100), v("b", "2026-06-01", 100), v("c", "2026-06-01", 50), v("c", "2026-07-01", -50)],
      p,
    );
    expect(c.caTotal).toBe(200);
    expect(c.nbClientsActifs).toBe(2);
    expect(c.hhi).toBe(5000);
  });

  it("aucune vente → null avec raison, jamais 0 %", () => {
    const c = concentration([], p);
    expect(c.hhi).toBeNull();
    expect(c.niveau).toBeNull();
    expect(c.raison).toMatch(/Aucune vente/);
    expect(c.parts.every((x) => x.part === null)).toBe(true);
  });

  it("seuils HHI", () => {
    expect(niveauHHI(1499)).toBe("FAIBLE");
    expect(niveauHHI(1500)).toBe("MODEREE");
    expect(niveauHHI(2500)).toBe("MODEREE");
    expect(niveauHHI(2501)).toBe("FORTE");
  });
});

describe("Attrition", () => {
  it("médiane", () => {
    expect(mediane([30, 10, 20])).toBe(20);
    expect(mediane([10, 20])).toBe(15);
    expect(mediane([])).toBeNull();
  });

  it("client régulier tous les 30 jours, silence de 20 jours → actif", () => {
    const c = attritionClient(
      [v("a", "2026-01-01", 10), v("a", "2026-01-31", 10), v("a", "2026-03-02", 10)],
      "2026-03-22",
    )!;
    expect(c.intervalleHabituel).toBe(30);
    expect(c.joursDepuisDernierAchat).toBe(20);
    expect(c.statut).toBe("ACTIF");
  });

  it("silence > 2× l'intervalle → à risque ; > 3× → perdu", () => {
    const ventes = [v("a", "2026-01-01", 10), v("a", "2026-01-11", 10), v("a", "2026-01-21", 10)];
    expect(attritionClient(ventes, "2026-02-15")!.statut).toBe("A_RISQUE"); // 25 j / 10
    expect(attritionClient(ventes, "2026-02-25")!.statut).toBe("PERDU"); // 35 j / 10
  });

  it("moins de 3 jours d'achat → indéterminé avec raison", () => {
    const c = attritionClient([v("a", "2026-01-01", 10), v("a", "2026-01-01", 5), v("a", "2026-02-01", 10)], "2026-12-01")!;
    expect(c.nbAchats).toBe(2);
    expect(c.statut).toBe("INDETERMINE");
    expect(c.intervalleHabituel).toBeNull();
    expect(c.raison).toMatch(/il en faut 3/);
  });

  it("synthèse : tri perdus d'abord, CA des 12 mois par statut", () => {
    const ventes = [
      v("perdu", "2025-12-01", 100), v("perdu", "2025-12-11", 100), v("perdu", "2025-12-21", 100),
      v("actif", "2026-11-01", 50), v("actif", "2026-11-15", 50), v("actif", "2026-11-29", 50),
      v("nouveau", "2026-11-30", 70),
    ];
    const ref = dateArret(ventes)!;
    expect(ref).toBe("2026-11-30");
    const s = attrition(ventes, ref);
    expect(s.clients.map((c) => c.clientId)).toEqual(["perdu", "nouveau", "actif"]);
    expect(s.parStatut.PERDU).toEqual({ nb: 1, ca12Mois: 300 });
    expect(s.parStatut.ACTIF).toEqual({ nb: 1, ca12Mois: 150 });
    expect(s.parStatut.INDETERMINE.nb).toBe(1);
  });
});
