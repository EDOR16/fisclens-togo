import { describe, expect, it } from "vitest";
import { MAX_HISTORIQUE, basculer, contient, lireListe, noterLecture, type ArticleGarde } from "@/lib/bibliotheque/mes-articles";

const a = (index: number): ArticleGarde => ({ code: "bj-cgi", index, numero: String(index), titre: "", pays: "BJ", court: "CGI 2026" });

describe("favoris et historique des textes", () => {
  it("un favori s'ajoute puis se retire", () => {
    const un = basculer([], a(1));
    expect(contient(un, a(1))).toBe(true);
    expect(basculer(un, a(1))).toEqual([]);
  });
  it("l'historique garde le dernier lu en tête, sans doublon, et reste borné", () => {
    let l: ArticleGarde[] = [];
    for (let i = 0; i < 60; i++) l = noterLecture(l, a(i));
    l = noterLecture(l, a(30));
    expect(l).toHaveLength(MAX_HISTORIQUE);
    expect(l[0].index).toBe(30);
    expect(l.filter((x) => x.index === 30)).toHaveLength(1);
  });
  it("un stockage abîmé ne casse pas la page", () => {
    expect(lireListe(null)).toEqual([]);
    expect(lireListe("{")).toEqual([]);
    expect(lireListe('{"a":1}')).toEqual([]);
    expect(lireListe(JSON.stringify([a(1), null, { code: 3 }]))).toEqual([a(1)]);
  });
});
