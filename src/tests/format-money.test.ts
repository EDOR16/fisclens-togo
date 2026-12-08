import { describe, it, expect } from "vitest";
import { formatFcfaCompact } from "@/lib/format-money";

/** Espace insécable entre le nombre et l'unité */
const NBSP = String.fromCharCode(0xa0);

describe("formatFcfaCompact (axes de graphiques)", () => {
  it("écrit les décimales à la française, sans « ,0 » inutile", () => {
    expect(formatFcfaCompact(800_000_000)).toBe(`800${NBSP}M`);
    expect(formatFcfaCompact(215_400_000)).toBe(`215,4${NBSP}M`);
    expect(formatFcfaCompact(1_250_000_000)).toBe(`1,3${NBSP}Mds`);
    expect(formatFcfaCompact(45_600)).toBe(`46${NBSP}k`);
    expect(formatFcfaCompact(-2_000_000)).toBe(`-2${NBSP}M`);
    expect(formatFcfaCompact(0)).toBe("0");
  });

  it("aucune espace ordinaire : le libellé d'axe ne passe jamais à la ligne", () => {
    for (const v of [-30_000_000_000, -15_000_000_000, 800_000_000, 45_600]) {
      expect(formatFcfaCompact(v)).not.toMatch(/ /);
    }
    expect(formatFcfaCompact(-30_000_000_000)).toBe(`-30${NBSP}Mds`);
  });

  it("valeur absente → « — », jamais 0", () => {
    expect(formatFcfaCompact(null)).toBe("—");
    expect(formatFcfaCompact(undefined)).toBe("—");
    expect(formatFcfaCompact(Number.NaN)).toBe("—");
  });
});
