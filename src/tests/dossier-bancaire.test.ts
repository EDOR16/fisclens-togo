import { describe, it, expect } from "vitest";
import { calculerEtats, type LigneEcritureEtat } from "@/lib/comptabilite/etats-financiers";
import { capaciteEmprunt, chiffresExercice, dossierBancaire, evolution, HYPOTHESES_PAR_DEFAUT, ratios } from "@/lib/comptabilite/dossier-bancaire";
import { couleurBarre, COULEURS, grapheDossier, legendeGraphe } from "@/lib/comptabilite/dossier-bancaire-lignes";
import { termesEtats } from "@/lib/systeme-comptable";

const termes = termesEtats("NORMAL");
const plan = new Map<string, string>();
const ecr = (date: string, debit: string, credit: string, montant: number): LigneEcritureEtat[] => [
  { accountCode: debit, libelle: "", debit: montant, credit: 0, date },
  { accountCode: credit, libelle: "", debit: 0, credit: montant, date },
];

// 2024 : rien. 2025 : capital, emprunt, ventes, achats, intérêts. 2026 : ventes et achats.
const lignes = [
  ...ecr("2025-01-02", "521000", "101000", 1_000_000),
  ...ecr("2025-01-10", "521000", "162000", 500_000),
  ...ecr("2025-03-01", "521000", "701000", 2_000_000),
  ...ecr("2025-04-01", "601000", "521000", 1_200_000),
  ...ecr("2025-06-30", "671000", "521000", 50_000),
  ...ecr("2026-03-01", "521000", "701000", 2_500_000),
  ...ecr("2026-04-01", "601000", "521000", 1_500_000),
];
const etats = (a: number) => calculerEtats(lignes, `${a}-01-01`, `${a}-12-31`, plan, termes);

describe("États financiers d'un exercice", () => {
  it("ignore les écritures postérieures à la clôture", () => {
    const e = etats(2025);
    expect(e.compteResultat.resultatNet).toBe(750_000);
    expect(e.bilan.totalActif).toBe(2_250_000);
    expect(e.bilan.equilibre).toBe(true);
  });

  it("reprend le résultat antérieur en capitaux propres", () => {
    const e = etats(2026);
    expect(e.compteResultat.resultatNet).toBe(1_000_000);
    expect(e.bilan.passif[0].total).toBe(2_750_000);
    expect(e.bilan.equilibre).toBe(true);
  });

  it("range l'emprunt en dettes financières, pas en capitaux propres", () => {
    const e = etats(2025);
    expect(e.bilan.passif[0].total).toBe(1_750_000);
    expect(e.bilan.passif[1].total).toBe(500_000);
    expect(e.bilan.passif[1].lignes.map((l) => l.code)).toEqual(["162000"]);
  });

  it("un solde débiteur de classe 1 diminue les capitaux propres", () => {
    // Capital souscrit non appelé (109) face à la créance sur les associés (4613).
    const avecNonAppele = [...lignes, ...ecr("2025-01-03", "461300", "101000", 300_000), ...ecr("2025-01-03", "109000", "461300", 300_000)];
    const e = calculerEtats(avecNonAppele, "2025-01-01", "2025-12-31", plan, termes);
    expect(e.bilan.passif[0].lignes.find((l) => l.code === "109000")?.montantNet).toBe(-300_000);
    expect(e.bilan.passif[1].total).toBe(500_000);
    expect(e.bilan.equilibre).toBe(true);
  });

  it("un exercice sans écriture n'a pas de données", () => {
    expect(etats(2024).hasData).toBe(false);
  });
});

describe("Dossier bancaire", () => {
  const d = dossierBancaire([2026, 2025, 2024].map((a) => ({ exercice: a, etats: etats(a) })));
  const [n, n1, n2] = d.exercices;

  it("calcule les ratios de 2025", () => {
    expect(n1.chiffreAffaires).toBe(2_000_000);
    expect(n1.ratios.margeNette).toBeCloseTo(0.375);
    expect(n1.ratios.autonomieFinanciere).toBeCloseTo(1_750_000 / 2_250_000);
    expect(n1.ratios.endettement).toBeCloseTo(500_000 / 1_750_000);
    expect(n1.ratios.capaciteRemboursement).toBeCloseTo(500_000 / 750_000);
    expect(n1.ratios.poidsFraisFinanciers).toBeCloseTo(0.025);
    // Aucune dette à court terme : ratio impossible, pas d'infini.
    expect(n1.ratios.liquiditeGenerale).toBeNull();
  });

  it("donne les évolutions d'une année sur l'autre", () => {
    expect(d.evolutionChiffreAffaires[0]).toBeCloseTo(0.25);
    expect(d.evolutionResultat[0]).toBeCloseTo(1_000_000 / 750_000 - 1);
    // 2025 comparé à 2024 vide : pas d'évolution.
    expect(d.evolutionChiffreAffaires[1]).toBeNull();
    expect(n.fondsDeRoulement).toBe(n.capitauxPropres + n.dettesFinancieres - n.actifImmobilise);
  });

  it("laisse vide l'exercice sans écriture et le signale", () => {
    expect(n2.disponible).toBe(false);
    expect(Object.values(n2.ratios).every((v) => v === null)).toBe(true);
    expect(d.avertissements[0]).toContain("2024");
  });

  it("sans dette, la capacité de remboursement vaut zéro an", () => {
    const c = chiffresExercice(2026, etats(2026));
    expect(ratios({ ...c, dettesFinancieres: 0 }).capaciteRemboursement).toBe(0);
  });

  it("pas d'évolution sur une base nulle ou négative", () => {
    expect(evolution(100, 0)).toBeNull();
    expect(evolution(100, -50)).toBeNull();
    expect(evolution(150, 100)).toBeCloseTo(0.5);
  });
});

describe("EBE et capacité d'emprunt", () => {
  it("EBE : résultat d'exploitation sans dotations ni reprises", () => {
    const l = [
      ...ecr("2025-03-01", "521000", "701000", 10_000_000),
      ...ecr("2025-04-01", "661000", "521000", 4_000_000),
      ...ecr("2025-12-31", "681000", "281500", 1_000_000),
      ...ecr("2025-12-31", "191000", "791000", 300_000),
    ];
    const c = chiffresExercice(2025, calculerEtats(l, "2025-01-01", "2025-12-31", plan, termes));
    // Résultat d'exploitation 10 300 000 − 5 000 000 = 5 300 000 ; + 1 000 000 − 300 000.
    expect(c.excedentBrutExploitation).toBe(6_000_000);
  });

  it("mensualité et prêt maximaux, comme dans le fichier ORTELA", () => {
    // EBE retraité 2025 du fichier : 44 999 999,6 → mensualité 2 999 999,97 ; prêt 149 715 923.
    const r = capaciteEmprunt(44_999_999.6, HYPOTHESES_PAR_DEFAUT)!;
    expect(r.mensualiteMax).toBeCloseTo(2_999_999.9733, 2);
    expect(r.pretMax).toBeCloseTo(149_715_923.2152, 2);
  });

  it("EBE négatif : aucune capacité ; hypothèses invalides : pas de calcul", () => {
    expect(capaciteEmprunt(-5_000_000, HYPOTHESES_PAR_DEFAUT)).toEqual({ mensualiteMax: 0, pretMax: 0 });
    expect(capaciteEmprunt(1_000_000, { ...HYPOTHESES_PAR_DEFAUT, couverture: 0 })).toBeNull();
    expect(capaciteEmprunt(1_200_000, { couverture: 1, tauxAnnuel: 0, dureeMois: 10 })).toEqual({ mensualiteMax: 100_000, pretMax: 1_000_000 });
  });
});

describe("Couleurs des graphiques", () => {
  const serie = { cle: "capitauxPropres", couleur: COULEURS.vert };
  const mensualite = { cle: "mensualiteMax", couleur: COULEURS.jaune };

  it("rouge pour une valeur négative, couleur de la série sinon", () => {
    expect(couleurBarre(serie, -1)).toBe(COULEURS.rouge);
    expect(couleurBarre(serie, 10)).toBe(COULEURS.vert);
    expect(couleurBarre(mensualite, 10)).toBe(COULEURS.jaune);
  });

  it("mensualité : vert si elle couvre la mensualité recherchée, rouge sinon", () => {
    expect(couleurBarre(mensualite, 3_000_000, 3_000_000)).toBe(COULEURS.vert);
    expect(couleurBarre(mensualite, 2_999_999, 3_000_000)).toBe(COULEURS.rouge);
  });

  it("la légende explique le rouge", () => {
    const [cp, , mens] = grapheDossier(
      [
        { ...chiffresExercice(2026, etats(2026)), capitauxPropres: -5 },
        chiffresExercice(2025, etats(2025)),
      ],
      HYPOTHESES_PAR_DEFAUT
    );
    expect(legendeGraphe(cp).map((e) => e.libelle)).toContain("Valeur négative");
    const l = legendeGraphe(mens, 100_000).map((e) => e.libelle);
    expect(l).toEqual(["Couvre la mensualité recherchée", "Ne la couvre pas", "Mensualité recherchée : 100 000 F"]);
  });
});
