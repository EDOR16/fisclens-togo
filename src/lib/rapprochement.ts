/**
 * Rapprochement bancaire — fonctions pures (lecture d'un relevé CSV et appariement
 * avec les mouvements du compte de banque 52x).
 *
 * Convention de signe : montant > 0 = entrée d'argent sur le compte.
 *   - relevé : crédit bancaire (versement reçu) = positif ;
 *   - comptabilité (52x) : débit = entrée → montant = débit − crédit.
 */

export type OperationReleve = { id: string; date: string; libelle: string; montant: number };
export type MouvementCompta = { id: string; date: string; piece: string; libelle: string; montant: number };

export type LectureReleve = { operations: OperationReleve[]; erreurs: string[] };

const normaliser = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();

/** Découpe une ligne CSV (guillemets gérés). */
function decouper(ligne: string, sep: string): string[] {
  const out: string[] = [];
  let cur = "";
  let q = false;
  for (let i = 0; i < ligne.length; i++) {
    const c = ligne[i];
    if (c === '"') {
      if (q && ligne[i + 1] === '"') {
        cur += '"';
        i++;
      } else q = !q;
    } else if (c === sep && !q) {
      out.push(cur);
      cur = "";
    } else cur += c;
  }
  out.push(cur);
  return out.map((x) => x.trim());
}

/** "1 234 567,50" | "1234567.5" | "-12 000" | "(12 000)" → nombre (FCFA arrondis). */
export function lireMontant(brut: string): number | null {
  let s = (brut || "").replace(/[\s  ]/g, "").replace(/fcfa|xof|cfa/gi, "");
  if (!s) return null;
  let negatif = false;
  if (/^\(.*\)$/.test(s)) {
    negatif = true;
    s = s.slice(1, -1);
  }
  if (s.startsWith("-")) {
    negatif = !negatif;
    s = s.slice(1);
  } else if (s.startsWith("+")) s = s.slice(1);
  if (s.includes(",") && s.includes(".")) {
    // le dernier séparateur est le décimal
    s = s.lastIndexOf(",") > s.lastIndexOf(".") ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, "");
  } else if (s.includes(",")) {
    s = /,\d{1,2}$/.test(s) ? s.replace(",", ".") : s.replace(/,/g, "");
  } else if ((s.match(/\./g) || []).length > 1 || /\.\d{3}$/.test(s)) {
    s = s.replace(/\./g, "");
  }
  if (!/^\d+(\.\d+)?$/.test(s)) return null;
  const v = Math.round(Number(s));
  return negatif ? -v : v;
}

/** "31/12/2026" | "31-12-26" | "2026-12-31" → "2026-12-31". */
export function lireDate(brut: string): string | null {
  const s = (brut || "").trim();
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s);
  if (m) return valider(+m[1], +m[2], +m[3]);
  m = /^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{2}|\d{4})$/.exec(s);
  if (m) {
    const y = m[3].length === 2 ? 2000 + +m[3] : +m[3];
    return valider(y, +m[2], +m[1]);
  }
  return null;
}

function valider(y: number, mo: number, d: number): string | null {
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
  return `${y}-${String(mo).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

/**
 * Lit un relevé CSV. Colonnes reconnues (en-tête obligatoire, ordre libre) :
 *   date | libellé | montant   ou   date | libellé | débit | crédit
 * Séparateur « ; » ou « , » (détecté sur l'en-tête).
 */
export function lireReleveCsv(texte: string): LectureReleve {
  const erreurs: string[] = [];
  const lignes = texte.replace(/^﻿/, "").split(/\r?\n/).filter((l) => l.trim() !== "");
  if (lignes.length < 2) return { operations: [], erreurs: ["Fichier vide ou sans ligne de données."] };

  const entete = lignes[0];
  const sep = (entete.match(/;/g) || []).length >= (entete.match(/,/g) || []).length ? ";" : ",";
  const cols = decouper(entete, sep).map(normaliser);
  const trouve = (...mots: string[]) => cols.findIndex((c) => mots.some((m) => c.includes(m)));

  const iDate = trouve("date");
  const iLib = trouve("libelle", "description", "intitule", "operation", "motif");
  const iMontant = trouve("montant", "amount");
  const iDebit = trouve("debit", "retrait", "sortie");
  const iCredit = trouve("credit", "versement", "depot", "entree");

  if (iDate < 0) return { operations: [], erreurs: ["Colonne « date » introuvable dans l'en-tête."] };
  if (iMontant < 0 && (iDebit < 0 || iCredit < 0)) {
    return { operations: [], erreurs: ["Colonnes « montant » ou « débit » et « crédit » introuvables dans l'en-tête."] };
  }

  const operations: OperationReleve[] = [];
  for (let n = 1; n < lignes.length; n++) {
    const c = decouper(lignes[n], sep);
    const date = lireDate(c[iDate] ?? "");
    let montant: number | null;
    if (iMontant >= 0) {
      montant = lireMontant(c[iMontant] ?? "");
    } else {
      const d = lireMontant(c[iDebit] ?? "") ?? 0;
      const cr = lireMontant(c[iCredit] ?? "") ?? 0;
      montant = c[iDebit]?.trim() || c[iCredit]?.trim() ? cr - Math.abs(d) : null;
    }
    if (!date || montant === null) {
      erreurs.push(`Ligne ${n + 1} ignorée (date ou montant illisible).`);
      continue;
    }
    if (montant === 0) continue;
    operations.push({ id: `r${n}`, date, libelle: iLib >= 0 ? c[iLib] ?? "" : "", montant });
  }
  return { operations, erreurs };
}

// ─── Appariement ────────────────────────────────────────────────────────────

export type StatutRapprochement = "RAPPROCHE" | "AMBIGU" | "RELEVE_SEUL" | "COMPTA_SEUL";

export type LigneRapprochement = {
  statut: StatutRapprochement;
  releve?: OperationReleve;
  compta?: MouvementCompta;
  /** Écritures candidates quand l'appariement est ambigu. */
  candidats?: MouvementCompta[];
  ecartJours?: number;
};

export type ResultatRapprochement = {
  lignes: LigneRapprochement[];
  totalReleve: number;
  totalCompta: number;
  ecart: number;
  nbRapprochees: number;
};

const jours = (a: string, b: string) => Math.round(Math.abs(Date.parse(a) - Date.parse(b)) / 86_400_000);

/**
 * Apparie chaque opération du relevé à un mouvement comptable de même montant,
 * à ±`toleranceJours` jours, au plus proche en date. Une seule correspondance par
 * mouvement. Si deux mouvements sont à égale distance : AMBIGU (choix manuel).
 * Les mouvements comptables sont limités à la période du relevé (± la tolérance).
 */
export function rapprocher(
  releve: OperationReleve[],
  compta: MouvementCompta[],
  toleranceJours = 5
): ResultatRapprochement {
  const dates = releve.map((r) => r.date).sort();
  const decaler = (d: string, j: number) => new Date(Date.parse(d) + j * 86_400_000).toISOString().slice(0, 10);
  // Période du relevé élargie de la tolérance de chaque côté.
  const debut = dates[0] ? decaler(dates[0], -toleranceJours) : undefined;
  const fin = dates[0] ? decaler(dates[dates.length - 1], toleranceJours) : undefined;
  const periode = debut && fin ? compta.filter((m) => m.date >= debut && m.date <= fin) : [];

  const libres = new Set(periode.map((m) => m.id));
  const lignes: LigneRapprochement[] = [];
  const ordonne = [...releve].sort((a, b) => a.date.localeCompare(b.date));

  for (const op of ordonne) {
    const candidats = periode
      .filter((m) => libres.has(m.id) && m.montant === op.montant && jours(m.date, op.date) <= toleranceJours)
      .map((m) => ({ m, d: jours(m.date, op.date) }))
      .sort((a, b) => a.d - b.d);

    if (candidats.length === 0) {
      lignes.push({ statut: "RELEVE_SEUL", releve: op });
    } else if (candidats.length > 1 && candidats[0].d === candidats[1].d) {
      lignes.push({
        statut: "AMBIGU",
        releve: op,
        candidats: candidats.filter((c) => c.d === candidats[0].d).map((c) => c.m),
      });
    } else {
      libres.delete(candidats[0].m.id);
      lignes.push({ statut: "RAPPROCHE", releve: op, compta: candidats[0].m, ecartJours: candidats[0].d });
    }
  }

  // Les mouvements candidats d'une ligne ambiguë ne sont pas « comptabilité seule ».
  const enAttente = new Set(lignes.flatMap((l) => (l.candidats ?? []).map((c) => c.id)));
  for (const m of periode) {
    if (libres.has(m.id) && !enAttente.has(m.id)) lignes.push({ statut: "COMPTA_SEUL", compta: m });
  }

  const totalReleve = releve.reduce((s, r) => s + r.montant, 0);
  const totalCompta = periode.reduce((s, m) => s + m.montant, 0);
  return {
    lignes,
    totalReleve,
    totalCompta,
    ecart: totalReleve - totalCompta,
    nbRapprochees: lignes.filter((l) => l.statut === "RAPPROCHE").length,
  };
}

/** Résout manuellement une ligne ambiguë en choisissant le mouvement comptable. */
export function choisirCandidat(
  res: ResultatRapprochement,
  index: number,
  mouvementId: string
): ResultatRapprochement {
  const l = res.lignes[index];
  if (!l || l.statut !== "AMBIGU" || !l.releve) return res;
  const choisi = l.candidats?.find((c) => c.id === mouvementId);
  if (!choisi) return res;
  const autres = (l.candidats ?? []).filter((c) => c.id !== mouvementId);
  // Les autres candidats restent dans une autre ligne ambiguë éventuelle ; sinon ils redeviennent « comptabilité seule ».
  const encoreCandidats = new Set(
    res.lignes.flatMap((x, i) => (i !== index && x.statut === "AMBIGU" ? (x.candidats ?? []).map((c) => c.id) : []))
  );
  const lignes = res.lignes
    .map((x, i) =>
      i === index
        ? { statut: "RAPPROCHE" as const, releve: l.releve, compta: choisi, ecartJours: jours(choisi.date, l.releve!.date) }
        : x.statut === "AMBIGU"
        ? { ...x, candidats: (x.candidats ?? []).filter((c) => c.id !== mouvementId) }
        : x
    )
    .map((x) =>
      x.statut === "AMBIGU" && (x.candidats ?? []).length === 1
        ? { statut: "RAPPROCHE" as const, releve: x.releve, compta: x.candidats![0], ecartJours: jours(x.candidats![0].date, x.releve!.date) }
        : x
    );
  for (const a of autres) {
    if (!encoreCandidats.has(a.id) && !lignes.some((x) => x.compta?.id === a.id)) lignes.push({ statut: "COMPTA_SEUL", compta: a });
  }
  return { ...res, lignes, nbRapprochees: lignes.filter((x) => x.statut === "RAPPROCHE").length };
}
