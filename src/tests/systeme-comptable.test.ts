import { describe, it, expect } from "vitest";
import {
  NATURES_SMT,
  COMPTES_TRESORERIE_SMT,
  SEUILS_SMT,
  categorieSmt,
  comptesRequisSmt,
  construireEcritureSmt,
  MouvementSmtError,
  normaliserSysteme,
  syntheseTresorerie,
  termesEtats,
  verifierEligibiliteSmt,
  type EcritureLue,
} from "@/lib/systeme-comptable";

const ecr = (id: string, date: string, lines: EcritureLue["lines"]): EcritureLue => ({ id, date, piece: id, lines });

describe("système comptable : profil", () => {
  it("ramène toute valeur inconnue au système normal", () => {
    expect(normaliserSysteme("SMT")).toBe("SMT");
    expect(normaliserSysteme("SYCEBNL")).toBe("SYCEBNL");
    expect(normaliserSysteme(undefined)).toBe("NORMAL");
    expect(normaliserSysteme("autre")).toBe("NORMAL");
  });

  it("adapte la terminologie au SYCEBNL et garde celle du système normal sinon", () => {
    expect(termesEtats("SYCEBNL").benefice).toBe("Excédent de l'exercice");
    expect(termesEtats("SYCEBNL").perte).toBe("Déficit de l'exercice");
    expect(termesEtats("SMT").benefice).toBe("Résultat net de l'exercice (Bénéfice)");
    expect(termesEtats("NORMAL").capitauxPropres).toBe("Capitaux propres et ressources nettes");
  });
});

describe("système minimal : seuils", () => {
  it("classe le secteur dans la bonne catégorie de seuil", () => {
    expect(categorieSmt("Commerce général & Distribution")).toBe("NEGOCE");
    expect(categorieSmt("Agroalimentaire & Agriculture")).toBe("ARTISANAT");
    expect(categorieSmt("Santé & Pharmacie")).toBe("SERVICES");
    expect(categorieSmt(null)).toBe("SERVICES");
  });

  it("signale le dépassement du seuil, et accepte un chiffre d'affaires égal au seuil", () => {
    expect(verifierEligibiliteSmt(30_000_000, "Santé & Pharmacie")).toMatchObject({ eligible: true, depassement: 0 });
    expect(verifierEligibiliteSmt(30_000_001, "Santé & Pharmacie")).toMatchObject({ eligible: false, depassement: 1 });
    const c = verifierEligibiliteSmt(55_000_000, "Commerce général & Distribution");
    expect(c).toMatchObject({ eligible: true, seuil: SEUILS_SMT.NEGOCE });
  });
});

describe("système minimal : saisie d'une recette ou d'une dépense", () => {
  it("une recette en caisse débite la caisse et crédite la vente", () => {
    const e = construireEcritureSmt({ nature: "PRESTATIONS", moyen: "CAISSE", montant: 15000, date: "2026-03-02", piece: "R-1", libelle: "" });
    expect(e.journal).toBe("CAISSE");
    expect(e.lines).toEqual([
      { accountCode: "571100", libelle: "Prestations de services, consultations", debit: 15000, credit: 0 },
      { accountCode: "706100", libelle: "Prestations de services, consultations", debit: 0, credit: 15000 },
    ]);
  });

  it("une dépense par banque débite la charge et crédite la banque", () => {
    const e = construireEcritureSmt({ nature: "LOYER", moyen: "BANQUE", montant: 80000, date: "2026-03-05", piece: "B-7", libelle: "Loyer mars" });
    expect(e.journal).toBe("BANQUE");
    expect(e.lines.map((l) => [l.accountCode, l.debit, l.credit])).toEqual([["622100", 80000, 0], ["521100", 0, 80000]]);
  });

  it("produit toujours une écriture équilibrée", () => {
    for (const n of NATURES_SMT) {
      const e = construireEcritureSmt({ nature: n.code, moyen: "CAISSE", montant: 1234, date: "2026-01-01", piece: "X", libelle: "" });
      const d = e.lines.reduce((s, l) => s + l.debit, 0);
      const c = e.lines.reduce((s, l) => s + l.credit, 0);
      expect(d).toBe(c);
    }
  });

  it("refuse un montant nul, une date invalide, une pièce vide ou une nature inconnue", () => {
    const ok = { nature: "LOYER", moyen: "CAISSE" as const, montant: 1, date: "2026-01-01", piece: "P", libelle: "" };
    expect(() => construireEcritureSmt({ ...ok, montant: 0 })).toThrow(MouvementSmtError);
    expect(() => construireEcritureSmt({ ...ok, date: "01/01/2026" })).toThrow(MouvementSmtError);
    expect(() => construireEcritureSmt({ ...ok, piece: "  " })).toThrow(MouvementSmtError);
    expect(() => construireEcritureSmt({ ...ok, nature: "INCONNUE" })).toThrow(MouvementSmtError);
  });

  it("liste chaque compte utilisé, une seule fois, pour le créer s'il manque au dossier", () => {
    const requis = comptesRequisSmt();
    const codes = requis.map((c) => c.code);
    expect(new Set(codes).size).toBe(codes.length);
    for (const c of [...NATURES_SMT.map((n) => n.compte), ...Object.values(COMPTES_TRESORERIE_SMT)]) {
      expect(codes, `compte ${c}`).toContain(c);
    }
    for (const c of requis) expect(c.classe).toBe(Number(c.code[0]));
  });

  it("une recette T-Money débite le compte 552100 et passe au journal BANQUE", () => {
    const e = construireEcritureSmt({ nature: "PRESTATIONS", moyen: "TMONEY", montant: 25000, date: "2026-04-01", piece: "TM-1", libelle: "" });
    expect(e.journal).toBe("BANQUE");
    expect(e.lines[0]).toMatchObject({ accountCode: "552100", debit: 25000, credit: 0 });
    expect(e.lines[1]).toMatchObject({ accountCode: "706100", debit: 0, credit: 25000 });
  });

  it("refuse un moyen de paiement inconnu", () => {
    const m = { nature: "LOYER", moyen: "toString" as never, montant: 1, date: "2026-01-01", piece: "P", libelle: "" };
    expect(() => construireEcritureSmt(m)).toThrow(MouvementSmtError);
  });
});

describe("système minimal : T-Money dans le livre", () => {
  const s = syntheseTresorerie([], [
    ecr("t1", "2026-02-01", [
      { accountCode: "552100", debit: 30000, credit: 0 },
      { accountCode: "706100", debit: 0, credit: 30000 },
    ]),
    ecr("t2", "2026-02-02", [
      { accountCode: "571100", debit: 10000, credit: 0 },
      { accountCode: "552100", debit: 0, credit: 10000 },
    ]),
  ]);

  it("compte T-Money comme de la trésorerie et ignore le retrait vers la caisse", () => {
    expect(s.lignes).toHaveLength(1);
    expect(s.lignes[0].moyen).toBe("TMONEY");
    expect(s.totalRecettes).toBe(30000);
    expect(s.soldeCloture).toBe(30000);
  });
});

describe("système minimal : livre des recettes et des dépenses", () => {
  const avant = [ecr("a0", "2025-12-20", [
    { accountCode: "571100", debit: 50000, credit: 0 },
    { accountCode: "101000", debit: 0, credit: 50000 },
  ])];
  const exercice = [
    ecr("e1", "2026-01-10", [{ accountCode: "571100", debit: 200000, credit: 0 }, { accountCode: "706100", debit: 0, credit: 200000 }]),
    ecr("e2", "2026-01-15", [{ accountCode: "622100", debit: 80000, credit: 0 }, { accountCode: "571100", debit: 0, credit: 80000 }]),
    ecr("e3", "2026-02-01", [{ accountCode: "241000", debit: 100000, credit: 0 }, { accountCode: "521100", debit: 0, credit: 100000 }]),
    // Virement caisse → banque : ni recette ni dépense
    ecr("e4", "2026-02-03", [{ accountCode: "521100", debit: 60000, credit: 0 }, { accountCode: "571100", debit: 0, credit: 60000 }]),
    // Vente à crédit, sans trésorerie : compte dans le chiffre d'affaires, pas dans le livre
    ecr("e5", "2026-02-10", [{ accountCode: "411100", debit: 30000, credit: 0 }, { accountCode: "706100", debit: 0, credit: 30000 }]),
  ];
  const s = syntheseTresorerie(avant, exercice);

  it("calcule les soldes d'ouverture et de clôture", () => {
    expect(s.soldeOuverture).toBe(50000);
    expect(s.totalRecettes).toBe(200000);
    expect(s.totalDepenses).toBe(180000);
    expect(s.soldeCloture).toBe(70000);
  });

  it("ignore les virements internes et sépare le matériel du résultat de trésorerie", () => {
    expect(s.lignes.map((l) => l.id)).toEqual(["e1", "e2", "e3"]);
    expect(s.resultatTresorerie).toBe(120000);
  });

  it("calcule le chiffre d'affaires sur toutes les ventes, encaissées ou non", () => {
    expect(s.chiffreAffaires).toBe(230000);
  });

  it("regroupe par nature, et le remboursement d'emprunt va dans « Emprunts »", () => {
    const t = syntheseTresorerie([], [
      ecr("p1", "2026-03-01", [{ accountCode: "521100", debit: 500000, credit: 0 }, { accountCode: "162000", debit: 0, credit: 500000 }]),
      ecr("p2", "2026-04-01", [{ accountCode: "162000", debit: 100000, credit: 0 }, { accountCode: "521100", debit: 0, credit: 100000 }]),
    ]);
    expect(t.parCategorie).toEqual([{ categorie: "Emprunts", compte: "162000", recette: 500000, depense: 100000 }]);
    expect(t.resultatTresorerie).toBe(0);
  });
});
