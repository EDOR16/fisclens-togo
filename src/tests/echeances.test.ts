import { describe, it, expect } from "vitest";
import { computeEcheances, monthlyDueDate, daysBetween, statutFromDays, occurrenceByKey } from "@/lib/server/echeances";

describe("Échéances fiscales — dates", () => {
  it("la TVA de janvier est due le 15 février (mois suivant)", () => {
    expect(monthlyDueDate(2026, 1)).toBe("2026-02-15");
  });

  it("la TVA de décembre est due le 15 janvier de l'année suivante", () => {
    expect(monthlyDueDate(2026, 12)).toBe("2027-01-15");
  });

  it("calcule les jours calendaires, y compris à cheval sur l'année", () => {
    expect(daysBetween("2026-12-06", "2026-12-15")).toBe(9);
    expect(daysBetween("2026-12-20", "2027-01-15")).toBe(26);
    expect(daysBetween("2026-12-16", "2026-12-15")).toBe(-1);
  });

  it("attribue les statuts selon le délai", () => {
    expect(statutFromDays(-1)).toBe("DEPASSEE");
    expect(statutFromDays(0)).toBe("URGENTE");
    expect(statutFromDays(7)).toBe("URGENTE");
    expect(statutFromDays(8)).toBe("A_VENIR");
    expect(statutFromDays(31)).toBe("PLANIFIEE");
  });
});

describe("Échéances fiscales — sélection", () => {
  it("au 6 décembre 2026 (réel normal), la prochaine TVA est celle de novembre, due le 15/12", () => {
    const list = computeEcheances({ regime: "REEL_NORMAL", today: "2026-12-06" });
    const tva = list.find((e) => e.key === "TVA-2026-11");
    expect(tva?.dueDate).toBe("2026-12-15");
    expect(tva?.joursRestants).toBe(9);
    expect(tva?.statut).toBe("A_VENIR");
    // Triées par date
    const dates = list.map((e) => e.dueDate);
    expect([...dates].sort()).toEqual(dates);
  });

  it("une déclaration marquée transmise n'est plus urgente", () => {
    const list = computeEcheances({
      regime: "REEL_NORMAL",
      today: "2026-12-10",
      transmittedKeys: new Set(["TVA-2026-11"]),
    });
    expect(list.find((e) => e.key === "TVA-2026-11")?.statut).toBe("TRANSMISE");
  });

  it("une échéance passée non transmise apparaît comme dépassée pendant 15 jours", () => {
    const list = computeEcheances({ regime: "REEL_NORMAL", today: "2026-12-20", limit: 50 });
    expect(list.find((e) => e.key === "TVA-2026-11")?.statut).toBe("DEPASSEE");
    const later = computeEcheances({ regime: "REEL_NORMAL", today: "2027-01-05", limit: 50 });
    expect(later.find((e) => e.key === "TVA-2026-11")).toBeUndefined();
  });

  it("le régime TPU n'a pas de TVA mensuelle", () => {
    const list = computeEcheances({ regime: "TPU", today: "2026-06-01", limit: 50 });
    expect(list.some((e) => e.key.startsWith("TVA-"))).toBe(false);
    expect(list.some((e) => e.key.startsWith("CNSS-"))).toBe(true);
  });

  it("inclut les obligations personnalisées du dossier", () => {
    const list = computeEcheances({
      regime: "REEL_NORMAL",
      today: "2026-12-06",
      limit: 50,
      custom: [{ key: "TAXE-X", label: "Taxe locale", dueDate: "2026-12-20", freq: "ANNUELLE", legalRef: "", status: "A_JOUR" }],
    });
    expect(list.find((e) => e.key === "TAXE-X")?.joursRestants).toBe(14);
  });
});

describe("Échéances fiscales — vue calendrier", () => {
  it("garde les échéances passées transmises si demandé", () => {
    const opts = { regime: "REEL_NORMAL", today: "2026-12-20", limit: 500, transmittedKeys: new Set(["TVA-2026-11"]) };
    expect(computeEcheances(opts).find((e) => e.key === "TVA-2026-11")).toBeUndefined();
    expect(computeEcheances({ ...opts, keepPastTransmitted: true }).find((e) => e.key === "TVA-2026-11")?.statut).toBe("TRANSMISE");
  });

  it("expose la règle d'origine de chaque échéance", () => {
    const list = computeEcheances({ regime: "REEL_NORMAL", today: "2026-06-01", limit: 500, horizonDays: 400 });
    expect(list.find((e) => e.key === "IS_ACC1-2026")?.ruleKey).toBe("IS_ACC1");
    expect(list.find((e) => e.key === "CNSS-2026-05")?.ruleKey).toBe("CNSS");
  });

  it("retrouve une échéance par sa clé, selon le régime", () => {
    expect(occurrenceByKey("REEL_NORMAL", "TVA-2026-12")?.dueDate).toBe("2027-01-15");
    expect(occurrenceByKey("REEL_NORMAL", "LIASSE-2027")?.dueDate).toBe("2027-04-30");
    expect(occurrenceByKey("TPU", "TVA-2026-12")).toBeNull();
    expect(occurrenceByKey("REEL_NORMAL", "INCONNU")).toBeNull();
  });
});
