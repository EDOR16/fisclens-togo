import { describe, it, expect, vi } from "vitest";

// Le module importe prisma : on le neutralise, seule la fonction pure est testée.
vi.mock("@/lib/server/prisma", () => ({ prisma: {} }));

import { kpisDepuisAgregats } from "@/lib/bi/aggregates";
import { fallbackRulesAnalysis } from "@/lib/integrations/qwen/bi-advisor";

const base = { ca: 10_000_000, coutArticlesVendus: 0, coutAchats: 0, clientsActifs: 4, tresorerieSolde: 0, tresorerieLignes: 0 };

describe("Vue d'ensemble BI — KPIs sans estimation", () => {
  it("sans coût d'achat : marge null (plus de 24,5 % forfaitaire)", () => {
    const k = kpisDepuisAgregats(base);
    expect(k.margeBrute).toBeNull();
    expect(k.margePercent).toBeNull();
    expect(k.sourceMarge).toBeNull();
  });

  it("coût des articles vendus prioritaire, marge réelle même négative (plus de bornes 5–95 %)", () => {
    const k = kpisDepuisAgregats({ ...base, coutArticlesVendus: 12_000_000, coutAchats: 3_000_000 });
    expect(k.sourceMarge).toBe("COUT_ARTICLES_VENDUS");
    expect(k.margeBrute).toBe(-2_000_000);
    expect(k.margePercent).toBe(-20);
  });

  it("à défaut, achats enregistrés, source signalée", () => {
    const k = kpisDepuisAgregats({ ...base, coutAchats: 9_800_000 });
    expect(k.sourceMarge).toBe("ACHATS_ENREGISTRES");
    expect(k.margePercent).toBe(2);
  });

  it("trésorerie : null sans écriture de trésorerie (plus de 42 % de la marge)", () => {
    expect(kpisDepuisAgregats(base).trésorerie).toBeNull();
  });

  it("trésorerie négative réelle conservée telle quelle", () => {
    expect(kpisDepuisAgregats({ ...base, tresorerieSolde: -750_000, tresorerieLignes: 12 }).trésorerie).toBe(-750_000);
  });

  it("moteur de règles : marge inconnue sans plantage ni chiffre inventé", () => {
    const a = fallbackRulesAnalysis({ kpis: { ca: 5_000_000, margeBrute: null, margePercent: null, clientsActifs: 3, trésorerie: null } });
    expect(a.insights[0].title).toMatch(/non calculable/);
    expect(a.summary).toMatch(/non calculable/);
    const texte = JSON.stringify(a);
    expect(texte).not.toMatch(/moyenne sectorielle|15%|Zéro pénalité|BI_AI_PROVIDER/);
  });

  it("moteur de règles : aucune vente → message explicite", () => {
    const a = fallbackRulesAnalysis({ kpis: { ca: 0, margeBrute: null, margePercent: null, clientsActifs: 0, trésorerie: null } });
    expect(a.summary).toMatch(/Aucune vente/);
  });
});
