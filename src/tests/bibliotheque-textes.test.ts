import { describe, expect, it } from "vitest";
import { CODES_ARTICLES, articleDuCode, articlesDuCode, rechercherArticles, sommaire } from "@/lib/bibliotheque/textes-articles";

describe("codes article par article", () => {
  it("chaque code annoncé a ses articles, avec un texte", async () => {
    const courts: Record<string, number> = { "gw-iva": 57, "gw-iec": 31, "gw-douane-uemoa": 188, "ci-annexe-2026": 41 };
    for (const c of CODES_ARTICLES) {
      const a = await articlesDuCode(c.id);
      if (courts[c.id]) expect(a, c.id).toHaveLength(courts[c.id]);
      else expect(a.length, c.id).toBeGreaterThan(300);
      expect(a.every((x) => x.texte.length >= 3), c.id).toBe(true);
    }
  });

  it("annexe fiscale 2026 de la Côte d'Ivoire : motifs, texte et tableaux repris", async () => {
    const a = await articlesDuCode("ci-annexe-2026");
    expect(a.map((x) => x.numero)).toEqual(["1er", ...Array.from({ length: 40 }, (_, i) => String(i + 2))]);
    expect(a.every((x) => x.chemin && /A\s?[-–]\s?EXPOSE/.test(x.texte) && /\nB\s?[-–]\s?TEXTE/.test(x.texte))).toBe(true);
    expect(a.some((x) => x.texte.includes("Annexe fiscale à la loi de Finances pour la gestion"))).toBe(false);
    expect(a[14].texte).toContain("supérieure à 20 000 habitants et inférieure à 50 000 habitants : 20 %");
    const r = await rechercherArticles("mobile money", { codes: ["ci-annexe-2026"] });
    expect(r.resultats[0].numero).toBe("7");
  });

  it("retrouve un article par son numéro", async () => {
    const r = await rechercherArticles("article 373", { codes: ["gn-cgi"] });
    expect(r.resultats[0]).toMatchObject({ code: "gn-cgi", numero: "373" });
    const a = await articleDuCode("gn-cgi", r.resultats[0].index);
    expect(a!.article.texte).toContain("dix-huit pourcent (18%)");
  });

  it("un numéro seul suffit, « 1 » vaut « 1er », et un nombre sans article cherche les mots", async () => {
    const r = await rechercherArticles("229", { codes: ["bj-cgi"] });
    expect(r).toMatchObject({ total: 1, parNumero: true });
    expect(r.resultats[0]).toMatchObject({ numero: "229", court: "CGI 2026" });
    expect((await rechercherArticles("1", { codes: ["bj-cgi"] })).resultats[0].numero).toBe("1er");
    expect((await rechercherArticles("159 SEXIES", { codes: ["gn-cgi"] })).parNumero).toBe(true);
    const mots = await rechercherArticles("8 000 000 000", { codes: ["ci-annexe-2026"] });
    expect(mots.parNumero).toBeUndefined();
    expect(mots.total).toBeGreaterThan(0);
    expect((await rechercherArticles("article 9999")).total).toBe(0);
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

describe("inventaire des impôts des codes", () => {
  it("recense pour le Togo les impôts du CGI, pas seulement la TVA et l'IS", async () => {
    const { inventaireDuPays } = await import("@/lib/bibliotheque/inventaire-impots");
    const tg = inventaireDuPays("TG");
    const libelles = tg.map((i) => i.libelle.toLowerCase());
    expect(tg.length).toBeGreaterThanOrEqual(14);
    for (const mot of ["revenu des personnes physiques", "societes", "valeur ajoutee", "patente", "fonciere", "enregistrement", "timbre", "accises"]) {
      expect(libelles.some((l) => l.normalize("NFD").replace(/[\u0300-\u036f]/g, "").includes(mot)), mot).toBe(true);
    }
  });

  it("chaque entrée renvoie à des articles qui existent dans son code", async () => {
    const { inventaireDuPays, paysInventories } = await import("@/lib/bibliotheque/inventaire-impots");
    for (const p of paysInventories()) {
      for (const i of inventaireDuPays(p)) {
        const n = (await articlesDuCode(i.code.id)).length;
        for (const pl of i.plages) {
          expect(pl.premier <= pl.dernier && pl.dernier < n, `${i.code.id} ${i.libelle}`).toBe(true);
        }
      }
    }
  });

  it("couvre les 13 États dont le code est découpé, avec les familles de base", async () => {
    const { paysInventories, matriceFamilles } = await import("@/lib/bibliotheque/inventaire-impots");
    expect(paysInventories().sort()).toEqual(["BF", "BJ", "CD", "CF", "CG", "CM", "GA", "GN", "ML", "NE", "SN", "TD", "TG"].sort());
    const tva = matriceFamilles().find((l) => l.famille === "tva")!;
    expect(Object.values(tva.parPays).filter((x) => x.length > 0).length).toBeGreaterThanOrEqual(10);
  });
});

describe("taux relevés dans les textes", () => {
  it("couvre chaque impôt du CGI togolais et cite un texte connu", async () => {
    const { TAUX_RELEVES, TEXTES_SOURCES, tauxDuPays } = await import("@/lib/bibliotheque/taux-impots");
    const tg = tauxDuPays("TG");
    expect(tg.length).toBeGreaterThanOrEqual(50);
    for (const t of TAUX_RELEVES) {
      expect(TEXTES_SOURCES[t.source], t.objet).toBeDefined();
      expect(t.valeur.length).toBeGreaterThan(0);
      expect(t.validePar).toBeNull();
    }
    const impots = new Set(tg.map((t) => t.impot.toLowerCase()));
    for (const mot of ["irpp", "impôt sur les sociétés", "taxe sur la valeur ajoutée", "patente", "taxe foncière", "taxe d'habitation", "droits d'enregistrement", "droits de timbre", "droits d'accises", "taxe sur les activités financières"]) {
      expect(impots.has(mot), mot).toBe(true);
    }
  });

  it("chaque article cité du CGI béninois 2026 existe dans le code découpé", async () => {
    const { tauxDuPays } = await import("@/lib/bibliotheque/taux-impots");
    const numeros = new Set((await articlesDuCode("bj-cgi")).map((a) => a.numero));
    const bj = tauxDuPays("BJ");
    expect(bj.length).toBeGreaterThanOrEqual(50);
    for (const t of bj) {
      for (const n of t.article.split(/, | et /)) expect(numeros.has(n.trim()), `art. ${n} (${t.objet})`).toBe(true);
    }
  });

  it("chaque article cité du CGI nigérien 2026 existe dans le code découpé", async () => {
    const { tauxDuPays } = await import("@/lib/bibliotheque/taux-impots");
    const numeros = new Set((await articlesDuCode("ne-cgi")).map((a) => a.numero));
    const ne = tauxDuPays("NE").filter((t) => /^ne-(cgi|lfr)-/.test(t.source) && !t.article.startsWith("Ordonnance"));
    expect(ne.length).toBeGreaterThanOrEqual(80);
    expect(tauxDuPays("NE").find((t) => t.objet === "Suppression")?.valeur).toContain("21 août 2026");
    for (const t of ne) {
      expect(t.validePar).toBeNull();
      for (const n of t.article.split(/, | et /)) expect(numeros.has(n.trim()), `art. ${n} (${t.objet})`).toBe(true);
    }
  });

  it("cite, pour le Tchad, des articles qui existent dans le CGI 2026", async () => {
    const { tauxDuPays } = await import("@/lib/bibliotheque/taux-impots");
    const numeros = new Set((await articlesDuCode("td-cgi")).map((a) => a.numero));
    const td = tauxDuPays("TD").filter((t) => t.source === "td-cgi-2026");
    expect(td.length).toBeGreaterThanOrEqual(95);
    for (const t of td) {
      expect(t.validePar).toBeNull();
      for (const n of t.article.split(/, | et /)) expect(numeros.has(n.trim()), `art. ${n} (${t.objet})`).toBe(true);
    }
  });

  it("sépare, pour le Tchad, les taux de 2026 et ceux de la LF 2027", async () => {
    const { tauxDuPays, TEXTES_SOURCES } = await import("@/lib/bibliotheque/taux-impots");
    const td = tauxDuPays("TD");
    const lf = td.filter((t) => t.source === "td-lf-2027");
    expect(TEXTES_SOURCES["td-lf-2027"].enVigueur).toBe("2027-01-01");
    expect(lf.length).toBe(30);
    for (const t of lf) {
      expect(t.validePar).toBeNull();
      expect(t.jusquau).toBeUndefined();
      for (const n of t.article.split(" (")[0].split(/, | et /)) expect(Number(n), t.objet).toBeLessThanOrEqual(67);
    }
    // Chaque valeur de 2026 arrêtée au 31 décembre a sa suite en 2027 dans le même impôt.
    const arretees = td.filter((t) => t.jusquau);
    expect(arretees).toHaveLength(9);
    for (const t of arretees) {
      expect(t.source).toBe("td-cgi-2026");
      expect(t.jusquau).toBe("2026-12-31");
      expect(lf.some((x) => x.impot === t.impot && x.remplace), t.objet).toBe(true);
    }
  });

  it("le CGI tchadien est complet et les lois de finances en annexe gardent leur année", async () => {
    const articles = await articlesDuCode("td-cgi");
    const numeros = new Set(articles.map((a) => a.numero));
    const manquants = Array.from({ length: 1133 }, (_, i) => String(i + 1)).filter((n) => !numeros.has(n));
    expect(manquants).toEqual(["769"]);
    const texte = (n: string) => articles.find((a) => a.numero === n)!.texte;
    expect(texte("679")).toContain("Autocars de plus de 40 places | 48 000");
    expect(texte("44 LF 2026")).toContain("Bières 25% 10%");
    expect(texte("32 LF 2017")).toContain("Union Africaine au taux de 0,2%");
  });

  it("cite, pour le Cameroun, des articles du CGI 2026 ou d'un texte reproduit en annexe", async () => {
    const { tauxDuPays } = await import("@/lib/bibliotheque/taux-impots");
    const articles = await articlesDuCode("cm-cgi");
    const duCode = new Set(articles.filter((a) => a.chemin.startsWith("LIVRE")).map((a) => a.numero));
    const compact = (t: string) => t.toLowerCase().replace(/\s/g, "");
    const cm = tauxDuPays("CM");
    expect(cm.length).toBeGreaterThanOrEqual(125);
    for (const t of cm) {
      expect(t.validePar).toBeNull();
      const annexe = t.article.match(/^(\S+) (?:loi|ordonnance|décret) (n° \S+)$/);
      if (annexe) {
        expect(articles.some((a) => a.numero === annexe[1] && compact(a.chemin).includes(compact(annexe[2]))), t.article).toBe(true);
        continue;
      }
      for (const n of t.article.split(/, | et /)) expect(duCode.has(n.trim()), `art. ${n} (${t.objet})`).toBe(true);
    }
  });

  it("le CGI camerounais garde ses barèmes et sépare la fiscalité locale et les annexes", async () => {
    const articles = await articlesDuCode("cm-cgi");
    const texte = (n: string) => articles.find((a) => a.numero === n && a.chemin.startsWith("LIVRE"))!.texte;
    expect(texte("69")).toContain("Plus de 5 000 000 .............. 35 %");
    expect(texte("142")).toMatch(/Taux général …+\.* 17,5 %/);
    expect(texte("C 49")).toMatch(/^\(1\) La taxe sur la propriété foncière est due annuellement sur les propriétés immobilières/);
    expect(texte("C 40")).toContain("inférieur à 50 millions | 2 000 000");
    expect(articles.filter((a) => a.numero.startsWith("C ")).every((a) => a.chemin.includes("FISCALITE LOCALE"))).toBe(true);
    // Chaque texte reproduit garde son propre titre : la redevance audiovisuelle est une ordonnance de 1989.
    const redevance = articles.find((a) => a.texte.includes("13 000") && a.texte.includes("redevance audiovisuelle"))!;
    expect(redevance.chemin).toContain("ORDONNANCE N° 89/004");
    const { inventaireDuPays } = await import("@/lib/bibliotheque/inventaire-impots");
    const libelles = inventaireDuPays("CM").map((i) => i.libelle.toLowerCase()).join(" ; ");
    for (const mot of ["valeur ajoutee", "patentes", "licences", "impot general synthetique", "propriete fonciere", "centimes additionnels"]) {
      expect(libelles, mot).toContain(mot);
    }
  });

  it("le CGI nigérien, sur deux colonnes, est lu dans l'ordre", async () => {
    const articles = await articlesDuCode("ne-cgi");
    const texte = (n: string) => articles.find((a) => a.numero === n)!.texte;
    expect(texte("419")).toContain("15% des recettes brutes");
    expect(texte("336")).toMatch(/a\) de 10% :\n1° les activités de transport[\s\S]*b\) de 5%[\s\S]*1° le sucre/);
    expect(texte("384")).toContain("Super sans plomb | 75 F / litre");
  });

  it("le CGI guinéen garde ses tableaux et ses articles bis et ter", async () => {
    const articles = await articlesDuCode("gn-cgi");
    const texte = (n: string) => articles.find((a) => a.numero === n)!.texte;
    for (const taux of ["0%", "5%", "8%", "10%", "15%", "20%"]) expect(texte("63")).toContain(`| ${taux}`);
    expect(texte("300 bis")).toContain("Droit fixe = 10 000 000 GNF | Droit proportionnel 15%");
    expect(texte("435")).toContain("a. Produits du tabac et produits du vapotage | 35%");
    for (const n of ["97 A", "159 sexies", "373 ter", "518 sexies F", "522 ter", "609 bis"]) expect(articles.some((a) => a.numero === n), n).toBe(true);
    const rangs = articles.map((a) => parseInt(a.numero, 10));
    expect(rangs.filter((n, i) => i > 0 && n < rangs[i - 1])).toEqual([]);
  });

  it("chaque taux guinéen cite un article présent dans le code", async () => {
    const { tauxDuPays } = await import("@/lib/bibliotheque/taux-impots");
    const numeros = new Set((await articlesDuCode("gn-cgi")).map((a) => a.numero));
    const taux = tauxDuPays("GN");
    expect(taux.length).toBeGreaterThan(90);
    for (const t of taux) for (const n of t.article.split(" et ")) expect(numeros.has(n), `art. ${n} (${t.objet})`).toBe(true);
  });

  it("le CGI gabonais garde ses tableaux et sépare les textes non codifiés", async () => {
    const articles = await articlesDuCode("ga-cgi");
    const duCode = (n: string) => articles.find((a) => a.numero === n && /^livre/i.test(a.chemin))!.texte;
    expect(articles).toHaveLength(1404);
    expect(duCode("174")).toContain("35");
    expect(duCode("605")).toContain("▪ - 2 enfants vivants ou représentés | Exempt | 3% | 6% | 9%");
    expect(duCode("250")).toMatch(/22 ?% \|/);
    const solidarite = articles.find((a) => a.numero === "25" && a.chemin.includes("(CSS)"))!;
    expect(solidarite.chemin).toContain("Textes fiscaux non codifiés");
    expect(solidarite.texte).toContain("1 %");
  });

  it("cite, pour le Gabon, des articles qui existent et date les changements de 2026", async () => {
    const { tauxDuPays, TEXTES_SOURCES } = await import("@/lib/bibliotheque/taux-impots");
    const articles = await articlesDuCode("ga-cgi");
    const ga = tauxDuPays("GA");
    const de = (source: string) => ga.filter((t) => t.source === source);
    expect(de("ga-cgi-2025")).toHaveLength(106);
    expect(de("ga-lf-2026")).toHaveLength(25);
    expect(de("ga-lfr-2026")).toHaveLength(16);
    expect(TEXTES_SOURCES["ga-lf-2026"].enVigueur).toBe("2026-01-01");
    expect(TEXTES_SOURCES["ga-lfr-2026"].enVigueur).toBe("2026-07-17");
    for (const t of ga) expect(t.validePar).toBeNull();
    for (const t of de("ga-cgi-2025")) {
      const [numeros, loi] = t.article.split(", ");
      const annee = loi?.match(/20\d\d/)?.[0];
      for (const n of numeros.split(" et ")) {
        const trouve = articles.some((a) => a.numero === n && (annee ? a.chemin.includes("non codifiés") && a.chemin.includes(annee) : /^livre/i.test(a.chemin)));
        expect(trouve, `art. ${t.article} (${t.objet})`).toBe(true);
      }
    }
    // Une valeur arrêtée est toujours suivie, dans le même impôt ou la taxe qui le remplace.
    const suites: Record<string, string> = { "Contribution pour les ordures ménagères": "Contribution pour l'amélioration du cadre de vie" };
    for (const t of ga.filter((x) => x.jusquau)) {
      expect(["2025-12-31", "2026-07-16"]).toContain(t.jusquau);
      expect(ga.some((x) => x.impot === (suites[t.impot] ?? t.impot) && x.remplace && x.source !== t.source), t.objet).toBe(true);
    }
  });

  it("garde les tableaux et les annexes du code sénégalais", async () => {
    const articles = await articlesDuCode("sn-cgi");
    const texte = (n: string) => articles.find((a) => a.numero === n)!.texte;
    expect(articles.filter((a) => !a.numero.startsWith("Annexe"))).toHaveLength(755);
    expect(texte("173")).toContain("▪ 13 500 001 - 50 000 000 | 40%");
    expect(texte("174")).toContain("▪ 5 | 45% | 800 000 | 3 180 000");
    expect(texte("282")).toContain("▪ 12 000 000 et plus | 36 000");
    expect(texte("346")).toContain("▪ - armes de traite | 15.000 F");
    expect(texte("Annexe II du livre I (licences)")).toContain("▪ Première classe | 175.000 | 130.000 | 90.000 | 30.000");
    expect(texte("Annexe I du livre II (médicaments)")).toContain("▪ 40.14.10.00.00 | Préservatifs");
    expect(articles.some((a) => a.texte.includes("Janvier 2025"))).toBe(false);
  });

  it("cite, pour le Sénégal, des articles qui existent et date les changements", async () => {
    const { tauxDuPays, TEXTES_SOURCES } = await import("@/lib/bibliotheque/taux-impots");
    const numeros = new Set((await articlesDuCode("sn-cgi")).map((a) => a.numero));
    const sn = tauxDuPays("SN");
    const de = (source: string) => sn.filter((t) => t.source === source);
    expect(de("sn-cgi-2025")).toHaveLength(115);
    expect(de("sn-loi-2025-17")).toHaveLength(8);
    expect(de("sn-lf-2026")).toHaveLength(1);
    expect(de("sn-lfr-2026")).toHaveLength(8);
    expect(TEXTES_SOURCES["sn-loi-2025-17"].enVigueur).toBe("2025-10-02");
    expect(TEXTES_SOURCES["sn-lfr-2026"].enVigueur).toBe("2026-11-19");
    for (const t of sn) expect(t.validePar).toBeNull();
    // Loi rectificative mise en vigueur par décret, sans vote : chaque valeur doit être confirmée.
    for (const t of de("sn-lfr-2026")) expect(t.question, t.objet).toBeTruthy();
    for (const t of de("sn-cgi-2025")) {
      for (const n of t.article.split(" et ")) expect(numeros.has(n), `art. ${n} (${t.objet})`).toBe(true);
    }
    // Les deux taxes sur les paiements mobiles laissent la place à la contribution des opérateurs.
    const suites: Record<string, string> = {
      "Taxe sur les transferts d'argent": "Contribution de solidarité économique des opérateurs de monnaie électronique",
      "Prélèvement sur les paiements reçus par transfert d'argent": "Contribution de solidarité économique des opérateurs de monnaie électronique",
    };
    for (const t of sn.filter((x) => x.jusquau)) {
      expect(["2025-10-01", "2026-11-18"]).toContain(t.jusquau);
      expect(sn.some((x) => x.impot === (suites[t.impot] ?? t.impot) && x.remplace && x.source !== t.source), t.objet).toBe(true);
    }
  });

  it("garde les tableaux, les taxes récentes et les textes annexes du code burkinabè", async () => {
    const articles = await articlesDuCode("bf-cgi");
    const code = articles.filter((a) => !a.chemin.startsWith("Textes reproduits"));
    const texte = (n: string) => code.find((a) => a.numero === n)!.texte;
    expect(articles).toHaveLength(1803);
    expect(code).toHaveLength(874);
    expect(new Set(code.map((a) => a.numero)).size).toBe(874);
    expect(texte("263")).toContain("▪ Niveau 1 | Non | Non | 2.000 | 1.500 | 1.000");
    expect(texte("279-5")).toContain("▪ Habitation | 1 000 | 750 | 500");
    expect(texte("478")).toContain("▪ En ligne directe et entre époux | 0 % | 0 % | 1 % | 2 % | 5 %");
    expect(texte("536")).toContain("▪ A | 200 000 | 160 000 | 120 000 | 80 000 | 60 000 | 30 000 | 20 000 | 10 000");
    // La taxe sur les télécommunications a son propre chapitre, à la suite de celle sur les jeux.
    expect(code.find((a) => a.numero === "351")!.chemin).toContain("Taxe spécifique sur les entreprises de télécommunication");
    expect(texte("350")).not.toContain("Chapitre 4");
    // Repère interne de l'extraction : jamais affiché.
    expect(articles.some((a) => `${a.chemin}${a.texte}`.includes("@@"))).toBe(false);
  });

  it("cite, pour le Burkina Faso, des articles qui existent et garde les anciennes valeurs", async () => {
    const { tauxDuPays } = await import("@/lib/bibliotheque/taux-impots");
    const articles = await articlesDuCode("bf-cgi");
    const numeros = new Set(articles.filter((a) => !a.chemin.startsWith("Textes reproduits")).map((a) => a.numero));
    const bf = tauxDuPays("BF");
    const de = (source: string) => bf.filter((t) => t.source === source);
    expect(de("bf-cgi-2026")).toHaveLength(137);
    expect(de("bf-lf-2026")).toHaveLength(2);
    expect(de("bf-cgi-2023")).toHaveLength(4);
    for (const t of bf) expect(t.validePar).toBeNull();
    const annexe = / (de la loi n° 009-2023|du décret n° 2024-0027|du décret sur les taxes minières|du Code minier de 2015, reproduit à la suite du CGI)$/;
    for (const t of de("bf-cgi-2026").filter((x) => !annexe.test(x.article))) {
      for (const n of t.article.split(/ et | à /)) expect(numeros.has(n), `art. ${n} (${t.objet})`).toBe(true);
    }
    // Contribution votée hors du code : à confirmer, comme les tarifs miniers d'un ancien décret.
    for (const t of de("bf-lf-2026")) expect(t.question, t.objet).toBeTruthy();
    for (const t of bf.filter((x) => x.impot === "Droits et redevances miniers")) expect(t.question, t.objet).toBeTruthy();
    for (const t of de("bf-cgi-2023")) {
      expect(["2023-12-31", "2024-12-31", "2025-12-31"]).toContain(t.jusquau);
      expect(bf.some((x) => x.impot === t.impot && x.remplace && x.source === "bf-cgi-2026"), t.objet).toBe(true);
    }
  });

  it("cite, pour le Mali, des articles qui existent et garde les anciennes valeurs", async () => {
    const { tauxDuPays } = await import("@/lib/bibliotheque/taux-impots");
    const articles = await articlesDuCode("ml-cgi");
    const numeros = new Set(articles.filter((a) => !a.chemin.startsWith("Textes reproduits")).map((a) => a.numero));
    const ml = tauxDuPays("ML");
    const de = (source: string) => ml.filter((t) => t.source === source);
    expect(ml).toHaveLength(169);
    expect(de("ml-cgi-2017")).toHaveLength(110);
    for (const t of ml) expect(t.validePar).toBeNull();
    const annexe = / (de la loi n° \d{2,4}-\d+|du texte sur l'importation de véhicules)$/;
    for (const t of de("ml-cgi-2017").filter((x) => !annexe.test(x.article))) {
      for (const n of t.article.split(/ et | à /)) expect(numeros.has(n), `art. ${n} (${t.objet})`).toBe(true);
    }
    // Chaque ancienne valeur est suivie de la nouvelle, dans un texte plus récent.
    const anciennes = ml.filter((t) => t.jusquau);
    expect(anciennes).toHaveLength(9);
    for (const t of anciennes) {
      expect(ml.some((x) => x.impot === t.impot && x.remplace && x.source !== t.source), t.objet).toBe(true);
    }
    // Contributions de 2018 votées pour trois ans : leur fin reste à confirmer.
    for (const t of ml.filter((x) => /pour trois ans à compter de 2018/.test(x.objet))) expect(t.question, t.objet).toBeTruthy();
    expect(ml.find((t) => t.article === "253-AE" && !t.jusquau)?.valeur).toBe("7 %");
  });

  it("donne, pour le Mali, les articles et les tableaux de la page officielle", async () => {
    const articles = await articlesDuCode("ml-cgi");
    const article = (n: string) => articles.find((a) => a.numero === n);
    for (const n of ["12-B", "129-A", "185-B", "253-AE", "66 LPF"]) expect(article(n), n).toBeTruthy();
    expect(article("149-C")?.texte).toContain("150.000 F");
    expect(article("301")?.texte).toContain("18 %");
    expect(articles.some((a) => !a.texte.trim())).toBe(false);
  });

  it("cite, pour la RDC, des articles qui existent et garde les impôts remplacés en 2026", async () => {
    const { tauxDuPays } = await import("@/lib/bibliotheque/taux-impots");
    const articles = await articlesDuCode("cd-code");
    const cd = tauxDuPays("CD");
    const de = (source: string) => cd.filter((t) => t.source === source);
    expect(cd).toHaveLength(170);
    expect(de("cd-code-2023")).toHaveLength(55);
    for (const t of cd) expect(t.validePar).toBeNull();
    // Les numéros se répètent d'un texte à l'autre du Code : on vérifie dans la bonne partie.
    const parties: Record<string, RegExp> = {
      "l'O.-L. n° 69/009": /IMPOTS SUR LES REVENUS/,
      "l'O.-L. n° 10/001": /TAXE SUR LA VALEUR AJOUTEE/,
      "la loi n° 004/2003": /PREMIERE PARTIE : PROCEDURES FISCALES/,
    };
    let verifies = 0;
    for (const t of de("cd-code-2023")) {
      const [liste, texte] = [t.article.split(" de ")[0], t.article.slice(t.article.indexOf(" de ") + 4)];
      const partie = parties[texte];
      if (!partie) continue;
      verifies++;
      const numeros = new Set(articles.filter((a) => partie.test(a.chemin)).map((a) => a.numero));
      for (const n of liste.split(/ et | à /)) expect(numeros.has(n), `art. ${n} (${t.objet})`).toBe(true);
    }
    expect(verifies).toBeGreaterThan(40);
    // Les valeurs lues dans un projet de loi sont toujours signalées.
    for (const t of [...de("cd-plf-2024"), ...de("cd-plf-2025")]) expect(t.question, t.objet).toBeTruthy();
    // Un impôt cédulaire remplacé n'a plus de valeur en cours.
    for (const t of cd.filter((x) => x.impot.endsWith("(jusqu'en 2025)"))) expect(t.jusquau, t.objet).toBe("2025-12-31");
    const necessite = cd.filter((t) => t.objet.startsWith("Produits de première nécessité"));
    expect(necessite.map((t) => [t.valeur, t.jusquau ?? null])).toEqual([["8 %", "2025-12-31"], ["1 %", "2026-08-06"], ["8 %", null]]);
  });

  it("chaque article cité du CGI 2025 existe dans le code découpé", async () => {
    const { tauxDuPays } = await import("@/lib/bibliotheque/taux-impots");
    const numeros = new Set((await articlesDuCode("tg-cgi")).map((a) => a.numero));
    // Les articles créés par une loi de finances postérieure ne sont pas dans l'édition 2025.
    for (const t of tauxDuPays("TG").filter((x) => x.source === "tg-cgi-2025")) {
      for (const n of t.article.split(/ et /)) {
        expect(numeros.has(n.trim()), `art. ${n} (${t.objet})`).toBe(true);
      }
    }
  });

  it("sépare le CGI du Togo de ses procédures, et le code béninois de celui de la CEDEAO", async () => {
    const texte = async (code: string, n: string) => (await articlesDuCode(code)).find((a) => a.numero === n)?.texte ?? "";
    expect(await articlesDuCode("tg-cgi")).toHaveLength(652);
    expect(await articlesDuCode("tg-lpf")).toHaveLength(548);
    expect(await texte("tg-cgi", "233")).toContain("7% de la marge brute");
    expect(await texte("tg-cgi", "253")).toMatch(/^La patente est annuelle/);
    expect(await texte("tg-cgi", "212")).toContain("▪ 0407.11.00.00 | Œufs de volailles");
    expect(await texte("tg-lpf", "103")).toContain("au cordon douanier, 1%");
    expect(await texte("bj-douane", "471")).toMatch(/^\(?nouveau\)/);
    expect(await texte("bj-douane-cedeao", "286")).toContain("envois postaux");
  });
});
