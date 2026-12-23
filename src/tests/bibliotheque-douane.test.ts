import { describe, expect, it } from "vitest";
import { DOUANES_NATIONALES, REGIMES_DOUANIERS, TARIFS, codeTarif, rechercherTec, regimeDe, NOMBRE_LIGNES_TEC_UEMOA } from "@/lib/bibliotheque/douane";
import { articlesDuCode, codeArticles, codesDuPays } from "@/lib/bibliotheque/textes-articles";

describe("régimes douaniers communautaires", () => {
  it("UEMOA : cinq bandes du TEC 2022 et trois prélèvements lus dans le tarif", () => {
    const u = regimeDe("UEMOA")!;
    expect(u.tarif.bandes.map((b) => b.taux)).toEqual([0, 0.05, 0.1, 0.2, 0.35]);
    const total = u.tarif.bandes.reduce((s, b) => s + (b.lignes ?? 0), 0);
    expect(total).toBe(NOMBRE_LIGNES_TEC_UEMOA);
    expect(NOMBRE_LIGNES_TEC_UEMOA).toBe(6381);
    expect(u.prelevements.map((p) => [p.sigle, p.taux])).toEqual([["RS", 0.01], ["PCS", 0.008], ["PC", 0.005]]);
    expect(u.etats).toHaveLength(8);
  });

  it("CEMAC : code révisé de 2019 lu, tarif CEEAC sans taux inventé", () => {
    const c = regimeDe("CEMAC")!;
    expect(c.code.reference).toContain("05/19-UEAC-010 A-CM-33");
    expect(c.code.nombreArticles).toBe(492);
    expect(c.code.structure).toHaveLength(13);
    expect(c.tarif.bandes).toEqual([]);
    expect(c.prelevements).toEqual([]);
    expect(c.etats).toHaveLength(6);
  });

  it("couvre les 14 États des deux unions, sans doublon", () => {
    const etats = REGIMES_DOUANIERS.flatMap((r) => r.etats);
    expect(new Set(etats).size).toBe(14);
  });
});

describe("recherche dans le TEC de l'UEMOA", () => {
  it("par début de code, avec ou sans points", () => {
    const a = rechercherTec("0201");
    const b = rechercherTec("02.01");
    expect(a.total).toBe(3);
    expect(b.total).toBe(3);
    expect(a.lignes[0]).toMatchObject({ code: "0201.10.00.00", droit: 0.2 });
  });

  it("par mots, sans tenir compte des accents ni de la casse", () => {
    const r = rechercherTec("bovine congelees");
    expect(r.total).toBeGreaterThan(0);
    expect(r.lignes.some((l) => l.code === "0202.10.00.00" && l.droit === 0.35)).toBe(true);
  });

  it("limite le nombre de lignes renvoyées mais donne le total", () => {
    const r = rechercherTec("87", 5);
    expect(r.lignes).toHaveLength(5);
    expect(r.total).toBeGreaterThan(5);
    expect(rechercherTec("a").total).toBe(0);
  });
});

describe("tarifs nationaux", () => {
  const ligne = (code: string, tarif: "UEMOA" | "CI" | "GN") => rechercherTec(code, 5, tarif).lignes.find((l) => l.code === code)!;

  it("complète les 27 lignes illisibles du tarif commun", () => {
    expect(ligne("2710.12.40.00", "UEMOA")).toMatchObject({ designation: "Super carburant", droit: 0.1 });
    expect(ligne("2711.13.00.00", "UEMOA").droit).toBe(0);
  });

  it("Côte d'Ivoire : TVA, taxes nationales et écart avec le tarif commun", () => {
    const r = rechercherTec("2203", 5, "CI").lignes[0];
    expect(r.tva).toBe(0.18);
    expect(r.autres!.map((a) => a.sigle)).toContain("TSB");
    expect(ligne("0703.10.00.00", "CI")).toMatchObject({ droit: 0.2, droitCommun: 0.35 });
    expect(ligne("0101.21.00.00", "CI").droitCommun).toBeUndefined();
  });

  it("Guinée : écart signalé, ligne non lue sans valeur inventée", () => {
    expect(ligne("0201.10.00.00", "GN")).toMatchObject({ droit: 0.35, droitCommun: 0.2 });
    const nonLue = ligne("2710.12.10.00", "GN");
    expect(nonLue.droit).toBeNull();
    expect(nonLue.tva).toBeUndefined();
  });

  it("un tarif inconnu retombe sur celui de l'UEMOA", () => {
    expect(codeTarif("XX")).toBe("UEMOA");
    expect(codeTarif("GN")).toBe("GN");
    expect(TARIFS).toHaveLength(9);
  });

  it("code des Comores : articles ajoutés en 2023, article 310 en double, tableau du droit de navigation", async () => {
    const a = await articlesDuCode("km-douane");
    expect(a).toHaveLength(538);
    const texte = (n: string) => a.find((x) => x.numero === n)?.texte ?? "";
    expect(texte("388 decies")).toContain("dépôt spécial");
    expect(texte("310")).toContain("mobile money");
    expect(texte("310")).toContain("[Le document imprime ensuite une seconde rédaction");
    expect(texte("371").split("\n").filter((l) => l.includes(" | "))).toHaveLength(30);
  });

  it("code du Togo : lexique, pages remises dans l'ordre, articles des deux pages absentes signalés", async () => {
    const a = await articlesDuCode("tg-douane");
    expect(a).toHaveLength(402);
    const texte = (n: string) => a.find((x) => x.numero === n)?.texte ?? "";
    expect(texte("Lexique").split("\n").filter((l) => l.startsWith("▪ "))).toHaveLength(78);
    // Les pages 43 et 44 du document sont scannées dans le mauvais ordre.
    expect(texte("94")).toMatch(/à l’importation, avant que [^]*à l'exportation, avant que [^]*invalide une déclaration/);
    expect(texte("107")).toContain("0,35 % du montant");
    expect(texte("358")).toContain("cent mille (100.000) à cinq cent mille (500.000) francs CFA");
    expect(a.filter((x) => x.texte.includes("manque dans le document publié par l’administration")).map((x) => x.numero)).toEqual(["371", "372", "373", "388", "389", "390", "391", "392"]);
  });

  it("les 17 États ont une fiche douane et les six de la CEMAC partagent le même code", async () => {
    expect(new Set(DOUANES_NATIONALES.map((d) => d.pays)).size).toBe(17);
    for (const pays of ["CM", "CF", "CG", "GA", "GQ", "TD"]) {
      expect(codesDuPays(pays).filter((c) => c.douane).map((c) => c.id), pays).toEqual(["cemac-douane"]);
      expect(DOUANES_NATIONALES.find((d) => d.pays === pays)?.codeEnLigne, pays).toBe("cemac-douane");
    }
    for (const d of DOUANES_NATIONALES) if (d.codeImpots) expect(codeArticles(d.codeImpots)?.pays, d.pays).toBe(d.pays);
    const a = await articlesDuCode("cemac-douane");
    expect(a[1].texte).toContain("République du Tchad");
    // Le document imprime deux fois « Article 24 » ; le second est le 25.
    expect(a[24].texte).toContain("les droits de douane sont perçus suivant l’origine des marchandises");
  });

  it("chaque code des douanes annoncé est en ligne, articles complets et dans l'ordre", async () => {
    const attendus: Record<string, number> = { "ci-douane": 478, "ml-douane": 462, "gn-douane": 466, "cd-douane": 403, "sn-douane": 429, "bf-douane": 474, "ne-douane": 382, "gw-douane": 313, "bj-douane": 489, "cemac-douane": 492, "km-douane": 526, "tg-douane": 401 };
    const annonces = [...new Set(DOUANES_NATIONALES.flatMap((d) => (d.codeEnLigne ? [d.codeEnLigne] : [])))];
    expect(annonces.sort()).toEqual(Object.keys(attendus).sort());
    for (const id of annonces) {
      const n = (await articlesDuCode(id)).map((a) => parseInt(a.numero, 10)).filter((x) => !Number.isNaN(x)).filter((x, i, t) => x !== t[i - 1]);
      // L'article 85 manque dans la version portugaise du code de la CEDEAO.
      expect(n, id).toEqual(Array.from({ length: attendus[id] }, (_, i) => i + 1).filter((x) => id !== "gw-douane" || x !== 85));
    }
  });
});

describe("coût d'une importation au Togo", () => {
  const JOUR = "2026-12-19";
  it("calcule dans l'ordre : droits, accise, puis TVA sur le tout", async () => {
    const { coutImportationTogo } = await import("@/lib/bibliotheque/cout-importation");
    // Whisky : DD 20 %, RS 1 %, PCS 0,8 %, PC 0,5 %, PUA 0,2 %, PNS 0,5 % ; accise 60 % ; TVA 18 %.
    const r = coutImportationTogo({ code: "2208.30.00.00", valeur: 1_000_000, origine: "HORS_AFRIQUE", date: JOUR })!;
    const m = Object.fromEntries(r.lignes.map((l) => [l.sigle, l.montant]));
    expect(m).toEqual({ DD: 200_000, RS: 10_000, PCS: 8_000, PC: 5_000, PUA: 2_000, PNS: 5_000, ACC: 738_000, TVA: 354_240 });
    expect(r.totalTaxes).toBe(1_322_240);
    expect(r.acompte!.montant).toBe(19_680);
    expect(r.aPayer).toBe(1_341_920);
  });

  it("retire le PUA pour une origine africaine et la TVA d'un produit exonéré", async () => {
    const { coutImportationTogo } = await import("@/lib/bibliotheque/cout-importation");
    const r = coutImportationTogo({ code: "1006309000", valeur: 1_000_000, origine: "AFRIQUE_HORS_CEDEAO", exonereTva: true, date: JOUR })!;
    expect(r.lignes.map((l) => l.sigle)).toEqual(["DD", "RS", "PCS", "PC", "PNS"]);
  });

  it("applique l'annexe TVA du CGI 2025, et signale les exonérations partielles", async () => {
    const { coutImportationTogo } = await import("@/lib/bibliotheque/cout-importation");
    const { ligneTec } = await import("@/lib/bibliotheque/douane");
    const { CODES_ANNEXE_TVA_TOGO } = await import("@/lib/bibliotheque/exonerations-tva-togo");
    expect(CODES_ANNEXE_TVA_TOGO).toHaveLength(368);
    const tva = (code: string) => {
      const r = coutImportationTogo({ code, valeur: 1_000_000, origine: "HORS_AFRIQUE", date: JOUR })!;
      return [r.lignes.some((l) => l.sigle === "TVA"), r.notes.some((n) => n.fr.includes("annexe TVA"))];
    };
    expect(tva("3102.10.00.00")).toEqual([false, true]); // urée
    expect(tva("1006.30.90.00")).toEqual([true, true]); // riz : sauf riz de luxe
    expect(tva("2523.29.00.00")).toEqual([true, false]);
    // Deux codes de l'annexe n'existent plus dans le tarif SH 2022.
    expect(CODES_ANNEXE_TVA_TOGO.filter((c) => c.length === 13 && !ligneTec(c))).toEqual(["2939.40.00.00", "8443.90.00.00"]);
  });

  it("applique les abattements de véhicules jusqu'au 31 décembre 2026 seulement", async () => {
    const { coutImportationTogo } = await import("@/lib/bibliotheque/cout-importation");
    const { ligneTec, rechercherTec } = await import("@/lib/bibliotheque/douane");
    const code = "8703.23.19.00";
    expect(rechercherTec(code, 1).total).toBe(1);
    expect(ligneTec(code)).not.toBeNull();
    const d = { code, valeur: 10_000_000, origine: "HORS_AFRIQUE" as const };
    const neuf = coutImportationTogo({ ...d, etat: "NEUF", date: "2026-12-31" })!;
    expect(neuf.valeurRetenue).toBe(2_000_000);
    expect(neuf.lignes.some((l) => l.sigle === "TVA" || l.sigle === "PNS")).toBe(false);
    expect(neuf.acompte).toBeNull();
    expect(coutImportationTogo({ ...d, etat: "ELECTRIQUE_NEUF", date: JOUR })!.aPayer).toBe(0);
    expect(coutImportationTogo({ ...d, code: "8703.23.20.00", etat: "PLUS_5_ANS", date: JOUR })!.valeurRetenue).toBe(10_000_000);
    // Un code « Usagés » avec l'état « neuf » n'ouvre pas droit à l'abattement.
    const contraire = coutImportationTogo({ ...d, code: "8703.23.20.00", etat: "NEUF", date: JOUR })!;
    expect(contraire.valeurRetenue).toBe(10_000_000);
    expect(contraire.notes.some((n) => n.fr.includes("ne correspond pas"))).toBe(true);
    expect(ligneTec("8703.23.20.00")!.contexte).toBe("");
    expect(ligneTec("8703.22.20.00")!.designation).toBe("· Usagés");
    const apres = coutImportationTogo({ ...d, etat: "NEUF", date: "2027-01-01" })!;
    expect(apres.valeurRetenue).toBe(10_000_000);
    expect(apres.notes[0].fr).toContain("2026");
  });

  it("ne garde que les prélèvements communautaires pour le matériel agricole", async () => {
    const { coutImportationTogo } = await import("@/lib/bibliotheque/cout-importation");
    const { rechercherTec } = await import("@/lib/bibliotheque/douane");
    const r = coutImportationTogo({ code: rechercherTec("8432", 1).lignes[0].code, valeur: 1_000_000, origine: "HORS_AFRIQUE", date: JOUR })!;
    expect(r.lignes.map((l) => l.sigle)).toEqual(["PCS", "PC", "PUA"]);
  });

  it("tient à part ce dont l'assiette n'est pas écrite, et refuse une demande invalide", async () => {
    const { coutImportationTogo, lireDemande } = await import("@/lib/bibliotheque/cout-importation");
    const r = coutImportationTogo({ code: "2523.29.00.00", valeur: 1_000_000, origine: "HORS_AFRIQUE", poidsKg: 10_500, date: JOUR })!;
    expect(r.aConfirmer.map((l) => [l.sigle, l.montant])).toEqual([["RIV", 7_500], ["RI", 5_000], ["TPI", 22_000], ["TP", 2_200]]);
    expect(r.notes.some((n) => n.fr.includes("20 %"))).toBe(true); // écart avec le tarif du portail
    expect(coutImportationTogo({ code: "9999.99.99.99", valeur: 1, origine: "HORS_AFRIQUE" })).toBeNull();
    const lire = (o: Record<string, string>) => lireDemande({ get: (k) => o[k] ?? null });
    expect(lire({ code: "2523.29.00.00", valeur: "1 000 000" })!.valeur).toBe(1_000_000);
    expect(lire({ code: "2523.29.00.00", valeur: "-5" })).toBeNull();
    expect(lire({ code: "2523.29.00.00", valeur: "abc" })).toBeNull();
  });

  it("signale 66 écarts avec le tarif publié par le portail togolais", async () => {
    const ecarts = (await import("@/data/douane/tarif-tg-ecarts.json")).default.ecarts as Record<string, number>;
    const { ligneTec } = await import("@/lib/bibliotheque/douane");
    expect(Object.keys(ecarts)).toHaveLength(66);
    for (const [c, v] of Object.entries(ecarts)) expect(ligneTec(c)!.droit, c).not.toBe(v / 100);
  });
});

describe("coût d'une importation au Sénégal", () => {
  const calcul = async (d: Record<string, unknown>) => {
    const { coutImportation } = await import("@/lib/bibliotheque/cout-importation");
    return coutImportation({ pays: "SN", valeur: 1_000_000, origine: "HORS_AFRIQUE", ...d } as never)!;
  };

  it("retrouve les taux cumulés publiés par la douane pour les utilitaires et les tracteurs", async () => {
    // Questions fréquentes de juillet 2026 : 35,79 % et 38,01 % ; 29,84 % et 31,96 %.
    expect((await calcul({ code: "8704.21.19.90", etat: "NEUF" })).totalTaxes).toBe(357_900);
    expect((await calcul({ code: "8704.21.20.00", etat: "USAGE" })).totalTaxes).toBe(380_100);
    const { ligneTec } = await import("@/lib/bibliotheque/douane");
    expect(ligneTec("8701.21.10.00")!.droit).toBe(0.05);
    expect((await calcul({ code: "8701.21.10.00" })).totalTaxes).toBe(298_400);
    expect((await calcul({ code: "8701.21.20.00" })).totalTaxes).toBe(319_600);
  });

  it("calcule la TVA des voitures sans l'erreur du document officiel", async () => {
    // 24,7 + accise 12,1 + enregistrement 1,21 + TVA 18 % de 133,1 = 23,958 (le document écrit 23,58).
    const r = await calcul({ code: "8703.23.19.00", etat: "NEUF" });
    expect(r.lignes.find((l) => l.sigle === "TVA")!.montant).toBe(239_580);
    expect(r.totalTaxes).toBe(619_680);
    expect((await calcul({ code: "8703.23.20.00", etat: "USAGE" })).totalTaxes).toBe(643_880);
  });

  it("retient l'état écrit dans le tarif, et le COSEC par mer seulement", async () => {
    const r = await calcul({ code: "8703.23.20.00", etat: "NEUF", mer: false });
    expect(r.lignes.find((l) => l.sigle === "DE")!.taux).toBe(0.03);
    expect(r.notes.some((n) => n.fr.includes("ne correspond pas"))).toBe(true);
    expect(r.lignes.some((l) => l.sigle === "COSEC")).toBe(false);
  });

  it("suit la liste officielle des cosmétiques", async () => {
    const { taxeSpecifiqueSenegal } = await import("@/lib/bibliotheque/accises-senegal");
    const { rechercherTec } = await import("@/lib/bibliotheque/douane");
    const codes = ["3303", "3304", "3305", "3306", "3307", "3401"].flatMap((p) => rechercherTec(p, 60).lignes.map((l) => l.code).filter((c) => c.startsWith(p)));
    const taxes = codes.filter((c) => taxeSpecifiqueSenegal(c));
    // Les 20 codes du tableau annexé à la note de service de la DGD.
    expect(taxes.sort()).toEqual(
      "3303.00.10.00 3303.00.20.00 3303.00.90.00 3304.10.00.00 3304.20.00.00 3304.30.00.00 3304.91.00.00 3304.99.00.00 3305.10.00.00 3305.20.00.00 3305.30.00.00 3305.90.00.00 3306.10.00.00 3306.90.00.00 3307.10.00.00 3307.20.00.00 3307.30.00.00 3401.11.90.00 3401.19.20.00 3401.19.90.00".split(" ")
    );
  });

  it("taxe la farine à 6 %, l'alcool à 65 %, et tient l'acompte à part", async () => {
    const farine = await calcul({ code: "1101.00.00.00" });
    expect(farine.lignes.find((l) => l.sigle === "TVA")!.taux).toBe(0.06);
    const whisky = await calcul({ code: "2208.30.00.00" });
    expect(whisky.lignes.find((l) => l.sigle === "TSP")!.montant).toBe(786_500);
    expect(whisky.aConfirmer.map((l) => [l.sigle, l.montant])).toEqual([["BIC", 36_300], ["PCF", 145_200]]);
    expect(whisky.aPayer).toBe(whisky.totalTaxes);
  });

  it("lit le pays et le transport du formulaire ; le Togo reste le pays par défaut", async () => {
    const { lireDemande } = await import("@/lib/bibliotheque/cout-importation");
    const lire = (o: Record<string, string>) => lireDemande({ get: (k) => o[k] ?? null })!;
    expect(lire({ code: "1", valeur: "5", pays: "SN", transport: "AUTRE", etat: "USAGE" })).toMatchObject({ pays: "SN", mer: false, etat: "USAGE" });
    expect(lire({ code: "1", valeur: "5" })).toMatchObject({ pays: "TG", mer: true });
  });
});

describe("coût d'une importation au Burkina Faso", () => {
  const calcul = async (d: Record<string, unknown>) => {
    const { coutImportation } = await import("@/lib/bibliotheque/cout-importation");
    return coutImportation({ pays: "BF", valeur: 1_000_000, origine: "HORS_AFRIQUE", ...d } as never)!;
  };

  it("exonère le riz de TVA d'après la liste du CGI", async () => {
    const r = await calcul({ code: "1006.30.90.00" });
    // 10 % + 1 % + 0,8 % + 0,5 %
    expect(r.totalTaxes).toBe(123_000);
    expect(r.notes.some((n) => n.fr.includes("exonérés de TVA"))).toBe(true);
  });

  it("assoit les taxes du CGI sur la valeur et tous les droits, puis la TVA sur le tout", async () => {
    const voiture = await calcul({ code: "8703.23.19.00", treizeChevaux: true });
    expect(voiture.lignes.find((l) => l.sigle === "TVT")!.montant).toBe(61_150); // 5 % de 1 223 000
    expect(voiture.lignes.find((l) => l.sigle === "TVA")!.montant).toBe(231_147); // 18 % de 1 284 150
    expect(voiture.totalTaxes).toBe(515_297);
    const whisky = await calcul({ code: "2208.30.00.00" });
    expect(whisky.totalTaxes).toBe(1_453_338); // 223 000 + 856 100 + 374 238
    expect(whisky.aConfirmer.map((l) => [l.sigle, l.montant])).toEqual([["AIB 1 %", 24_533], ["AIB 5 %", 122_667]]);
  });

  it("ne retire pas la TVA du matériel solaire sans la case cochée", async () => {
    const sans = await calcul({ code: "8541.43.00.00" });
    expect(sans.lignes.some((l) => l.sigle === "TVA")).toBe(true);
    expect(sans.notes.some((n) => n.fr.includes("ANEREE"))).toBe(true);
    expect((await calcul({ code: "8541.43.00.00", exonereTva: true })).lignes.some((l) => l.sigle === "TVA")).toBe(false);
  });

  it("chaque code exonéré existe au tarif, et l'article 9 suit la loi signée", async () => {
    const liste = (await import("@/data/douane/tva-bf-exonerations.json")).default;
    const tec = (await import("@/data/douane/tec-uemoa-2022.json")).default.lignes as unknown as [string][];
    const codes = tec.map((l) => l[0].replace(/\D/g, ""));
    for (const p of [...liste.oui, ...liste.partiel, ...liste.solaire]) expect(codes.some((c) => c.startsWith(p)), p).toBe(true);
    const code = (await import("@/data/textes/bf-douane.json")).default.articles as unknown as [string, string, string][];
    expect(code[8][2]).toContain("sortent du territoire douanier national");
  });
});

describe("coût d'une importation au Mali", () => {
  const calcul = async (d: Record<string, unknown>) => {
    const { coutImportation } = await import("@/lib/bibliotheque/cout-importation");
    return coutImportation({ pays: "ML", valeur: 1_000_000, origine: "HORS_AFRIQUE", ...d } as never)!;
  };
  const sigles = (r: { lignes: { sigle: string }[] }) => r.lignes.map((l) => l.sigle);

  it("assoit l'ISCP sur la valeur et les droits, puis la TVA sur le tout", async () => {
    const r = await calcul({ code: "2208.30.00.00" });
    // 223 000 + 50 % de 1 223 000 + 18 % de 1 834 500
    expect(r.lignes.find((l) => l.sigle === "ISCP")!.montant).toBe(611_500);
    expect(r.lignes.find((l) => l.sigle === "TVA")!.montant).toBe(330_210);
    expect(r.totalTaxes).toBe(1_164_710);
    expect(r.aConfirmer[0].montant).toBe(91_725); // 5 % de 1 834 500, hors total
    expect(r.notes.some((n) => n.fr.includes("2 000 FCFA par litre"))).toBe(true);
  });

  it("applique la TVA réduite aux ordinateurs et l'exonération aux médicaments", async () => {
    const ordinateur = await calcul({ code: "8471.30.90.00" });
    expect(ordinateur.lignes.find((l) => l.sigle === "TVA")!.taux).toBe(0.05);
    expect(sigles(await calcul({ code: "3004.10.00.00" }))).not.toContain("TVA");
    expect(sigles(await calcul({ code: "1006.30.90.00" }))).toContain("TVA");
  });

  it("retire droit de douane et TVA du matériel solaire seulement si la case est cochée", async () => {
    expect(sigles(await calcul({ code: "8504.40.10.00" }))).toEqual(["DD", "RS", "PCS", "PC-AES", "TVA"]);
    const r = await calcul({ code: "8504.40.10.00", exonereTva: true });
    expect(sigles(r)).toEqual(["RS", "PCS", "PC-AES"]);
    expect(r.totalTaxes).toBe(23_000);
  });

  it("n'utilise que des codes du tarif, une seule fois chacun, et des prefixes d'ISCP qui existent", async () => {
    const { source: _s, note: _n, conversions: _c, sansEquivalent, ...regimes } = (await import("@/data/douane/tva-ml.json")).default;
    const tec = (await import("@/data/douane/tec-uemoa-2022.json")).default.lignes as unknown as [string][];
    const codes = new Set(tec.map((l) => l[0].replace(/\D/g, "")));
    const tous = Object.values(regimes).flat();
    expect(new Set(tous).size).toBe(tous.length);
    for (const c of tous) expect(codes.has(c), c).toBe(true);
    for (const c of sansEquivalent) expect(tous).not.toContain(c);
    const { taxeMali } = await import("@/lib/bibliotheque/accises-mali");
    const taux = (c: string) => taxeMali(c)?.taux ?? null;
    expect([taux("2009.89.39.00"), taux("2009.89.31.00"), taux("2202.99.10.00"), taux("2402.20.00.00"), taux("3923.21.00.00"), taux("9301.10.00.00"), taux("8704.21.10.00")]).toEqual([0.12, null, 0.15, 0.45, 0.1, null, null]);
    for (const t of new Set(tec.map((l) => taxeMali(l[0])).filter(Boolean))) for (const p of t!.prefixes) expect(tec.some((l) => l[0].startsWith(p)), p).toBe(true);
  });
});

describe("coût d'une importation au Niger", () => {
  const calcul = async (d: Record<string, unknown>) => {
    const { coutImportation } = await import("@/lib/bibliotheque/cout-importation");
    return coutImportation({ pays: "NE", valeur: 1_000_000, origine: "HORS_AFRIQUE", ...d } as never)!;
  };
  const sigles = (r: { lignes: { sigle: string }[] }) => r.lignes.map((l) => l.sigle);

  it("enchaîne droits, accise, TVA puis précompte TVA comprise", async () => {
    const r = await calcul({ code: "2208.30.00.00" });
    // 223 000 ; 50 % de 1 223 000 = 611 500 ; 19 % de 1 834 500 = 348 555 ; 3 % de 2 183 055
    expect(r.lignes.map((l) => l.montant)).toEqual([200_000, 10_000, 8_000, 5_000, 611_500, 348_555]);
    expect(r.totalTaxes).toBe(1_183_055);
    expect(r.acompte!.montant).toBe(65_492);
    expect(r.aPayer).toBe(1_248_547);
    const a = Object.fromEntries(r.aConfirmer.map((l) => [l.sigle, l.montant]));
    expect(a).toEqual({ FSSP: 120_000, PUA: 2_000, "Précompte 5 %": 109_153, "Retenue de conformité": 218_306 });
  });

  it("riz exonéré, riz de luxe hors total, sucre à 5 %, lait infantile exonéré", async () => {
    const riz = await calcul({ code: "1006.30.90.00" });
    expect(sigles(riz)).toEqual(["DD", "RS", "PCS", "PC-AES"]);
    expect(riz.aConfirmer[0]).toMatchObject({ sigle: "TVA", montant: 213_370 });
    expect((await calcul({ code: "1701.99.10.00" })).lignes.find((l) => l.sigle === "TVA")!.taux).toBe(0.05);
    expect(sigles(await calcul({ code: "1901.10.00.00" }))).not.toContain("TVA");
    // 1901.90.99 : retiré de la liste des exonérations le 21/08/2026.
    expect((await calcul({ code: "1901.90.99.00" })).lignes.find((l) => l.sigle === "TVA")!.taux).toBe(0.19);
  });

  it("camion neuf exonéré de droit et de TVA, camion usagé et voiture taxés", async () => {
    expect(sigles(await calcul({ code: "8704.21.19.90" }))).toEqual(["RS", "PCS", "PC-AES"]);
    expect(sigles(await calcul({ code: "8704.21.20.00" }))).toEqual(["DD", "RS", "PCS", "PC-AES", "TVA"]);
    expect(sigles(await calcul({ code: "8703.23.19.00" }))).toContain("ACC");
  });

  it("donne la taxe pétrolière par litre et l'huile alimentaire avec accise et TVA réduite", async () => {
    const r = await calcul({ code: "2710.12.40.00" });
    expect(r.notes.some((n) => n.fr.includes("75 FCFA par litre"))).toBe(true);
    const huile = await calcul({ code: "1511.90.91.00" });
    expect(huile.lignes.filter((l) => ["ACC", "TVA"].includes(l.sigle)).map((l) => l.taux)).toEqual([0.15, 0.05]);
    expect(sigles(await calcul({ code: "1511.90.10.00" }))).not.toContain("ACC");
  });

  it("n'utilise que des préfixes qui existent dans le tarif", async () => {
    const { PREFIXES_NIGER: P } = await import("@/lib/bibliotheque/accises-niger");
    const tec = (await import("@/data/douane/tec-uemoa-2022.json")).default.lignes as unknown as [string][];
    const tous = Object.values(P).flatMap((v) => (v as unknown[]).flatMap((x) => (typeof x === "string" ? [x] : (x as { prefixes: string[] }).prefixes)));
    for (const p of tous) expect(tec.some((l) => l[0].startsWith(p)), p).toBe(true);
  });
});

describe("coût d'une importation en Guinée-Bissau", () => {
  const calcul = async (d: Record<string, unknown>) => {
    const { coutImportation } = await import("@/lib/bibliotheque/cout-importation");
    return coutImportation({ pays: "GW", valeur: 1_000_000, origine: "HORS_AFRIQUE", ...d } as never)!;
  };
  const sigles = (r: { lignes: { sigle: string }[] }) => r.lignes.map((l) => l.sigle);
  const taux = (r: { lignes: { sigle: string; taux: number | null }[] }, s: string) => r.lignes.find((l) => l.sigle === s)?.taux;

  it("enchaîne droits, accise puis TVA, avec l'acompte sur la valeur en douane", async () => {
    const r = await calcul({ code: "2208.30.00.00" });
    // 225 000 ; 45 % de 1 225 000 = 551 250 ; 19 % de 1 776 250 = 337 488
    expect(r.lignes.map((l) => l.montant)).toEqual([200_000, 10_000, 10_000, 5_000, 551_250, 337_488]);
    expect(r.totalTaxes).toBe(1_113_738);
    expect(r.acompte!.montant).toBe(30_000);
    expect(r.aPayer).toBe(1_143_738);
    expect(Object.fromEntries(r.aConfirmer.map((l) => [l.sigle, l.montant]))).toEqual({ "IEC, loi 6/2022": 612_500, "ACI 7 %": 70_000, "Taxe additionnelle": 300_000 });
    expect(taux(await calcul({ code: "2208.40.00.00" }), "IEC")).toBe(0.4);
  });

  it("applique la TVA réduite, l'exonération et la taxe sur les matériaux", async () => {
    const riz = await calcul({ code: "1006.30.90.00" });
    expect(taux(riz, "IVA")).toBe(0.1);
    expect(riz.notes.some((n) => n.fr.includes("100 FCFA par kg"))).toBe(true);
    expect(sigles(await calcul({ code: "3004.20.00.00" }))).toEqual(["DD", "RS", "PCS", "PC"]);
    // Ciment : 350 000 + 25 000 + 20 000 ; 19 % de 1 395 000
    const ciment = await calcul({ code: "2523.29.00.00" });
    expect(ciment.lignes.slice(-2).map((l) => [l.sigle, l.montant])).toEqual([["TDUS", 20_000], ["IVA", 265_050]]);
    // Le lait était à 10 % avant l'IVA : l'annexe I ne le cite plus.
    expect(taux(await calcul({ code: "0402.10.21.00" }), "IVA") ?? 0.19).toBe(0.19);
  });

  it("carburants : sans RS ni PCS, accise propre et base par litre", async () => {
    const r = await calcul({ code: "2710.12.50.00" });
    expect(sigles(r)).toEqual(["DD", "PC", "IEC", "IVA"]);
    expect(taux(r, "IEC")).toBe(0.15);
    expect(r.notes.some((n) => n.fr.includes("420,85 FCFA par litre"))).toBe(true);
    expect(taux(await calcul({ code: "2710.19.21.00" }), "IEC")).toBe(0.1);
  });

  it("contient déjà les hausses de droits d'avril 2024 (ordre de service GDGA 04/24)", async () => {
    const { ligneTec } = await import("@/lib/bibliotheque/douane");
    for (const c of ["1902.11.00.00", "2103.90.91.00", "2104.10.10.00", "2202.10.00.00", "2523.29.00.00", "3208.20.20.00", "3210.00.10.00"]) expect(ligneTec(c)!.droit, c).toBe(0.35);
  });

  it("n'utilise que des préfixes qui existent dans le tarif", async () => {
    const { PREFIXES_GUINEE_BISSAU: P } = await import("@/lib/bibliotheque/accises-guinee-bissau");
    const tec = (await import("@/data/douane/tec-uemoa-2022.json")).default.lignes as unknown as [string][];
    const tous = Object.values(P).flatMap((v) => (v as unknown[]).flatMap((x) => (typeof x === "string" ? [x] : (x as { prefixes: string[] }).prefixes)));
    for (const p of tous) expect(tec.some((l) => l[0].startsWith(p)), p).toBe(true);
  });

  it("lit les codes portugais article par article", async () => {
    const article = async (id: string, n: string) => (await articlesDuCode(id)).find((a) => a.numero === n)?.texte ?? "";
    expect(await article("gw-iva", "18")).toContain("a taxa de 19%");
    expect(await article("gw-iva", "37")).toContain("FCFA 40.000.000");
    expect(await article("gw-iva", "Lei 4/2022, 6")).toContain("taxa forfetária adicional de 30%");
    expect(await article("gw-iec", "Anexo")).toContain("FCFA 650/20 unid.");
    expect(await articlesDuCode("gw-douane-uemoa")).toHaveLength(188);
  });
});

describe("coût d'une importation au Bénin", () => {
  const calcul = async (d: Record<string, unknown>) => {
    const { coutImportation } = await import("@/lib/bibliotheque/cout-importation");
    return coutImportation({ pays: "BJ", valeur: 1_000_000, origine: "HORS_AFRIQUE", ...d } as never)!;
  };
  const sigles = (r: { lignes: { sigle: string }[] }) => r.lignes.map((l) => l.sigle);
  const ligne = (r: { lignes: { sigle: string; montant: number }[] }, s: string) => r.lignes.find((l) => l.sigle === s)?.montant;

  it("refait le cas n° 1 de la brochure de la douane (pain d'épices)", async () => {
    const r = await calcul({ code: "1905.20.00.00" });
    expect(r.lignes.map((l) => [l.sigle, l.montant])).toEqual([
      ["DD", 200_000], ["RS", 10_000], ["PCS", 8_000], ["PC", 5_000], ["PS", 2_000], ["RAU", 5_000], ["TVA", 221_400],
    ]);
    expect(r.acompte!.montant).toBe(12_300);
    // Brochure : 473 700 FCFA avec l'AIB à 1 %, redevance informatique de 10 000 comprise.
    expect(r.aPayer + r.aConfirmer.find((l) => l.sigle === "RI")!.montant).toBe(473_700);
  });

  it("ajoute la taxe sur les produits spécifiques avant la TVA", async () => {
    const r = await calcul({ code: "2205.10.00.00" });
    // 15 % de 1 230 000 ; TVA sur 1 414 500
    expect(ligne(r, "TPS")).toBe(184_500);
    expect(ligne(r, "TVA")).toBe(254_610);
    expect(r.acompte!.montant).toBe(14_145);
  });

  it("suit l'origine, l'exonération de TVA et la taxe sur les grosses cylindrées", async () => {
    expect(sigles(await calcul({ code: "1905.20.00.00", origine: "AFRIQUE_HORS_CEDEAO" }))).not.toContain("PS");
    expect(sigles(await calcul({ code: "3004.90.90.00" }))).not.toContain("TVA");
    expect(sigles(await calcul({ code: "1001.99.00.00" }))).not.toContain("TVA");
    const riz = await calcul({ code: "1006.30.90.00" });
    expect(sigles(riz)).toContain("TVA");
    expect(riz.notes.some((n) => n.fr.includes("produit au Bénin"))).toBe(true);
    expect(sigles(await calcul({ code: "8703.23.20.00", treizeChevaux: true }))).toContain("TVT");
    expect(sigles(await calcul({ code: "8703.23.20.00" }))).not.toContain("TVT");
  });
});

describe("coût d'une importation en Côte d'Ivoire", () => {
  const calcul = async (d: Record<string, unknown>) => {
    const { coutImportation } = await import("@/lib/bibliotheque/cout-importation");
    return coutImportation({ pays: "CI", valeur: 1_000_000, origine: "HORS_AFRIQUE", ...d } as never)!;
  };
  it("prend droit, prélèvements et TVA dans le tarif ivoirien", async () => {
    const r = await calcul({ code: "2203.00.10.00" });
    // 200 000 + 10 000 + 8 000 + 5 000 + 2 000 ; TVA 18 % de 1 225 000
    expect(r.lignes.map((l) => [l.sigle, l.montant])).toEqual([["DD", 200_000], ["RST", 10_000], ["PCS", 8_000], ["PCC", 5_000], ["PUA", 2_000], ["TVA", 220_500]]);
    expect(r.notes.some((n) => n.fr.includes("TSB 17 (taxe spéciale sur les boissons)"))).toBe(true);
    expect(r.acompte).toBeNull();
  });
  it("suit la TVA à 0 % du tarif et l'origine", async () => {
    const r = await calcul({ code: "3004.90.90.00", origine: "AFRIQUE_HORS_CEDEAO" });
    expect(r.lignes.map((l) => l.sigle)).toEqual(["DD", "RST", "PCS", "PCC"]);
  });
});

describe("coût d'une importation en Guinée", () => {
  const calcul = async (d: Record<string, unknown>) => {
    const { coutImportation } = await import("@/lib/bibliotheque/cout-importation");
    return coutImportation({ pays: "GN", valeur: 1_000_000, origine: "HORS_AFRIQUE", ...d } as never)!;
  };
  it("enchaîne droits, accise du tarif puis TVA", async () => {
    const r = await calcul({ code: "2203.00.10.00" });
    // 200 000 + 20 000 + 5 000 + 2 500 ; accise 47 % de 1 227 500 = 576 925 ; TVA 18 % de 1 804 425
    expect(r.lignes.map((l) => [l.sigle, l.montant])).toEqual([["DD", 200_000], ["RTL", 20_000], ["PC", 5_000], ["CA", 2_500], ["AC", 576_925], ["TVA", 324_797]]);
    expect(r.aConfirmer[0].montant).toBe(100_000);
  });
  it("laisse de côté l'accise au litre et suit l'exonération du tarif", async () => {
    const gasoil = await calcul({ code: "2710.19.21.00" });
    expect(gasoil.lignes.map((l) => l.sigle)).not.toContain("AC");
    expect(gasoil.notes.some((n) => n.fr.includes("224"))).toBe(true);
    expect((await calcul({ code: "1006.30.90.00" })).lignes.map((l) => l.sigle)).toEqual(["DD", "RTL", "PC", "CA"]);
  });
});
