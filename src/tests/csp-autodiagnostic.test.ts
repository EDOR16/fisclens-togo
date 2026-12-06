import { describe, it, expect } from "vitest";
import { evaluerConformite, exerciceValide, DonneesConformite, CspEvaluationResult } from "@/lib/fiscal/csp-evaluation";
import { validerPieceJointe, PIECE_TAILLE_MAX } from "@/lib/fiscal/csp-attachments";
import type { RawEcritureForAudit, RawSaleForAudit } from "@/lib/controle/anomaly-rules";

const NOW = new Date("2026-06-30T10:00:00Z");
let seq = 0;

function ecriture(journal: string, piece: string, lignes: Array<[string, number, number]>, date = "2026-03-15"): RawEcritureForAudit {
  return {
    id: `e${++seq}`,
    journal,
    date,
    piece,
    libelle: piece,
    status: "VALIDE",
    lines: lignes.map(([accountCode, debit, credit]) => ({ accountCode, libelle: accountCode, debit, credit })),
  };
}

function vente(ref: string, ht: number, taux = 18, tva?: number): RawSaleForAudit {
  const t = tva ?? Math.round((ht * taux) / 100);
  return { id: `s${++seq}`, date: "2026-03-15", refFacture: ref, montantHT: ht, tauxTVA: taux, montantTVA: t, montantTTC: ht + t };
}

function donnees(partial: Partial<DonneesConformite> = {}): DonneesConformite {
  return {
    tenant: { id: "t1", name: "Test SARL", nif: "1000000001", rccm: null, centreFiscal: null, regime: "REEL_NORMAL" },
    exercice: "2026",
    ecritures: [],
    ventes: [],
    bloquantesPersistees: 0,
    ...partial,
  };
}

const ctrl = (r: CspEvaluationResult, id: string) => r.piliers.flatMap((p) => p.controles).find((c) => c.id === id)!;

describe("Auto-diagnostic de conformité — moteur pur", () => {
  it("dossier vide : rien n'est déclaré conforme par défaut", () => {
    const r = evaluerConformite(donnees(), NOW);
    const tous = r.piliers.flatMap((p) => p.controles);
    expect(tous.filter((c) => c.statut === "CONFORME")).toHaveLength(0);
    expect(ctrl(r, "ctrl-1-2").statut).toBe("NON_CONFORME");
    expect(r.couverture.controlesEvalues).toBe(1);
    expect(r.scoreGlobal).toBe(0);
    expect(r.grade).toBe("C");
  });

  it("les contrôles non vérifiables sont NON_EVALUE et exclus du score", () => {
    const r = evaluerConformite(
      donnees({
        ecritures: [ecriture("VENTES", "V1", [["411000", 118_000, 0], ["701000", 0, 100_000], ["443100", 0, 18_000]])],
        ventes: [vente("V1", 100_000)],
      }),
      NOW
    );
    for (const id of ["ctrl-2-3", "ctrl-4-1", "ctrl-4-2", "ctrl-5-1", "ctrl-5-3", "ctrl-6-2", "ctrl-7-1"]) {
      expect(ctrl(r, id).statut).toBe("NON_EVALUE");
      expect(ctrl(r, id).scoreObtenu).toBe(0);
    }
    const evalues = r.piliers.flatMap((p) => p.controles).filter((c) => c.statut !== "NON_EVALUE");
    const max = evalues.reduce((s, c) => s + c.scoreMax, 0);
    const obtenu = evalues.reduce((s, c) => s + c.scoreObtenu, 0);
    expect(r.scoreGlobal).toBe(Math.round((obtenu / max) * 100));
    expect(r.couverture.controlesTotal).toBe(20);
    expect(r.couverture.pointsTotal).toBe(100);
    expect(r.couverture.pointsEvalues).toBe(max);
  });

  it("grade A impossible si moins de la moitié du référentiel est évaluée", () => {
    const r = evaluerConformite(
      donnees({
        ecritures: [ecriture("VENTES", "V1", [["411000", 118_000, 0], ["701000", 0, 100_000], ["443100", 0, 18_000]])],
        ventes: [vente("V1", 100_000)],
      }),
      NOW
    );
    expect(r.couverture.pourcentage).toBeLessThan(50);
    expect(r.grade).not.toBe("A");
  });

  it("détecte un déséquilibre débit/crédit", () => {
    const r = evaluerConformite(donnees({ ecritures: [ecriture("OD", "OD1", [["601000", 1000, 0], ["401000", 0, 900]])] }), NOW);
    expect(ctrl(r, "ctrl-1-1").statut).toBe("NON_CONFORME");
    expect(ctrl(r, "ctrl-1-1").impactFcfa).toBe(100);
  });

  it("détecte une caisse créditrice", () => {
    const r = evaluerConformite(donnees({ ecritures: [ecriture("CAISSE", "C1", [["601000", 50_000, 0], ["571000", 0, 50_000]])] }), NOW);
    expect(ctrl(r, "ctrl-1-3").statut).toBe("NON_CONFORME");
    expect(ctrl(r, "ctrl-1-3").impactFcfa).toBe(50_000);
  });

  it("signale les sorties de caisse au-delà de 500 000 FCFA", () => {
    const r = evaluerConformite(
      donnees({
        ecritures: [
          ecriture("CAISSE", "AN", [["571000", 2_000_000, 0], ["101000", 0, 2_000_000]]),
          ecriture("CAISSE", "C1", [["601000", 400_000, 0], ["571000", 0, 400_000]]),
          ecriture("CAISSE", "C2", [["601000", 750_000, 0], ["571000", 0, 750_000]]),
        ],
      }),
      NOW
    );
    const c = ctrl(r, "ctrl-6-1");
    expect(c.statut).toBe("NON_CONFORME");
    expect(c.impactFcfa).toBe(750_000);
    expect(c.recommandation).toContain("C2");
    expect(ctrl(r, "ctrl-1-3").statut).toBe("CONFORME");
  });

  it("compare le registre des ventes à la classe 70", () => {
    const ecr = [ecriture("VENTES", "V1", [["411000", 118_000, 0], ["701000", 0, 100_000], ["443100", 0, 18_000]])];
    expect(ctrl(evaluerConformite(donnees({ ecritures: ecr, ventes: [vente("V1", 100_000)] }), NOW), "ctrl-2-2").statut).toBe("CONFORME");
    expect(ctrl(evaluerConformite(donnees({ ecritures: ecr, ventes: [vente("V1", 103_000)] }), NOW), "ctrl-2-2").statut).toBe("ATTENTION");
    const fort = ctrl(evaluerConformite(donnees({ ecritures: ecr, ventes: [vente("V1", 150_000)] }), NOW), "ctrl-2-2");
    expect(fort.statut).toBe("NON_CONFORME");
    expect(fort.impactFcfa).toBe(50_000);
    expect(ctrl(evaluerConformite(donnees({ ecritures: ecr }), NOW), "ctrl-2-2").statut).toBe("NON_EVALUE");
  });

  it("recalcule la TVA des factures de vente", () => {
    const r = evaluerConformite(donnees({ ventes: [vente("F1", 100_000), vente("F2", 100_000, 18, 10_000)] }), NOW);
    const c = ctrl(r, "ctrl-2-1");
    expect(c.statut).toBe("NON_CONFORME");
    expect(c.impactFcfa).toBe(8_000);
  });

  it("IMF : attention sans charge d'impôt, conforme si l'impôt couvre 1 % du CA", () => {
    const base = [ecriture("VENTES", "V1", [["411000", 10_000_000, 0], ["701000", 0, 10_000_000]])];
    expect(ctrl(evaluerConformite(donnees({ ecritures: base }), NOW), "ctrl-3-2").statut).toBe("ATTENTION");
    const avecIs = [...base, ecriture("OD", "IS", [["891000", 100_000, 0], ["441000", 0, 100_000]])];
    expect(ctrl(evaluerConformite(donnees({ ecritures: avecIs }), NOW), "ctrl-3-2").statut).toBe("CONFORME");
    const insuffisant = [...base, ecriture("OD", "IS", [["891000", 40_000, 0], ["441000", 0, 40_000]])];
    const c = ctrl(evaluerConformite(donnees({ ecritures: insuffisant }), NOW), "ctrl-3-2");
    expect(c.statut).toBe("NON_CONFORME");
    expect(c.impactFcfa).toBe(60_000);
  });

  it("pénalités et véhicules au-delà du plafond", () => {
    const r = evaluerConformite(
      donnees({
        ecritures: [
          ecriture("OD", "P1", [["658100", 30_000, 0], ["521000", 0, 30_000]]),
          ecriture("ACHATS", "VH1", [["245100", 30_000_000, 0], ["481000", 0, 30_000_000]]),
        ],
      }),
      NOW
    );
    expect(ctrl(r, "ctrl-3-1").statut).toBe("ATTENTION");
    expect(ctrl(r, "ctrl-3-1").impactFcfa).toBe(30_000);
    expect(ctrl(r, "ctrl-3-3").statut).toBe("ATTENTION");
    expect(ctrl(r, "ctrl-3-3").impactFcfa).toBe(5_000_000);
  });

  it("plafonne le score et interdit le grade A en présence d'anomalies bloquantes persistées", () => {
    const r = evaluerConformite(
      donnees({
        ecritures: [ecriture("VENTES", "V1", [["411000", 118_000, 0], ["701000", 0, 100_000], ["443100", 0, 18_000]])],
        ventes: [vente("V1", 100_000)],
        bloquantesPersistees: 2,
      }),
      NOW
    );
    expect(r.scoreGlobal).toBeLessThanOrEqual(45);
    expect(r.grade).not.toBe("A");
    expect(ctrl(r, "ctrl-1-4").statut).toBe("NON_CONFORME");
  });

  it("empreinte déterministe et dépendante du contenu", () => {
    const d = donnees({ ventes: [vente("F1", 100_000)] });
    const a = evaluerConformite(d, NOW).hashCertificat;
    expect(a).toMatch(/^[0-9a-f]{64}$/);
    expect(evaluerConformite(d, NOW).hashCertificat).toBe(a);
    expect(evaluerConformite(donnees({ ventes: [vente("F1", 100_000, 18, 1)] }), NOW).hashCertificat).not.toBe(a);
  });
});

describe("Validation de l'exercice", () => {
  it("accepte AAAA plausible, refuse le reste", () => {
    expect(exerciceValide("2025")).toBe(true);
    expect(exerciceValide("25")).toBe(false);
    expect(exerciceValide("2025; DROP")).toBe(false);
    expect(exerciceValide("1800")).toBe(false);
    expect(exerciceValide(String(new Date().getUTCFullYear() + 5))).toBe(false);
    expect(exerciceValide(2025)).toBe(false);
  });
});

describe("Validation des pièces jointes", () => {
  const pdf = "data:application/pdf;base64," + Buffer.from("%PDF-1.4 test").toString("base64");

  it("accepte un PDF valide et calcule la taille réelle", () => {
    const v = validerPieceJointe({ fileName: "dsf.pdf", fileType: "DSF", fileData: pdf, fileSize: 999999 });
    expect(v.ok).toBe(true);
    if (v.ok) {
      expect(v.piece.fileSize).toBe(13);
      expect(v.piece.mimeType).toBe("application/pdf");
      expect(v.piece.fileType).toBe("DSF");
    }
  });

  it("refuse un type MIME hors liste", () => {
    const html = "data:text/html;base64," + Buffer.from("<script>").toString("base64");
    expect(validerPieceJointe({ fileName: "x.html", fileData: html }).ok).toBe(false);
  });

  it("refuse un contenu qui n'est pas une data URL", () => {
    expect(validerPieceJointe({ fileName: "x.pdf", fileData: "https://evil.example/x.pdf" }).ok).toBe(false);
    expect(validerPieceJointe({ fileName: "", fileData: pdf }).ok).toBe(false);
  });

  it("refuse un fichier de plus de 10 Mo", () => {
    const gros = "data:application/pdf;base64," + Buffer.alloc(PIECE_TAILLE_MAX + 1).toString("base64");
    expect(validerPieceJointe({ fileName: "gros.pdf", fileData: gros }).ok).toBe(false);
  });

  it("ramène un type de document inconnu à AUTRE", () => {
    const v = validerPieceJointe({ fileName: "a.pdf", fileType: "PIRATE", fileData: pdf });
    expect(v.ok && v.piece.fileType).toBe("AUTRE");
  });
});
