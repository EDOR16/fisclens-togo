import { describe, expect, it } from "vitest";
import { DOUANES_NATIONALES, REGIMES_DOUANIERS, TARIFS, codeTarif, rechercherTec, regimeDe, NOMBRE_LIGNES_TEC_UEMOA } from "@/lib/bibliotheque/douane";
import { articlesDuCode } from "@/lib/bibliotheque/textes-articles";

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
    expect(TARIFS).toHaveLength(4);
  });

  it("chaque code des douanes annoncé est en ligne, articles complets et dans l'ordre", async () => {
    const attendus: Record<string, number> = { "ci-douane": 478, "ml-douane": 462, "gn-douane": 466, "cd-douane": 403 };
    const annonces = DOUANES_NATIONALES.flatMap((d) => (d.codeEnLigne ? [d.codeEnLigne] : []));
    expect(annonces.sort()).toEqual(Object.keys(attendus).sort());
    for (const id of annonces) {
      const n = (await articlesDuCode(id)).map((a) => parseInt(a.numero, 10)).filter((x, i, t) => x !== t[i - 1]);
      expect(n, id).toEqual(Array.from({ length: attendus[id] }, (_, i) => i + 1));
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
