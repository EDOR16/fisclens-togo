import { describe, it, expect } from "vitest";
import {
  calculerSanction,
  simulerControleOTR,
  type CalculSanctionInput,
} from "@/lib/fiscal/sanctions-lpf";
import { calculatePenalitesRetard } from "@/lib/fiscal/togo-rules";
import textes from "@/data/textes/tg-lpf.json";

const M = 1_000_000;
const sanction = (input: Partial<CalculSanctionInput> & Pick<CalculSanctionInput, "type">) =>
  calculerSanction({ baseDroitsRappeles: M, ...input });

describe("Sanctions LPF Togo (édition 2025)", () => {
  describe("Le texte cité contient bien les valeurs du barème", () => {
    const articles = textes.articles as unknown as [string, string, string][];
    it.each([
      ["113", ["deux millions (2 000 000)", "un million (1 000 000)", "trois cent mille (300 000)", "vingt-cinq mille (25 000)", "majorée de 10% des sommes dues", "la majoration est de 20%"]],
      ["115", ["10% du montant des sommes", "à raison de 1%", "mille (1 000) francs CFA", "commencée est comptée entièrement"]],
      ["116", ["majoration de 10 %", "ne peut être cumulée avec celle prévue à l'article 115"]],
      ["117", ["majoré de 20%", "portée à 40% en ce qui concerne la TVA"]],
      ["118", ["majorés de 40%", "60% en matière de TVA", "portée à 80%"]],
      ["123", ["deux millions (2 000 000)", "quatre millions (4 000 000)", "égale au montant des dividendes versés annuellement avec un minimum de 2 000 000 et un maximum de 20 000 000"]],
      ["125", ["50% des sommes versées ou reçues"]],
      ["131", ["égale au montant des retenues non effectuées"]],
    ])("art. %s", (numero, extraits) => {
      const texte = articles.find((a) => String(a[0]) === numero)?.[2] ?? "";
      for (const extrait of extraits) expect(texte).toContain(extrait);
    });
  });

  describe("Insuffisance, mauvaise foi, manœuvres (art. 117 et 118)", () => {
    it.each([
      ["DECLARATION_INSUFFISANTE_BONNE_FOI", false, 20, "LPF art. 117"],
      ["DECLARATION_INSUFFISANTE_BONNE_FOI", true, 40, "LPF art. 117"],
      ["DECLARATION_INSUFFISANTE_MAUVAISE_FOI", false, 40, "LPF art. 118"],
      ["DECLARATION_INSUFFISANTE_MAUVAISE_FOI", true, 60, "LPF art. 118"],
      ["MANOEUVRES_FRAUDULEUSES", false, 80, "LPF art. 118"],
      ["MANOEUVRES_FRAUDULEUSES", true, 80, "LPF art. 118"],
    ] as const)("%s, TVA %s : %i %%", (type, tva, pct, article) => {
      const r = sanction({ type, tva });
      expect(r.majorationPct).toBe(pct);
      expect(r.totalSanction).toBe(pct * 10_000);
      expect(r.totalAvecDroits).toBe(M + pct * 10_000);
      expect(r.article).toBe(article);
    });
  });

  describe("Retard de paiement (art. 115 et 116)", () => {
    it.each([
      [M, 1, 100_000, 0], // 10 %, sans minimum ajouté
      [M, 2, 100_000, 10_000],
      [M, 3, 100_000, 20_000],
      [M, 1.5, 100_000, 10_000], // mois commencé compté en entier
      [30_000, 3, 3_000, 600], // le minimum ne porte pas sur le seul 1 %
      [10_000, 1, 1_000, 0], // exactement le minimum
      [5_000, 3, 1_000, 0], // 12 % = 600, porté à 1 000
      [M, 0, 0, 0],
      [0, 3, 0, 0],
    ])("%i FCFA, %d mois", (base, mois, majoration, interet) => {
      const r = sanction({ type: "RETARD_PAIEMENT", baseDroitsRappeles: base, moisDeRetard: mois });
      expect(r.majorationFcfa).toBe(majoration);
      expect(r.interetRetard).toBe(interet);
      expect(r.totalSanction).toBe(majoration + interet);
      expect(r.article).toBe("LPF art. 115");
    });

    it("ne cumule pas les majorations des art. 115 et 116", () => {
      const r = sanction({ type: "RETARD_PAIEMENT", moisDeRetard: 3, titreNonRegle: true });
      expect(r.totalSanction).toBe(120_000);
      expect(r.article).toBe("LPF art. 115");
      expect(r.commentaire).toContain("non cumulée");
    });

    it("applique l'art. 116 seul en l'absence de retard au sens de l'art. 115", () => {
      const r = sanction({ type: "RETARD_PAIEMENT", moisDeRetard: 0, titreNonRegle: true });
      expect(r.totalSanction).toBe(100_000);
      expect(r.article).toBe("LPF art. 116");
    });

    it("calculatePenalitesRetard donne le même résultat, sans les 20 % ajoutés", () => {
      const sans = calculatePenalitesRetard(M, 2);
      expect(sans.totalPenalites).toBe(110_000);
      expect(sans.majorationArt116).toBe(0);
      const avec = calculatePenalitesRetard(M, 2, true);
      expect(avec.majorationArt116).toBe(100_000);
      expect(avec.totalPenalites).toBe(110_000);
      expect(avec.totalExigible).toBe(1_110_000);
      expect(calculatePenalitesRetard(M, 1).totalPenalites).toBe(100_000);
    });
  });

  describe("Défaut de déclaration des résultats (art. 113)", () => {
    it.each([
      ["GRANDE_ENTREPRISE", 2_000_000],
      ["MOYENNE_ENTREPRISE", 1_000_000],
      ["TPU_DECLARATIF_OU_REEL_MOINS_60M", 300_000],
      ["TPU_FORFAITAIRE", 25_000],
    ] as const)("%s : %i FCFA", (segment, amende) => {
      const r = sanction({ type: "DEFAUT_DECLARATION", segment });
      expect(r.totalSanction).toBe(amende);
      expect(r.article).toBe("LPF art. 113-1");
    });

    it.each([
      ["DANS_LE_DELAI", 100_000],
      ["HORS_DELAI", 200_000],
    ] as const)("après mise en demeure, %s", (regularisation, supplement) => {
      const r = sanction({ type: "DEFAUT_DECLARATION", segment: "MOYENNE_ENTREPRISE", regularisation });
      expect(r.majorationFcfa).toBe(supplement);
      expect(r.totalSanction).toBe(M + supplement);
      expect(r.article).toBe("LPF art. 113-1 et 113-2");
    });

    it("refuse de deviner le segment", () => {
      expect(() => sanction({ type: "DEFAUT_DECLARATION" })).toThrow(/segment/);
    });
  });

  it.each([
    [false, 2_000_000],
    [true, 4_000_000],
  ])("refus de communication (art. 123), après mise en demeure %s", (apresMiseEnDemeure, amende) => {
    const r = sanction({ type: "REFUS_COMMUNICATION", baseDroitsRappeles: 0, apresMiseEnDemeure });
    expect(r.amendeFixe).toBe(amende);
    expect(r.article).toBe("LPF art. 123");
  });

  it("prête-nom (art. 125-1) : 50 % des sommes, pas des droits rappelés", () => {
    const r = sanction({ type: "PRETE_NOM", sommesPreteNom: 2 * M });
    expect(r.totalSanction).toBe(M);
    expect(r.article).toBe("LPF art. 125-1");
  });

  it("retenues non effectuées (art. 131) : 100 %", () => {
    const r = sanction({
      type: "DEFAUT_RETENUE_SOURCE",
      baseDroitsRappeles: 0,
      montantRetenuesNonEffectuees: 500_000,
    });
    expect(r.majorationPct).toBe(100);
    expect(r.totalSanction).toBe(500_000);
    expect(r.article).toBe("LPF art. 131");
  });

  it.each([
    [0, 2_000_000],
    [1_000_000, 2_000_000],
    [10_000_000, 10_000_000], // montant des dividendes, pas 5 %
    [100_000_000, 20_000_000],
  ])("bénéficiaires effectifs (art. 123) : dividendes de %i FCFA", (dividendesVerses, amende) => {
    const r = sanction({ type: "BENEFICIAIRES_EFFECTIFS", baseDroitsRappeles: 0, dividendesVerses });
    expect(r.amendeFixe).toBe(amende);
    expect(r.totalAvecDroits).toBe(amende); // les dividendes ne sont pas des droits dus
    expect(r.article).toBe("LPF art. 123");
  });

  describe("Simulation d'un contrôle OTR", () => {
    it("agrège tous les manquements", () => {
      const r = simulerControleOTR({
        droitsRappeles: 5 * M,
        moisDeRetard: 3,
        qualification: "MAUVAISE_FOI",
        titreNonRegle: true,
        refusCommunication: true,
        refusApresMiseEnDemeure: true,
        sommesPreteNom: 3 * M,
        montantRetenuesNonEffectuees: 500_000,
        defautBeneficiairesEffectifs: true,
      });
      expect(r.sanctions.map((s) => s.totalSanction)).toEqual([
        2_000_000, // 40 %
        600_000, // 12 %, sans cumul avec l'art. 116
        4_000_000,
        1_500_000,
        500_000,
        2_000_000,
      ]);
      expect(r.totalSanctions).toBe(10_600_000);
      expect(r.totalExigible).toBe(15_600_000);
    });

    it.each([
      ["BONNE_FOI", true, 400_000],
      ["MAUVAISE_FOI", true, 600_000],
      ["MANOEUVRES_FRAUDULEUSES", false, 800_000],
    ] as const)("%s, TVA %s", (qualification, tva, attendu) => {
      const r = simulerControleOTR({ droitsRappeles: M, moisDeRetard: 1, qualification, tva });
      expect(r.sanctions[0].totalSanction).toBe(attendu);
    });

    it("ne retient que le retard si la déclaration est exacte", () => {
      const r = simulerControleOTR({ droitsRappeles: 100_000, moisDeRetard: 1, dividendesVerses: M });
      expect(r.sanctions).toHaveLength(1);
      expect(r.totalExigible).toBe(110_000);
    });
  });
});
