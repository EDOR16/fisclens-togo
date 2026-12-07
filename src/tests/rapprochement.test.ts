import { describe, it, expect } from "vitest";
import { lireMontant, lireDate, lireReleveCsv, rapprocher, choisirCandidat, type MouvementCompta } from "@/lib/rapprochement";

describe("Lecture des montants et dates", () => {
  it("montants FR, EN, négatifs et parenthèses", () => {
    expect(lireMontant("1 234 567")).toBe(1234567);
    expect(lireMontant("1 234 567,00")).toBe(1234567);
    expect(lireMontant("1.234.567")).toBe(1234567);
    expect(lireMontant("1,234,567.50")).toBe(1234568);
    expect(lireMontant("-250 000")).toBe(-250000);
    expect(lireMontant("(12 000)")).toBe(-12000);
    expect(lireMontant("12 000 FCFA")).toBe(12000);
    expect(lireMontant("abc")).toBeNull();
    expect(lireMontant("")).toBeNull();
  });

  it("dates FR et ISO, refus des dates impossibles", () => {
    expect(lireDate("31/12/2026")).toBe("2026-12-31");
    expect(lireDate("05-01-26")).toBe("2026-01-05");
    expect(lireDate("2026-03-09")).toBe("2026-03-09");
    expect(lireDate("31/02/2026")).toBeNull();
    expect(lireDate("hier")).toBeNull();
  });
});

describe("Lecture du relevé CSV", () => {
  it("colonne montant, séparateur ;", () => {
    const r = lireReleveCsv("Date;Libellé;Montant\n02/01/2026;Versement;1 180 000\n05/01/2026;Loyer;-250 000\n");
    expect(r.erreurs).toEqual([]);
    expect(r.operations.map((o) => [o.date, o.montant])).toEqual([
      ["2026-01-02", 1180000],
      ["2026-01-05", -250000],
    ]);
  });

  it("colonnes débit / crédit, séparateur , avec guillemets", () => {
    const r = lireReleveCsv('date,description,debit,credit\n2026-01-02,"Client, SARL",,1180000\n2026-01-05,Loyer,250000,\n');
    expect(r.operations.map((o) => o.montant)).toEqual([1180000, -250000]);
    expect(r.operations[0].libelle).toBe("Client, SARL");
  });

  it("signale les lignes illisibles et l'en-tête manquant", () => {
    const r = lireReleveCsv("date;libelle;montant\n02/01/2026;OK;100\nxx;KO;200\n");
    expect(r.operations).toHaveLength(1);
    expect(r.erreurs[0]).toContain("Ligne 3");
    expect(lireReleveCsv("a;b;c\n1;2;3").erreurs[0]).toContain("date");
    expect(lireReleveCsv("").erreurs).toHaveLength(1);
  });
});

describe("Appariement", () => {
  const m = (id: string, date: string, montant: number): MouvementCompta => ({ id, date, piece: id, libelle: id, montant });

  it("apparie à montant égal et à la date la plus proche, dans la tolérance", () => {
    const res = rapprocher(
      [
        { id: "r1", date: "2026-01-02", libelle: "Versement", montant: 1000 },
        { id: "r2", date: "2026-01-10", libelle: "Frais", montant: -50 },
        { id: "r3", date: "2026-01-20", libelle: "Inconnu", montant: 777 },
      ],
      [m("c1", "2026-01-03", 1000), m("c2", "2026-01-25", -50), m("c3", "2026-01-15", 300), m("c0", "2025-12-01", 999)]
    );
    const par = (s: string) => res.lignes.filter((l) => l.statut === s);
    expect(par("RAPPROCHE").map((l) => l.compta?.id)).toEqual(["c1"]);
    expect(par("RELEVE_SEUL").map((l) => l.releve?.id)).toEqual(["r2", "r3"]);
    // c0 hors période (relevé du 02/01 au 20/01, ±5 j) : ignoré ; c2 (25/01) dans la fenêtre mais trop loin de r2
    expect(par("COMPTA_SEUL").map((l) => l.compta?.id)).toEqual(["c2", "c3"]);
    expect(res.totalReleve).toBe(1727);
    expect(res.totalCompta).toBe(1250);
    expect(res.ecart).toBe(477);
  });

  it("une écriture ne sert qu'une fois", () => {
    const res = rapprocher(
      [
        { id: "r1", date: "2026-01-02", libelle: "", montant: 500 },
        { id: "r2", date: "2026-01-03", libelle: "", montant: 500 },
      ],
      [m("c1", "2026-01-02", 500)]
    );
    expect(res.nbRapprochees).toBe(1);
    expect(res.lignes.filter((l) => l.statut === "RELEVE_SEUL")).toHaveLength(1);
  });

  it("égalité de distance → ambigu, résolu par choix manuel", () => {
    const res = rapprocher(
      [{ id: "r1", date: "2026-01-05", libelle: "", montant: 200 }],
      [m("a", "2026-01-04", 200), m("b", "2026-01-06", 200)]
    );
    expect(res.lignes[0].statut).toBe("AMBIGU");
    expect(res.lignes[0].candidats?.map((c) => c.id)).toEqual(["a", "b"]);
    expect(res.lignes.some((l) => l.statut === "COMPTA_SEUL")).toBe(false);

    const ok = choisirCandidat(res, 0, "b");
    expect(ok.lignes[0].statut).toBe("RAPPROCHE");
    expect(ok.lignes[0].compta?.id).toBe("b");
    expect(ok.lignes.find((l) => l.statut === "COMPTA_SEUL")?.compta?.id).toBe("a");
    expect(ok.nbRapprochees).toBe(1);
  });

  it("relevé vide : rien à rapprocher", () => {
    const res = rapprocher([], [m("c1", "2026-01-02", 1)]);
    expect(res.lignes).toEqual([]);
    expect(res.totalCompta).toBe(0);
  });
});
