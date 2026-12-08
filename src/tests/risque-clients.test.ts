import { describe, it, expect } from "vitest";
import {
  calculerDelais,
  dsoGlobal,
  encoursClient,
  ligneConcerneClient,
  niveauRisque,
  plafondAStocker,
  plafondClient,
  rattacherLignes,
  solde411,
  type Ligne411,
} from "@/lib/controle/risque-clients";

const l = (date: string, debit: number, credit: number, libelle = "Client : BTP Lomé", accountCode = "411100"): Ligne411 => ({
  accountCode,
  libelle,
  libelleEcriture: null,
  date,
  debit,
  credit,
});

const btp = { id: "c1", code: "CLI-001", nom: "BTP Lomé" };
const sogea = { id: "c2", code: "CLI-002", nom: "SOGEA" };
const sogeaSatom = { id: "c3", code: "CLI-003", nom: "SOGEA SATOM" };

describe("Rattachement des lignes 411 aux clients", () => {
  it("par compte auxiliaire 411<code>", () => {
    expect(ligneConcerneClient(l("2026-01-01", 1, 0, "Facture 12", "411CLI001"), btp)).toBe(true);
    expect(ligneConcerneClient(l("2026-01-01", 1, 0, "Facture 12", "411CLI002"), btp)).toBe(false);
  });

  it("par nom en mots entiers, sans tenir compte des accents ni de la casse", () => {
    expect(ligneConcerneClient(l("2026-01-01", 1, 0, "Client : btp lome"), btp)).toBe(true);
    expect(ligneConcerneClient(l("2026-01-01", 1, 0, "Client : BTP Loméa"), btp)).toBe(false);
  });

  it("ne choisit pas au hasard quand plusieurs clients correspondent", () => {
    const r = rattacherLignes(
      [l("2026-01-01", 100, 0, "Client : SOGEA SATOM"), l("2026-01-01", 50, 0, "Divers")],
      [btp, sogea, sogeaSatom],
    );
    expect(r.ambigues).toHaveLength(1);
    expect(r.nonRattachees).toHaveLength(1);
    expect(r.parClient.size).toBe(0);
  });
});

describe("Encours réel", () => {
  it("encours = solde débit − crédit, avance client négative conservée", () => {
    expect(solde411([l("2026-01-01", 1000, 0), l("2026-01-10", 0, 400)])).toBe(600);
    expect(encoursClient([l("2026-01-01", 0, 300)])).toEqual({ valeur: -300, raison: null });
  });

  it("aucune écriture → null avec raison, jamais 0", () => {
    const e = encoursClient(undefined);
    expect(e.valeur).toBeNull();
    expect(e.raison).toMatch(/Aucune écriture 411/);
  });
});

describe("Délais de règlement (FIFO)", () => {
  it("pondère par les montants réglés", () => {
    const d = calculerDelais(
      [
        l("2026-01-01", 1000, 0),
        l("2026-01-11", 0, 1000), // 10 jours
        l("2026-02-01", 3000, 0),
        l("2026-03-03", 0, 3000), // 30 jours
      ],
      "2026-04-01",
    );
    // (1000×10 + 3000×30) / 4000 = 25
    expect(d.delaiMoyenReglement.valeur).toBe(25);
    expect(d.ancienneteSoldeOuvert.valeur).toBeNull();
  });

  it("règlement partiel : le reste ouvert vieillit jusqu'à la date de référence", () => {
    const d = calculerDelais([l("2026-01-01", 1000, 0), l("2026-01-21", 0, 400)], "2026-01-31");
    expect(d.delaiMoyenReglement.valeur).toBe(20);
    expect(d.ancienneteSoldeOuvert.valeur).toBe(30);
  });

  it("aucun règlement → null avec raison", () => {
    const d = calculerDelais([l("2026-01-01", 1000, 0)], "2026-01-31");
    expect(d.delaiMoyenReglement.valeur).toBeNull();
    expect(d.delaiMoyenReglement.raison).toMatch(/Aucun règlement/);
  });

  it("une avance antérieure solde la facture sans délai", () => {
    const d = calculerDelais([l("2026-01-01", 0, 500), l("2026-01-05", 500, 0)], "2026-02-01");
    expect(d.delaiMoyenReglement.valeur).toBe(0);
  });
});

describe("Plafond et niveau de risque", () => {
  it("plafond absent ou nul → non renseigné, pas de valeur inventée", () => {
    expect(plafondClient(0).valeur).toBeNull();
    expect(plafondClient(null).raison).toMatch(/non renseigné/);
    expect(plafondClient(2_000_000).valeur).toBe(2_000_000);
  });

  it("niveau de risque seulement si encours et plafond sont connus", () => {
    expect(niveauRisque({ valeur: 900, raison: null }, { valeur: 1000, raison: null }).valeur).toBe("ELEVE");
    expect(niveauRisque({ valeur: 1100, raison: null }, { valeur: 1000, raison: null }).valeur).toBe("CRITIQUE");
    expect(niveauRisque({ valeur: 100, raison: null }, { valeur: 1000, raison: null }).valeur).toBe("FAIBLE");
    expect(niveauRisque({ valeur: 100, raison: null }, plafondClient(0)).valeur).toBeNull();
  });
});

describe("DSO", () => {
  it("solde ÷ facturé 12 mois × 365", () => {
    const d = dsoGlobal([l("2026-06-01", 3650, 0), l("2026-07-01", 0, 2650)], "2026-12-01");
    expect(d.valeur).toBe(100);
  });

  it("aucune facturation sur 12 mois → null", () => {
    expect(dsoGlobal([l("2024-01-01", 1000, 0)], "2026-12-01").valeur).toBeNull();
    expect(dsoGlobal([], "2026-12-01").raison).toMatch(/Aucune écriture/);
  });
});

describe("Plafond stocké à l'import", () => {
  it("plafond absent, vide ou négatif → 0 (non renseigné), jamais 5 000 000", () => {
    expect(plafondAStocker(undefined)).toBe(0);
    expect(plafondAStocker(null)).toBe(0);
    expect(plafondAStocker(Number.NaN)).toBe(0);
    expect(plafondAStocker(-100)).toBe(0);
    expect(plafondAStocker(3_000_000.4)).toBe(3_000_000);
    expect(plafondClient(plafondAStocker(undefined)).valeur).toBeNull();
  });
});
