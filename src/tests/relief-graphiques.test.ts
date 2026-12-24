import { describe, expect, it } from "vitest";
import { normaliserBoite, nuance } from "@/components/bi/charts/relief";

describe("relief des graphiques", () => {
  it("fonce et éclaircit une couleur", () => {
    expect(nuance("#ffffff", -0.5)).toBe("#808080");
    expect(nuance("#000000", 1)).toBe("#ffffff");
    expect(nuance("hsl(var(--muted))", -0.5)).toBe("hsl(var(--muted))");
  });

  it("garde la taille exacte d'une barre négative", () => {
    expect(normaliserBoite({ x: 100, y: 10, width: -40, height: 16 })).toEqual({ x: 60, y: 10, width: 40, height: 16 });
    expect(normaliserBoite({ x: 5, y: 80, width: 20, height: -30 })).toEqual({ x: 5, y: 50, width: 20, height: 30 });
  });
});
