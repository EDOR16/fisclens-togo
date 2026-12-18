import { describe, expect, it } from "vitest";
import { CODES_ARTICLES, articleDuCode, articlesDuCode, rechercherArticles, sommaire } from "@/lib/bibliotheque/textes-articles";

describe("codes article par article", () => {
  it("chaque code annoncé a ses articles, avec un texte", async () => {
    for (const c of CODES_ARTICLES) {
      const a = await articlesDuCode(c.id);
      expect(a.length, c.id).toBeGreaterThan(300);
      expect(a.every((x) => x.texte.length >= 3), c.id).toBe(true);
    }
  });

  it("retrouve un article par son numéro", async () => {
    const r = await rechercherArticles("article 373", { codes: ["gn-cgi"] });
    expect(r.resultats[0]).toMatchObject({ code: "gn-cgi", numero: "373" });
    const a = await articleDuCode("gn-cgi", r.resultats[0].index);
    expect(a!.article.texte).toContain("dix-huit pourcent (18%)");
  });

  it("cherche des mots sans tenir compte des accents, dans tous les codes", async () => {
    const r = await rechercherArticles("impot minimum forfaitaire", { limite: 50 });
    expect(r.total).toBeGreaterThan(5);
    expect(new Set(r.resultats.map((x) => x.pays)).size).toBeGreaterThan(1);
    expect(r.resultats[0].extrait.toLowerCase()).toMatch(/minimum/);
  });

  it("limite les résultats et ignore les requêtes trop courtes", async () => {
    const r = await rechercherArticles("taxe", { limite: 5 });
    expect(r.resultats).toHaveLength(5);
    expect(r.total).toBeGreaterThan(5);
    expect((await rechercherArticles("a")).total).toBe(0);
  });

  it("sommaire : tous les articles, dans l'ordre", async () => {
    const s = await sommaire("cd-code");
    const indices = s.flatMap((g) => g.articles.map((a) => a.index));
    expect(indices).toEqual([...indices].sort((a, b) => a - b));
    expect(indices.length).toBe((await articlesDuCode("cd-code")).length);
  });
});
