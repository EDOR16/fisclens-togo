/**
 * Auto-diagnostic de conformité fiscale (outil interne de pré-revue)
 * ─────────────────────────────────────────────────────────────────────────────
 * Contrôles automatisés sur la comptabilité d'un exercice, inspirés du
 * CGI Togo, du LPF et de l'Acte uniforme SYSCOHADA révisé.
 *
 * ⚠ Document interne, sans valeur officielle : il n'est ni délivré ni reconnu
 *   par l'Office Togolais des Recettes (OTR).
 *
 * Principes :
 *   - périmètre = exercice demandé, écritures comptabilisées (VALIDE/CLOTURE)
 *     uniquement ;
 *   - un contrôle que les données disponibles ne permettent pas de vérifier est
 *     NON_EVALUE : il est exclu du score, et la couverture est affichée ;
 *   - le cœur (`evaluerConformite`) est une fonction pure, testable sans base.
 *
 * Les taux et seuils réglementaires utilisés ci-dessous restent à faire valider
 * par un expert-comptable avant tout usage externe.
 */

import crypto from "crypto";
import { prisma } from "@/lib/server/prisma";
import { STATUTS_COMPTABILISES } from "@/lib/server/exercice";
import {
  runFullAnomalyDetection,
  RawEcritureForAudit,
  RawSaleForAudit,
} from "@/lib/controle/anomaly-rules";

// ─── Types publics ──────────────────────────────────────────────────────────

export type StatutControle = "CONFORME" | "ATTENTION" | "NON_CONFORME" | "NON_EVALUE";

export interface CspCheckItem {
  id: string;
  codeRef: string;
  titre: string;
  description: string;
  statut: StatutControle;
  scoreObtenu: number;
  scoreMax: number;
  impactFcfa?: number;
  recommandation: string;
}

export interface CspPilier {
  id: string;
  titre: string;
  /** Points obtenus sur les contrôles évalués. */
  score: number;
  /** Points possibles sur les contrôles évalués (0 si aucun). */
  scoreMax: number;
  statut: StatutControle;
  controlesEvalues: number;
  controles: CspCheckItem[];
}

export interface CspCouverture {
  controlesEvalues: number;
  controlesTotal: number;
  pointsEvalues: number;
  pointsTotal: number;
  /** Part des points du référentiel effectivement vérifiés (0–100). */
  pourcentage: number;
}

export interface CspEvaluationResult {
  tenantId: string;
  tenantName: string;
  tenantNif: string;
  tenantRccm: string;
  centreFiscal: string;
  regime: string;
  exercice: string;
  /** Score 0–100 calculé sur les seuls contrôles évalués. */
  scoreGlobal: number;
  grade: "A" | "B" | "C";
  statutGlobal: "CONFORME" | "A_REGULARISER" | "CRITIQUE";
  couverture: CspCouverture;
  /** Empreinte SHA-256 du diagnostic (traçabilité interne, pas une certification). */
  hashCertificat: string;
  piliers: CspPilier[];
  alertesBloquantes: string[];
  pointsForts: string[];
  recommandationsPrioritaires: string[];
  totalEcrituresAuditees: number;
  chiffreAffairesTotal: number;
  generatedAt: string;
}

export interface DonneesConformite {
  tenant: {
    id: string;
    name: string;
    nif?: string | null;
    rccm?: string | null;
    centreFiscal?: string | null;
    regime: string;
  };
  exercice: string;
  /** Écritures comptabilisées de l'exercice (déjà filtrées). */
  ecritures: RawEcritureForAudit[];
  /** Factures de vente de l'exercice (déjà filtrées). */
  ventes: RawSaleForAudit[];
  comptesValides?: Set<string>;
  /** Anomalies bloquantes persistées, non résolues, rattachées à l'exercice. */
  bloquantesPersistees: number;
}

// ─── Paramètres réglementaires (à valider par un expert) ────────────────────

export const PARAMS_CONFORMITE = {
  /** Plafond de règlement en espèces par opération (FCFA). */
  plafondEspeces: 500_000,
  /** Plafond de valeur des véhicules de tourisme pour l'amortissement (FCFA). */
  plafondVehicule: 25_000_000,
  /** Taux de l'IMF appliqué au chiffre d'affaires (simplifié, sans plancher/plafond). */
  tauxImf: 0.01,
  /** Tolérance d'écart registre des ventes / classe 70 (conforme, attention). */
  toleranceCa: { conforme: 0.01, attention: 0.05 },
};

export function generateHash(content: string | Buffer): string {
  return crypto.createHash("sha256").update(content).digest("hex");
}

// ─── Utilitaires ─────────────────────────────────────────────────────────────

const n = (v: number | bigint) => Number(v);
const fcfa = (v: number) => `${Math.round(v).toLocaleString("fr-FR")} FCFA`;

function controle(
  base: Omit<CspCheckItem, "statut" | "scoreObtenu" | "recommandation" | "impactFcfa">,
  statut: StatutControle,
  recommandation: string,
  opts: { scoreObtenu?: number; impactFcfa?: number } = {}
): CspCheckItem {
  const scoreObtenu =
    opts.scoreObtenu ??
    (statut === "CONFORME" ? base.scoreMax : statut === "ATTENTION" ? Math.round(base.scoreMax / 2) : 0);
  return {
    ...base,
    statut,
    scoreObtenu: statut === "NON_EVALUE" ? 0 : scoreObtenu,
    impactFcfa: opts.impactFcfa && opts.impactFcfa > 0 ? Math.round(opts.impactFcfa) : undefined,
    recommandation,
  };
}

function pilier(id: string, titre: string, controles: CspCheckItem[]): CspPilier {
  const evalues = controles.filter((c) => c.statut !== "NON_EVALUE");
  const statut: StatutControle =
    evalues.length === 0
      ? "NON_EVALUE"
      : evalues.some((c) => c.statut === "NON_CONFORME")
      ? "NON_CONFORME"
      : evalues.some((c) => c.statut === "ATTENTION")
      ? "ATTENTION"
      : "CONFORME";
  return {
    id,
    titre,
    score: evalues.reduce((s, c) => s + c.scoreObtenu, 0),
    scoreMax: evalues.reduce((s, c) => s + c.scoreMax, 0),
    statut,
    controlesEvalues: evalues.length,
    controles,
  };
}

// ─── Cœur pur ────────────────────────────────────────────────────────────────

export function evaluerConformite(
  data: DonneesConformite,
  now: Date = new Date()
): CspEvaluationResult {
  const { tenant, exercice, ecritures, ventes } = data;
  const P = PARAMS_CONFORMITE;

  const audit = runFullAnomalyDetection(ecritures, ventes, undefined, data.comptesValides);
  const anomaliesDe = (type: string) => audit.anomalies.filter((a) => a.type === type);

  // Agrégats
  const lignes = ecritures.flatMap((e) => e.lines);
  let totalDebit = 0;
  let totalCredit = 0;
  const solde = (pred: (code: string) => boolean, sens: "D" | "C") => {
    let s = 0;
    for (const l of lignes) {
      if (!pred(l.accountCode)) continue;
      s += sens === "D" ? n(l.debit) - n(l.credit) : n(l.credit) - n(l.debit);
    }
    return s;
  };
  for (const l of lignes) {
    totalDebit += n(l.debit);
    totalCredit += n(l.credit);
  }
  const aDesLignes = lignes.length > 0;
  const mouvemente = (pred: (code: string) => boolean) => lignes.some((l) => pred(l.accountCode));

  const ca70 = solde((c) => c.startsWith("70"), "C");
  const caVentes = ventes.reduce((s, v) => s + n(v.montantHT), 0);
  const caTotal = Math.max(ca70, caVentes);

  // ═══ Pilier 1 — Équilibre & intégrité SYSCOHADA ═══
  const p1: CspCheckItem[] = [];
  {
    const base = {
      id: "ctrl-1-1",
      codeRef: "Acte Uniforme OHADA art. 17",
      titre: "Équilibre Débit = Crédit sur l'exercice",
      description: "Vérifie la partie double sur l'ensemble des écritures comptabilisées de l'exercice.",
      scoreMax: 6,
    };
    const ecart = Math.abs(totalDebit - totalCredit);
    p1.push(
      !aDesLignes
        ? controle(base, "NON_EVALUE", "Aucune écriture comptabilisée sur l'exercice.")
        : ecart === 0
        ? controle(base, "CONFORME", "Total des débits égal au total des crédits.")
        : controle(base, "NON_CONFORME", `Écart de ${fcfa(ecart)} entre débits et crédits. Identifier les pièces déséquilibrées.`, { impactFcfa: ecart })
    );
  }
  {
    const base = {
      id: "ctrl-1-2",
      codeRef: "LPF & SYSCOHADA",
      titre: "Présence d'écritures comptabilisées",
      description: "Le diagnostic n'a de sens que si les journaux de l'exercice sont alimentés et validés.",
      scoreMax: 4,
    };
    p1.push(
      aDesLignes
        ? controle(base, "CONFORME", `${ecritures.length} écriture(s) comptabilisée(s) sur l'exercice ${exercice}.`)
        : controle(base, "NON_CONFORME", `Aucune écriture validée sur l'exercice ${exercice}. Validez vos brouillons ou importez vos pièces.`)
    );
  }
  {
    const base = {
      id: "ctrl-1-3",
      codeRef: "SYSCOHADA (compte 571)",
      titre: "Absence de caisse créditrice",
      description: "Un solde de caisse créditeur est matériellement impossible et signale des recettes non enregistrées.",
      scoreMax: 5,
    };
    const est571 = (c: string) => c.startsWith("571");
    const caisse = solde(est571, "D");
    p1.push(
      !mouvemente(est571)
        ? controle(base, "NON_EVALUE", "Aucun mouvement de caisse (571) sur l'exercice.")
        : caisse >= 0
        ? controle(base, "CONFORME", `Solde de caisse débiteur ou nul (${fcfa(caisse)}).`)
        : controle(base, "NON_CONFORME", `Solde de caisse créditeur de ${fcfa(-caisse)}. Régulariser les encaissements ou les à-nouveaux.`, { impactFcfa: -caisse })
    );
  }
  const totalBloquantes = audit.bloquantes + data.bloquantesPersistees;
  {
    const base = {
      id: "ctrl-1-4",
      codeRef: "LPF & SYSCOHADA",
      titre: "Absence d'anomalies bloquantes",
      description: "Déséquilibres d'écriture, comptes hors plan, doublons de pièces, plus les anomalies persistées non résolues.",
      scoreMax: 5,
    };
    p1.push(
      !aDesLignes && data.bloquantesPersistees === 0
        ? controle(base, "NON_EVALUE", "Aucune écriture à contrôler.")
        : totalBloquantes === 0
        ? controle(base, "CONFORME", "Aucune anomalie bloquante active.")
        : controle(
            base,
            "NON_CONFORME",
            `${totalBloquantes} anomalie(s) bloquante(s) (${audit.bloquantes} détectée(s) à l'instant, ${data.bloquantesPersistees} persistée(s) non résolue(s)). À régulariser avant le dépôt de la DSF.`
          )
    );
  }

  // ═══ Pilier 2 — TVA & chiffre d'affaires ═══
  const p2: CspCheckItem[] = [];
  {
    const base = {
      id: "ctrl-2-1",
      codeRef: "CGI Togo art. 195",
      titre: "Calcul de la TVA collectée sur les factures de vente",
      description: "Recalcule, facture par facture, la TVA à partir du montant HT et du taux appliqué.",
      scoreMax: 8,
    };
    const incoherentes = ventes.filter(
      (v) => Math.abs(n(v.montantTVA) - Math.round((n(v.montantHT) * v.tauxTVA) / 100)) > 5
    );
    p2.push(
      ventes.length === 0
        ? controle(base, "NON_EVALUE", "Aucune facture de vente enregistrée sur l'exercice.")
        : incoherentes.length === 0
        ? controle(base, "CONFORME", `TVA cohérente sur les ${ventes.length} facture(s) de vente.`)
        : controle(
            base,
            "NON_CONFORME",
            `${incoherentes.length} facture(s) sur ${ventes.length} présentent une TVA incohérente avec leur taux. Corriger les factures concernées.`,
            {
              scoreObtenu: incoherentes.length / ventes.length <= 0.05 ? 4 : 0,
              impactFcfa: incoherentes.reduce(
                (s, v) => s + Math.abs(n(v.montantTVA) - Math.round((n(v.montantHT) * v.tauxTVA) / 100)),
                0
              ),
            }
          )
    );
  }
  {
    const base = {
      id: "ctrl-2-2",
      codeRef: "LPF (concordance du CA)",
      titre: "Concordance registre des ventes / comptes 70",
      description:
        "Compare le total HT des factures de vente au chiffre d'affaires comptabilisé en classe 70. La concordance avec les déclarations déposées n'est pas vérifiée (déclarations non enregistrées dans FiscLens).",
      scoreMax: 6,
    };
    if (ventes.length === 0 || ca70 <= 0) {
      p2.push(controle(base, "NON_EVALUE", "Registre des ventes ou chiffre d'affaires comptable absent : comparaison impossible."));
    } else {
      const ecart = Math.abs(caVentes - ca70);
      const ratio = ecart / Math.max(ca70, caVentes);
      p2.push(
        ratio <= P.toleranceCa.conforme
          ? controle(base, "CONFORME", `Écart de ${fcfa(ecart)} (${(ratio * 100).toFixed(1)} %) : concordance satisfaisante.`)
          : ratio <= P.toleranceCa.attention
          ? controle(base, "ATTENTION", `Écart de ${fcfa(ecart)} (${(ratio * 100).toFixed(1)} %) entre factures (${fcfa(caVentes)}) et classe 70 (${fcfa(ca70)}). À justifier.`, { impactFcfa: ecart })
          : controle(base, "NON_CONFORME", `Écart de ${fcfa(ecart)} (${(ratio * 100).toFixed(1)} %) entre factures (${fcfa(caVentes)}) et classe 70 (${fcfa(ca70)}). Risque de minoration ou de double comptabilisation.`, { impactFcfa: ecart })
      );
    }
  }
  p2.push(
    controle(
      {
        id: "ctrl-2-3",
        codeRef: "CGI art. 202 (exclusions TVA)",
        titre: "Exclusions du droit à déduction de TVA",
        description: "TVA non déductible sur certaines dépenses (véhicules de tourisme, représentation…).",
        scoreMax: 6,
      },
      "NON_EVALUE",
      "Non vérifiable automatiquement : nécessite la qualification de chaque dépense. À revoir manuellement."
    )
  );

  // ═══ Pilier 3 — IS & réintégrations ═══
  const p3: CspCheckItem[] = [];
  {
    const base = {
      id: "ctrl-3-1",
      codeRef: "CGI Togo (charges non déductibles)",
      titre: "Amendes et pénalités à réintégrer",
      description: "Les amendes et pénalités ne sont pas déductibles du résultat fiscal.",
      scoreMax: 5,
    };
    const estPenalite = (c: string) => c.startsWith("6418") || c.startsWith("658");
    const penalites = solde(estPenalite, "D");
    p3.push(
      !aDesLignes
        ? controle(base, "NON_EVALUE", "Aucune écriture à contrôler.")
        : penalites > 0
        ? controle(base, "ATTENTION", `${fcfa(penalites)} d'amendes/pénalités (6418, 658) : à réintégrer au tableau de passage.`, { impactFcfa: penalites })
        : controle(base, "CONFORME", "Aucune amende ou pénalité comptabilisée.")
    );
  }
  {
    const base = {
      id: "ctrl-3-2",
      codeRef: "CGI Togo (IMF)",
      titre: "Charge d'impôt et minimum forfaitaire : IS (27%) vs IMF (1%)",
      description: `Compare l'impôt sur le résultat comptabilisé (comptes 89) à une estimation de l'IMF (${P.tauxImf * 100} % du CA, sans plancher ni plafond).`,
      scoreMax: 5,
    };
    const impot = solde((c) => c.startsWith("89"), "D");
    const imf = Math.round(caTotal * P.tauxImf);
    p3.push(
      caTotal <= 0
        ? controle(base, "NON_EVALUE", "Pas de chiffre d'affaires : IMF non estimable.")
        : impot >= imf
        ? controle(base, "CONFORME", `Impôt comptabilisé ${fcfa(impot)} ≥ IMF estimé ${fcfa(imf)}.`)
        : impot <= 0
        ? controle(base, "ATTENTION", `Aucune charge d'impôt (89) comptabilisée ; IMF estimé à ${fcfa(imf)}. Normal en cours d'exercice, à constater à la clôture.`, { impactFcfa: imf })
        : controle(base, "NON_CONFORME", `Impôt comptabilisé ${fcfa(impot)} inférieur à l'IMF estimé ${fcfa(imf)}.`, { impactFcfa: imf - impot })
    );
  }
  {
    const base = {
      id: "ctrl-3-3",
      codeRef: "CGI Togo (amortissements)",
      titre: "Plafond des véhicules de tourisme (25 000 000 FCFA)",
      description: "L'amortissement n'est déductible que dans la limite de ce plafond de valeur. Contrôle sur les acquisitions de matériel de transport (245) de l'exercice.",
      scoreMax: 5,
    };
    const acquisitions = ecritures
      .map((e) => e.lines.filter((l) => l.accountCode.startsWith("245")).reduce((s, l) => s + n(l.debit), 0))
      .filter((v) => v > 0);
    const auDela = acquisitions.filter((v) => v > P.plafondVehicule);
    p3.push(
      acquisitions.length === 0
        ? controle(base, "NON_EVALUE", "Aucune acquisition de matériel de transport sur l'exercice.")
        : auDela.length === 0
        ? controle(base, "CONFORME", `${acquisitions.length} acquisition(s), toutes sous le plafond.`)
        : controle(
            base,
            "ATTENTION",
            `${auDela.length} acquisition(s) au-delà de ${fcfa(P.plafondVehicule)}. S'il s'agit de véhicules de tourisme, réintégrer la quote-part d'amortissement excédentaire.`,
            { impactFcfa: auDela.reduce((s, v) => s + (v - P.plafondVehicule), 0) }
          )
    );
  }

  // ═══ Pilier 4 — Retenues à la source ═══
  const p4: CspCheckItem[] = [];
  {
    const honoraires = solde((c) => c.startsWith("632"), "D");
    p4.push(
      controle(
        {
          id: "ctrl-4-1",
          codeRef: "CGI (retenues BIC/BNC)",
          titre: "Retenues BIC (5%) et BNC (10%) sur prestataires",
          description: "Retenue à la source sur honoraires, commissions et prestations de tiers.",
          scoreMax: 5,
        },
        "NON_EVALUE",
        honoraires > 0
          ? `Non vérifiable automatiquement (statut fiscal des prestataires inconnu). ${fcfa(honoraires)} d'honoraires (632) à revoir.`
          : "Non vérifiable automatiquement : statut fiscal des prestataires inconnu."
      )
    );
  }
  p4.push(
    controle(
      {
        id: "ctrl-4-2",
        codeRef: "CGI (non-résidents)",
        titre: "Retenue sur prestataires non-résidents",
        description: "Retenue sur les rémunérations versées à des prestataires étrangers hors convention.",
        scoreMax: 5,
      },
      "NON_EVALUE",
      "Non vérifiable automatiquement : la résidence des prestataires n'est pas enregistrée."
    )
  );
  {
    const base = {
      id: "ctrl-4-3",
      codeRef: "CGI (retenue sur loyers)",
      titre: "Retenue sur loyers",
      description: "Cohérence des retenues sur loyers (4421) avec les loyers comptabilisés (621/622), selon le moteur d'anomalies.",
      scoreMax: 5,
    };
    const loyers = solde((c) => c.startsWith("622"), "D");
    const retenues = mouvemente((c) => c.startsWith("4421"));
    const anomalies = anomaliesDe("TAUX_RETENUE_INCORRECT");
    p4.push(
      loyers <= 0
        ? controle(base, "NON_EVALUE", "Aucun loyer (622) comptabilisé sur l'exercice.")
        : anomalies.length > 0
        ? controle(base, "NON_CONFORME", `${anomalies.length} pièce(s) avec un taux de retenue incohérent.`, {
            impactFcfa: anomalies.reduce((s, a) => s + (a.montantImpact || 0), 0),
          })
        : !retenues
        ? controle(base, "ATTENTION", `${fcfa(loyers)} de loyers sans aucune retenue (4421). Vérifier si les bailleurs y sont soumis.`)
        : controle(base, "CONFORME", "Retenues sur loyers cohérentes avec les loyers comptabilisés.")
    );
  }

  // ═══ Pilier 5 — Masse salariale, CNSS & AMU ═══
  const p5: CspCheckItem[] = [];
  p5.push(
    controle(
      {
        id: "ctrl-5-1",
        codeRef: "CGI Togo art. 74",
        titre: "Barème progressif de l'IRPP sur salaires",
        description: "Application du barème IRPP aux rémunérations.",
        scoreMax: 5,
      },
      "NON_EVALUE",
      "Non vérifiable : les bulletins de paie individuels ne sont pas tenus dans FiscLens."
    )
  );
  {
    const base = {
      id: "ctrl-5-2",
      codeRef: "Code de sécurité sociale",
      titre: "Cohérence des cotisations sociales (CNSS / AMU)",
      description: "Rapport charges patronales (663/664) / salaires bruts (661/662) des pièces du journal de paie, selon le moteur d'anomalies.",
      scoreMax: 5,
    };
    const paie = ecritures.some(
      (e) => e.journal === "PAIE" && e.lines.some((l) => l.accountCode.startsWith("661") || l.accountCode.startsWith("662"))
    );
    const anomalies = anomaliesDe("TAUX_SOCIAL_INCORRECT");
    p5.push(
      !paie
        ? controle(base, "NON_EVALUE", "Aucune écriture de paie (journal PAIE) sur l'exercice.")
        : anomalies.length > 0
        ? controle(base, "ATTENTION", `${anomalies.length} pièce(s) de paie avec un taux de charges patronales inhabituel.`, {
            impactFcfa: anomalies.reduce((s, a) => s + (a.montantImpact || 0), 0),
          })
        : controle(base, "CONFORME", "Taux de charges patronales cohérent sur les pièces de paie.")
    );
  }
  p5.push(
    controle(
      {
        id: "ctrl-5-3",
        codeRef: "CGI (déclarations de salaires)",
        titre: "Rapprochement salaires comptabilisés / déclarations",
        description: "La masse salariale comptabilisée doit correspondre aux déclarations sociales et fiscales.",
        scoreMax: 5,
      },
      "NON_EVALUE",
      "Non vérifiable : les déclarations de salaires ne sont pas enregistrées dans FiscLens."
    )
  );

  // ═══ Pilier 6 — Espèces & trésorerie ═══
  const p6: CspCheckItem[] = [];
  {
    const base = {
      id: "ctrl-6-1",
      codeRef: "LPF art. 45",
      titre: "Règlements en espèces au-delà de 500 000 FCFA",
      description: "Les charges réglées en espèces au-delà du plafond par opération ne sont pas déductibles.",
      scoreMax: 5,
    };
    const sorties = ecritures
      .map((e) => ({ e, montant: e.lines.filter((l) => l.accountCode.startsWith("571")).reduce((s, l) => s + n(l.credit), 0) }))
      .filter((x) => x.montant > 0);
    const auDela = sorties.filter((x) => x.montant > P.plafondEspeces);
    p6.push(
      sorties.length === 0
        ? controle(base, "NON_EVALUE", "Aucune sortie de caisse sur l'exercice.")
        : auDela.length === 0
        ? controle(base, "CONFORME", `${sorties.length} sortie(s) de caisse, toutes sous le plafond.`)
        : controle(
            base,
            "NON_CONFORME",
            `${auDela.length} sortie(s) de caisse au-delà de ${fcfa(P.plafondEspeces)} (pièces : ${auDela
              .slice(0, 5)
              .map((x) => x.e.piece)
              .join(", ")}${auDela.length > 5 ? "…" : ""}). Charges correspondantes potentiellement non déductibles.`,
            { impactFcfa: auDela.reduce((s, x) => s + x.montant, 0) }
          )
    );
  }
  p6.push(
    controle(
      {
        id: "ctrl-6-2",
        codeRef: "Réglementation BCEAO / UEMOA",
        titre: "Rapprochements bancaires",
        description: "Chaque compte de trésorerie doit disposer d'un état de rapprochement.",
        scoreMax: 5,
      },
      "NON_EVALUE",
      "Non vérifiable : aucun état de rapprochement n'est encore tenu dans FiscLens."
    )
  );

  // ═══ Pilier 7 — DSF & pièces ═══
  const p7: CspCheckItem[] = [];
  p7.push(
    controle(
      {
        id: "ctrl-7-1",
        codeRef: "SYSCOHADA révisé",
        titre: "Complétude de la liasse DSF",
        description: "Bilan, compte de résultat, TFT et notes annexes.",
        scoreMax: 3,
      },
      "NON_EVALUE",
      "Non vérifié automatiquement : contrôler la liasse avant dépôt."
    )
  );
  {
    const base = {
      id: "ctrl-7-2",
      codeRef: "LPF (facturation)",
      titre: "Absence de numéros de facture en double",
      description: "Vérifie l'unicité des numéros de pièces de vente.",
      scoreMax: 2,
    };
    const doublons = anomaliesDe("FACTURE_NUMERO_DUPLIQUE");
    p7.push(
      !aDesLignes
        ? controle(base, "NON_EVALUE", "Aucune écriture à contrôler.")
        : doublons.length === 0
        ? controle(base, "CONFORME", "Aucun doublon de numéro de pièce détecté.")
        : controle(base, "NON_CONFORME", `${doublons.length} doublon(s) de numéro de pièce. Risque de rejet de déductibilité.`)
    );
  }

  // ═══ Synthèse ═══
  const piliers: CspPilier[] = [
    pilier("p1", "1. Équilibre & intégrité SYSCOHADA", p1),
    pilier("p2", "2. TVA & chiffre d'affaires", p2),
    pilier("p3", "3. IS & réintégrations", p3),
    pilier("p4", "4. Retenues à la source", p4),
    pilier("p5", "5. Masse salariale, CNSS & AMU", p5),
    pilier("p6", "6. Espèces & trésorerie", p6),
    pilier("p7", "7. Liasse DSF & pièces", p7),
  ];

  const tous = piliers.flatMap((p) => p.controles);
  const evalues = tous.filter((c) => c.statut !== "NON_EVALUE");
  const pointsTotal = tous.reduce((s, c) => s + c.scoreMax, 0);
  const pointsEvalues = evalues.reduce((s, c) => s + c.scoreMax, 0);
  const obtenu = evalues.reduce((s, c) => s + c.scoreObtenu, 0);
  const couverture: CspCouverture = {
    controlesEvalues: evalues.length,
    controlesTotal: tous.length,
    pointsEvalues,
    pointsTotal,
    pourcentage: pointsTotal > 0 ? Math.round((pointsEvalues / pointsTotal) * 100) : 0,
  };

  let scoreGlobal = pointsEvalues > 0 ? Math.round((obtenu / pointsEvalues) * 100) : 0;
  if (totalBloquantes > 0) scoreGlobal = Math.min(scoreGlobal, totalBloquantes >= 2 ? 45 : 65);

  // Grade A : bon score, aucune anomalie bloquante ET au moins la moitié du référentiel vérifiée.
  const grade: "A" | "B" | "C" =
    scoreGlobal >= 85 && totalBloquantes === 0 && couverture.pourcentage >= 50
      ? "A"
      : scoreGlobal >= 60
      ? "B"
      : "C";
  const statutGlobal = grade === "A" ? "CONFORME" : grade === "B" ? "A_REGULARISER" : "CRITIQUE";

  const alertesBloquantes: string[] = [];
  const recommandationsPrioritaires: string[] = [];
  const pointsForts: string[] = [];
  for (const a of audit.anomalies) {
    if (a.severite === "BLOQUANT") {
      alertesBloquantes.push(`[Anomalie bloquante] ${a.description}`);
      recommandationsPrioritaires.push(a.description);
    }
  }
  for (const c of tous) {
    if (c.statut === "NON_CONFORME") {
      alertesBloquantes.push(`[${c.codeRef}] ${c.titre} : ${c.recommandation}`);
      recommandationsPrioritaires.push(c.recommandation);
    } else if (c.statut === "ATTENTION") {
      recommandationsPrioritaires.push(`[${c.codeRef}] ${c.titre} : ${c.recommandation}`);
    } else if (c.statut === "CONFORME") {
      pointsForts.push(c.titre);
    }
  }

  const generatedAt = now.toISOString();
  const empreinte = generateHash(
    JSON.stringify({
      tenantId: tenant.id,
      nif: tenant.nif || null,
      exercice,
      scoreGlobal,
      grade,
      couverture,
      controles: tous.map((c) => [c.id, c.statut, c.scoreObtenu, c.impactFcfa ?? 0]),
      generatedAt,
    })
  );

  return {
    tenantId: tenant.id,
    tenantName: tenant.name,
    tenantNif: tenant.nif || "N/A",
    tenantRccm: tenant.rccm || "N/A",
    centreFiscal: tenant.centreFiscal || "Non renseigné",
    regime: tenant.regime,
    exercice,
    scoreGlobal,
    grade,
    statutGlobal,
    couverture,
    hashCertificat: empreinte,
    piliers,
    alertesBloquantes,
    pointsForts,
    recommandationsPrioritaires,
    totalEcrituresAuditees: ecritures.length,
    chiffreAffairesTotal: caTotal,
    generatedAt,
  };
}

// ─── Chargement (base de données) ────────────────────────────────────────────

export function exerciceValide(v: unknown): v is string {
  if (typeof v !== "string" || !/^\d{4}$/.test(v)) return false;
  const y = Number(v);
  return y > 1900 && y <= new Date().getUTCFullYear() + 1;
}

export async function chargerDonneesConformite(tenantId: string, exercice: string): Promise<DonneesConformite> {
  const tenant = await prisma.tenant.findUnique({ where: { id: tenantId } });
  if (!tenant) throw new Error("Dossier fiscal (tenant) introuvable");

  const debut = `${exercice}-01-01`;
  const fin = `${exercice}-12-31`;

  const [ecritures, ventes, comptesPlan, bloquantesPersistees] = await Promise.all([
    prisma.ecriture.findMany({
      where: { tenantId, status: { in: STATUTS_COMPTABILISES }, date: { gte: debut, lte: fin } },
      select: {
        id: true,
        journal: true,
        date: true,
        piece: true,
        libelle: true,
        status: true,
        documentUrl: true,
        documentName: true,
        lines: { select: { id: true, accountCode: true, libelle: true, debit: true, credit: true } },
      },
    }),
    prisma.sale.findMany({
      where: { tenantId, date: { gte: debut, lte: fin } },
      select: {
        id: true,
        date: true,
        refFacture: true,
        montantHT: true,
        tauxTVA: true,
        montantTVA: true,
        montantTTC: true,
        client: { select: { code: true, name: true } },
      },
    }),
    prisma.comptePlan.findMany({ where: { tenantId }, select: { code: true } }),
    prisma.anomalieDetectee.count({
      where: {
        tenantId,
        statut: "A_EXAMINER",
        severite: "BLOQUANT",
        OR: [{ ecritureId: null }, { ecriture: { date: { gte: debut, lte: fin } } }],
      },
    }),
  ]);

  return {
    tenant,
    exercice,
    ecritures: ecritures as RawEcritureForAudit[],
    ventes: ventes as RawSaleForAudit[],
    comptesValides: new Set(comptesPlan.map((c) => c.code)),
    bloquantesPersistees,
  };
}

/** Charge les données de l'exercice et exécute l'auto-diagnostic. */
export async function runCspEvaluation(
  tenantId: string,
  exercice: string = String(new Date().getUTCFullYear())
): Promise<CspEvaluationResult> {
  if (!exerciceValide(exercice)) throw new Error(`Exercice invalide : ${exercice}`);
  return evaluerConformite(await chargerDonneesConformite(tenantId, exercice));
}
