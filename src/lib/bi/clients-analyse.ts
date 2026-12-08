/**
 * Analyse clients du Workspace BI : concentration du chiffre d'affaires et
 * clients en train de partir (attrition).
 *
 * Fonctions pures, calculées uniquement à partir des ventes enregistrées.
 * Aucune valeur forfaitaire : une donnée insuffisante donne `null` et une raison.
 */

export type VenteClient = {
  clientId: string;
  /** YYYY-MM-DD */
  date: string;
  montantHT: number;
};

export type ClientInfo = { id: string; code: string; nom: string };

const JOUR_MS = 86_400_000;

function jours(debut: string, fin: string): number {
  return Math.round((Date.parse(`${fin}T00:00:00Z`) - Date.parse(`${debut}T00:00:00Z`)) / JOUR_MS);
}

function decalerJours(date: string, n: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + n * JOUR_MS).toISOString().slice(0, 10);
}

/** Date de la dernière vente enregistrée : les analyses sont « arrêtées » à cette date. */
export function dateArret(ventes: VenteClient[]): string | null {
  let max: string | null = null;
  for (const v of ventes) if (max === null || v.date > max) max = v.date;
  return max;
}

/** Période de 12 mois glissants se terminant à `fin` (incluse) : ]fin − 365 j ; fin]. */
export function periode12Mois(fin: string): { debut: string; fin: string } {
  return { debut: decalerJours(fin, -365), fin };
}

function dansPeriode(date: string, p: { debut: string; fin: string }): boolean {
  return date > p.debut && date <= p.fin;
}

// ── Concentration ───────────────────────────────────────────────────────────

export type NiveauConcentration = "FAIBLE" | "MODEREE" | "FORTE";

export type PartTop = { n: number; part: number | null; raison: string | null };

export type Concentration = {
  periode: { debut: string; fin: string };
  caTotal: number;
  nbClientsActifs: number;
  parts: PartTop[];
  /** Indice de Herfindahl-Hirschman, de 0 à 10 000 (parts en %) */
  hhi: number | null;
  /** 10 000 / HHI : nombre de clients de même poids qui donneraient la même concentration */
  clientsEquivalents: number | null;
  niveau: NiveauConcentration | null;
  raison: string | null;
  classement: { clientId: string; ca: number; part: number; partCumulee: number }[];
};

/**
 * Seuils usuels de l'indice HHI (lignes directrices des autorités de la concurrence) :
 * < 1 500 faible, 1 500 à 2 500 modérée, > 2 500 forte.
 */
export function niveauHHI(hhi: number): NiveauConcentration {
  if (hhi < 1500) return "FAIBLE";
  if (hhi <= 2500) return "MODEREE";
  return "FORTE";
}

export function concentration(
  ventes: VenteClient[],
  periode: { debut: string; fin: string },
  tops: number[] = [1, 5, 10],
): Concentration {
  const parClient = new Map<string, number>();
  for (const v of ventes) {
    if (!dansPeriode(v.date, periode)) continue;
    parClient.set(v.clientId, (parClient.get(v.clientId) ?? 0) + v.montantHT);
  }
  // Clients au CA net positif uniquement (un client à CA nul ou négatif — avoirs — ne « pèse » pas).
  const lignes = Array.from(parClient.entries())
    .filter(([, ca]) => ca > 0)
    .sort((a, b) => b[1] - a[1]);
  const caTotal = lignes.reduce((s, [, ca]) => s + ca, 0);
  const nb = lignes.length;

  if (caTotal <= 0) {
    return {
      periode,
      caTotal: 0,
      nbClientsActifs: 0,
      parts: tops.map((n) => ({ n, part: null, raison: "Aucune vente sur la période" })),
      hhi: null,
      clientsEquivalents: null,
      niveau: null,
      raison: "Aucune vente sur la période",
      classement: [],
    };
  }

  let cumul = 0;
  const classement = lignes.map(([clientId, ca]) => {
    cumul += ca;
    return { clientId, ca, part: (ca / caTotal) * 100, partCumulee: (cumul / caTotal) * 100 };
  });

  const parts: PartTop[] = tops.map((n) =>
    nb <= n
      ? { n, part: null, raison: `${nb} client${nb > 1 ? "s" : ""} actif${nb > 1 ? "s" : ""} seulement : la part des ${n} premiers vaut 100 % par construction` }
      : { n, part: classement[n - 1].partCumulee, raison: null },
  );

  const hhi = Math.round(classement.reduce((s, c) => s + c.part * c.part, 0));
  return {
    periode,
    caTotal,
    nbClientsActifs: nb,
    parts,
    hhi,
    clientsEquivalents: Math.round((10000 / hhi) * 10) / 10,
    niveau: niveauHHI(hhi),
    raison: null,
    classement,
  };
}

// ── Attrition ───────────────────────────────────────────────────────────────

export type StatutAttrition = "ACTIF" | "A_RISQUE" | "PERDU" | "INDETERMINE";

/** Au moins 3 jours d'achat distincts (2 intervalles) pour mesurer un rythme. */
export const ACHATS_MINIMUM = 3;
/** Silence > 2 × l'intervalle habituel : à risque ; > 3 × : perdu. */
export const SEUIL_RISQUE = 2;
export const SEUIL_PERDU = 3;

export type AttritionClient = {
  clientId: string;
  nbAchats: number;
  premierAchat: string;
  dernierAchat: string;
  joursDepuisDernierAchat: number;
  /** Médiane des intervalles entre deux jours d'achat, en jours */
  intervalleHabituel: number | null;
  /** joursDepuisDernierAchat / intervalleHabituel */
  ratio: number | null;
  statut: StatutAttrition;
  raison: string | null;
  /** CA HT des 12 mois précédant la date d'arrêt */
  ca12Mois: number;
};

export function mediane(valeurs: number[]): number | null {
  if (valeurs.length === 0) return null;
  const t = [...valeurs].sort((a, b) => a - b);
  const m = Math.floor(t.length / 2);
  return t.length % 2 ? t[m] : (t[m - 1] + t[m]) / 2;
}

export function attritionClient(ventesClient: VenteClient[], dateReference: string): AttritionClient | null {
  if (ventesClient.length === 0) return null;
  const clientId = ventesClient[0].clientId;
  const dates = Array.from(new Set(ventesClient.map((v) => v.date))).sort();
  const premier = dates[0];
  const dernier = dates[dates.length - 1];
  const silence = jours(dernier, dateReference);
  const p12 = periode12Mois(dateReference);
  const ca12Mois = ventesClient.filter((v) => dansPeriode(v.date, p12)).reduce((s, v) => s + v.montantHT, 0);

  const base = {
    clientId,
    nbAchats: dates.length,
    premierAchat: premier,
    dernierAchat: dernier,
    joursDepuisDernierAchat: silence,
    ca12Mois,
  };

  if (dates.length < ACHATS_MINIMUM) {
    return {
      ...base,
      intervalleHabituel: null,
      ratio: null,
      statut: "INDETERMINE",
      raison: `${dates.length} jour${dates.length > 1 ? "s" : ""} d'achat seulement : il en faut ${ACHATS_MINIMUM} pour mesurer un rythme habituel`,
    };
  }

  const intervalles: number[] = [];
  for (let i = 1; i < dates.length; i++) intervalles.push(jours(dates[i - 1], dates[i]));
  const intervalle = mediane(intervalles)!;
  const ratio = Math.round((silence / intervalle) * 10) / 10;
  const statut: StatutAttrition =
    ratio > SEUIL_PERDU ? "PERDU" : ratio > SEUIL_RISQUE ? "A_RISQUE" : "ACTIF";
  return { ...base, intervalleHabituel: intervalle, ratio, statut, raison: null };
}

export type SyntheseAttrition = {
  dateReference: string;
  clients: AttritionClient[];
  parStatut: Record<StatutAttrition, { nb: number; ca12Mois: number }>;
};

export function attrition(ventes: VenteClient[], dateReference: string): SyntheseAttrition {
  const parClient = new Map<string, VenteClient[]>();
  for (const v of ventes) {
    if (v.date > dateReference) continue;
    const arr = parClient.get(v.clientId) ?? [];
    arr.push(v);
    parClient.set(v.clientId, arr);
  }
  const clients = Array.from(parClient.values())
    .map((vs) => attritionClient(vs, dateReference))
    .filter((c): c is AttritionClient => c !== null);

  const ordre: Record<StatutAttrition, number> = { PERDU: 0, A_RISQUE: 1, INDETERMINE: 2, ACTIF: 3 };
  clients.sort((a, b) => ordre[a.statut] - ordre[b.statut] || b.ca12Mois - a.ca12Mois);

  const parStatut: SyntheseAttrition["parStatut"] = {
    ACTIF: { nb: 0, ca12Mois: 0 },
    A_RISQUE: { nb: 0, ca12Mois: 0 },
    PERDU: { nb: 0, ca12Mois: 0 },
    INDETERMINE: { nb: 0, ca12Mois: 0 },
  };
  for (const c of clients) {
    parStatut[c.statut].nb++;
    parStatut[c.statut].ca12Mois += c.ca12Mois;
  }
  return { dateReference, clients, parStatut };
}
