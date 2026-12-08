import { describe, it, expect } from "vitest";
import { formatFcfaCompact } from "@/lib/format-money";

describe("formatFcfaCompact (axes de graphiques)", () => {
  it("écrit les décimales à la française, sans « ,0 » inutile", () => {
    expect(formatFcfaCompact(800_000_000)).toBe("800 M");
    expect(formatFcfaCompact(215_400_000)).toBe("215,4 M");
    expect(formatFcfaCompact(1_250_000_000)).toBe("1,3 Mds");
    expect(formatFcfaCompact(45_600)).toBe("46 k");
    expect(formatFcfaCompact(-2_000_000)).toBe("-2 M");
    expect(formatFcfaCompact(0)).toBe("0");
  });

  it("valeur absente → « — », jamais 0", () => {
    expect(formatFcfaCompact(null)).toBe("—");
    expect(formatFcfaCompact(undefined)).toBe("—");
    expect(formatFcfaCompact(Number.NaN)).toBe("—");
  });
});
