import { describe, it, expect } from "vitest";
import { syntheseZones } from "@/lib/bi/zones";
import { normalizeTogoRegion, ZONE_NON_RENSEIGNEE } from "@/lib/bi/togo-regions";

describe("Zones géographiques — données réelles uniquement", () => {
  it("une zone absente n'est jamais attribuée à Maritime", () => {
    expect(normalizeTogoRegion(null)).toBe(ZONE_NON_RENSEIGNEE);
    expect(normalizeTogoRegion("")).toBe(ZONE_NON_RENSEIGNEE);
    expect(normalizeTogoRegion("   ")).toBe(ZONE_NON_RENSEIGNEE);
    expect(normalizeTogoRegion("Non renseignée")).toBe(ZONE_NON_RENSEIGNEE);
    expect(normalizeTogoRegion("Lomé")).toBe("Maritime");
  });

  it("agrège les zones brutes par région et calcule les parts", () => {
    const s = syntheseZones([
      { zone: "Lomé", ca: 600, clients: 2 },
      { zone: "Golfe", ca: 200, clients: 1 },
      { zone: "Kara", ca: 200, clients: 2 },
    ]);
    expect(s.caTotal).toBe(1000);
    expect(s.zones[0]).toMatchObject({ zone: "Maritime", ca: 800, clients: 3, part: 80 });
    expect(s.zones[1]).toMatchObject({ zone: "Kara", ca: 200, part: 20, caMoyenParClient: 100 });
    expect(s.caSansZone).toBe(0);
    expect(s.constats.some((c) => c.niveau === "attention" && c.texte.includes("Maritime concentre 80 %"))).toBe(true);
  });

  it("isole le CA sans zone et calcule la concentration sur le CA localisé", () => {
    const s = syntheseZones([
      { zone: null, ca: 500, clients: 3 },
      { zone: "Kara", ca: 300, clients: 1 },
      { zone: "Dapaong", ca: 200, clients: 4 },
    ]);
    expect(s.caSansZone).toBe(500);
    expect(s.partSansZone).toBe(50);
    expect(s.zonesRenseignees).toBe(2);
    const textes = s.constats.map((c) => c.texte).join("\n");
    expect(textes).toContain("50 % du CA");
    expect(textes).toContain("Kara est la première zone avec 60 %");
    expect(textes).toContain("Kara : un seul client actif");
  });

  it("aucun constat sans ventes", () => {
    const s = syntheseZones([]);
    expect(s.caTotal).toBe(0);
    expect(s.constats).toEqual([]);
  });

  it("une seule zone localisée : constat factuel, pas de recommandation", () => {
    const s = syntheseZones([{ zone: "Sokodé", ca: 100, clients: 2 }]);
    expect(s.constats).toHaveLength(1);
    expect(s.constats[0].texte).toContain("une seule zone : Centrale");
  });
});
