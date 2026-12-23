import { describe, it, expect } from "vitest";
import { calculerEtats, type LigneEcritureEtat } from "@/lib/comptabilite/etats-financiers";
import { dossierBancaire, evolution, ratios, chiffresExercice } from "@/lib/comptabilite/dossier-bancaire";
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
