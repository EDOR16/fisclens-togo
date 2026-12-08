/**
 * Utilitaires de prévisions (forecasting)
 * - Prévision CA avec intervalle de confiance
 * - Prévision trésorerie 90 jours
 * - Calcul MAPE par backtest réel (pas de valeur par défaut)
 * - Simulateur What-if
 */

import { prisma } from "@/lib/server/prisma";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface ForecastResult {
  date: string;
  value: number;
  projectedCA?: number;
  projectedBalance?: number;
  lowerBound: number;
  upperBound: number;
  mape?: number | null;
}

export interface CAForecast {
  projections: ForecastResult[]; // vide si l'historique est insuffisant
  /** Erreur moyenne en % mesurée par backtest sur les 14 derniers jours ; null si non mesurable. */
  mape: number | null;
  joursActifs: number; // jours avec ventes sur les 90 derniers jours
  insuffisant: boolean;
}

export interface TreasuryForecast {
  projections: ForecastResult[];
  breakEvenDate?: string; // Premier jour où le solde projeté devient positif (s'il part négatif)
  /** Solde réel des comptes 51-58 (écritures validées) ; null si aucune écriture de trésorerie. */
  soldeInitial: number | null;
  /** Flux net moyen par jour : (ventes TTC − achats TTC) des 90 derniers jours / 90. */
  fluxNetJournalier: number;
}

export interface WhatIfScenario {
  name: string;
  priceChange: number; // % de changement de prix
  volumeChange: number; // % de changement de volume
  customerChurn: number; // % clients perdus
  projectedCA: number;
  projectedMargin: number | null; // null si aucun coût d'achat renseigné
}

// ---------------------------------------------------------------------------
// Utilitaires
// ---------------------------------------------------------------------------

export const JOURS_HISTORIQUE = 90;
export const JOURS_ACTIFS_MIN = 7;

function isoDate(d: Date): string {
  return d.toISOString().split("T")[0] ?? "";
}

function addDays(d: Date, n: number): Date {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}

function mean(values: number[]): number {
  return values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0;
}

function calculateStdDev(values: number[]): number {
  if (values.length === 0) return 0;
  const m = mean(values);
  return Math.sqrt(values.reduce((sum, v) => sum + Math.pow(v - m, 2), 0) / values.length);
}

/** Série continue (jours calendaires, zéros compris) des `n` jours se terminant hier. */
export function serieJournaliere(parJour: Map<string, number>, today: Date, n = JOURS_HISTORIQUE): number[] {
  const out: number[] = [];
  for (let i = n; i >= 1; i--) out.push(parJour.get(isoDate(addDays(today, -i))) ?? 0);
  return out;
}

/**
 * Prévision du CA par moyenne glissante (28 jours calendaires, sinon 90).
 * Fonction pure. Aucune valeur par défaut : historique insuffisant → aucune projection.
 */
export function prevoirCA(parJour: Map<string, number>, today: Date, days = 30): CAForecast {
  const serie = serieJournaliere(parJour, today);
  const joursActifs = serie.filter((v) => v > 0).length;
  if (joursActifs < JOURS_ACTIFS_MIN) {
    return { projections: [], mape: null, joursActifs, insuffisant: true };
  }

  const recent = serie.slice(-28);
  const baseline = mean(recent) > 0 ? mean(recent) : mean(serie);
  const marge = Math.round(1.96 * calculateStdDev(recent));

  // Backtest : chaque jour des 14 derniers est « prévu » par la moyenne des 28 jours qui le précèdent.
  const erreurs: number[] = [];
  for (let i = serie.length - 14; i < serie.length; i++) {
    const reel = serie[i];
    const fenetre = serie.slice(Math.max(0, i - 28), i);
    if (reel > 0 && fenetre.length > 0) erreurs.push(Math.abs(reel - mean(fenetre)) / reel);
  }
  const mape = erreurs.length > 0 ? Math.round(mean(erreurs) * 1000) / 10 : null;

  const valeur = Math.round(baseline);
  const projections: ForecastResult[] = [];
  for (let i = 0; i < days; i++) {
    projections.push({
      date: isoDate(addDays(today, i)),
      value: valeur,
      projectedCA: valeur,
      lowerBound: Math.max(0, valeur - marge),
      upperBound: valeur + marge,
    });
  }
  return { projections, mape, joursActifs, insuffisant: false };
}

/**
 * Projection de trésorerie : solde réel de départ (ou 0 si inconnu) + flux net moyen.
 * La fourchette s'élargit avec la racine du nombre de jours (variabilité des flux observés).
 */
export function projeterTresorerie(
  soldeInitial: number | null,
  fluxNets: number[], // flux nets journaliers observés (calendaires)
  today: Date,
  days = 90
): TreasuryForecast {
  const fluxNetJournalier = Math.round(mean(fluxNets));
  if (fluxNets.every((v) => v === 0)) {
    return { projections: [], soldeInitial, fluxNetJournalier: 0 };
  }
  const ecart = calculateStdDev(fluxNets);
  let solde = soldeInitial ?? 0;
  let breakEvenDate: string | undefined;
  const departNegatif = solde < 0;
  const projections: ForecastResult[] = [];
  for (let i = 1; i <= days; i++) {
    solde += fluxNetJournalier;
    const date = isoDate(addDays(today, i - 1));
    if (departNegatif && !breakEvenDate && solde >= 0) breakEvenDate = date;
    const marge = Math.round(1.96 * ecart * Math.sqrt(i));
    projections.push({
      date,
      value: solde,
      projectedBalance: solde,
      lowerBound: solde - marge,
      upperBound: solde + marge,
    });
  }
  return { projections, breakEvenDate, soldeInitial, fluxNetJournalier };
}

/** Scénario multiplicatif : le coût suit les volumes, pas les prix. */
export function calculerScenario(
  base: { ca: number; cout: number | null },
  scenario: Partial<WhatIfScenario>
): WhatIfScenario {
  const priceChange = scenario.priceChange || 0;
  const volumeChange = scenario.volumeChange || 0;
  const customerChurn = scenario.customerChurn || 0;
  const facteurVolume = (1 + volumeChange / 100) * (1 - customerChurn / 100);
  const projectedCA = Math.round(base.ca * (1 + priceChange / 100) * facteurVolume);
  const projectedMargin = base.cout === null ? null : Math.round(projectedCA - base.cout * facteurVolume);
  return {
    name: scenario.name || "Scénario personnalisé",
    priceChange,
    volumeChange,
    customerChurn,
    projectedCA,
    projectedMargin,
  };
}

// ---------------------------------------------------------------------------
// Accès aux données
// ---------------------------------------------------------------------------

async function sommesParJour(table: "sales" | "purchases", colonne: "montantHT" | "montantTTC", tenantId: string, depuis: string) {
  const rows =
    table === "sales"
      ? colonne === "montantHT"
        ? await prisma.$queryRaw<Array<{ date: string; total: bigint }>>`
            SELECT date, COALESCE(SUM("montantHT"), 0)::bigint AS total FROM sales
            WHERE "tenantId" = ${tenantId} AND date >= ${depuis} GROUP BY date`
        : await prisma.$queryRaw<Array<{ date: string; total: bigint }>>`
            SELECT date, COALESCE(SUM("montantTTC"), 0)::bigint AS total FROM sales
            WHERE "tenantId" = ${tenantId} AND date >= ${depuis} GROUP BY date`
      : await prisma.$queryRaw<Array<{ date: string; total: bigint }>>`
          SELECT date, COALESCE(SUM("montantTTC"), 0)::bigint AS total FROM purchases
          WHERE "tenantId" = ${tenantId} AND date >= ${depuis} GROUP BY date`;
  const map = new Map<string, number>();
  for (const r of rows) map.set(String(r.date).slice(0, 10), (map.get(String(r.date).slice(0, 10)) ?? 0) + Number(r.total));
  return map;
}

function debutHistorique(today: Date): string {
  return isoDate(addDays(today, -JOURS_HISTORIQUE));
}

export async function forecastCA(tenantId: string, days: number = 30): Promise<CAForecast> {
  const today = new Date();
  const parJour = await sommesParJour("sales", "montantHT", tenantId, debutHistorique(today));
  return prevoirCA(parJour, today, days);
}

export async function forecastTreasury(tenantId: string, days: number = 90): Promise<TreasuryForecast> {
  const today = new Date();
  const depuis = debutHistorique(today);
  const [ventes, achats, tresorerie] = await Promise.all([
    sommesParJour("sales", "montantTTC", tenantId, depuis),
    sommesParJour("purchases", "montantTTC", tenantId, depuis),
    prisma.$queryRaw<Array<{ solde: bigint; lignes: bigint }>>`
      SELECT COALESCE(SUM(el.debit - el.credit), 0)::bigint AS solde, COUNT(*)::bigint AS lignes
      FROM ecriture_lines el
      JOIN ecritures e ON el."ecritureId" = e.id
      WHERE e."tenantId" = ${tenantId}
        AND e.status IN ('VALIDE', 'CLOTURE')
        AND substring(el."accountCode", 1, 2) IN ('51','52','53','54','55','56','57','58')
    `,
  ]);
  const v = serieJournaliere(ventes, today);
  const a = serieJournaliere(achats, today);
  const fluxNets = v.map((x, i) => x - (a[i] ?? 0));
  const soldeInitial = Number(tresorerie[0]?.lignes || 0) > 0 ? Number(tresorerie[0]?.solde || 0) : null;
  return projeterTresorerie(soldeInitial, fluxNets, today, days);
}

/** CA et coût de référence (toutes ventes) pour les simulations. */
export async function baseSimulation(tenantId: string): Promise<{ ca: number; cout: number | null }> {
  const [ca, coutVendus, achats] = await Promise.all([
    prisma.sale.aggregate({ where: { tenantId }, _sum: { montantHT: true } }),
    prisma.$queryRaw<Array<{ cout: bigint }>>`
      SELECT COALESCE(SUM(s.quantity * pr."costAchatHT"), 0)::bigint AS cout
      FROM sales s JOIN product_refs pr ON s."productId" = pr.id
      WHERE s."tenantId" = ${tenantId}
    `,
    prisma.purchase.aggregate({ where: { tenantId }, _sum: { montantHT: true } }),
  ]);
  const cv = Number(coutVendus[0]?.cout || 0);
  const ach = Number(achats._sum.montantHT || 0);
  return { ca: Number(ca._sum.montantHT || 0), cout: cv > 0 ? cv : ach > 0 ? ach : null };
}

export async function simulateWhatIf(tenantId: string, scenario: Partial<WhatIfScenario>): Promise<WhatIfScenario> {
  return calculerScenario(await baseSimulation(tenantId), scenario);
}

// ---------------------------------------------------------------------------
// Stockage des prévisions
// ---------------------------------------------------------------------------

export async function saveForecast(
  tenantId: string,
  type: "CA" | "TRESORERIE" | "VENTE_PRODUIT",
  date: string,
  value: number,
  lowerBound: number,
  upperBound: number,
  mape: number,
  metadata?: Record<string, unknown>
): Promise<void> {
  await prisma.forecast.create({
    data: {
      tenantId,
      type,
      date,
      value,
      lowerBound,
      upperBound,
      mape,
      metadata: metadata ? JSON.stringify(metadata) : undefined,
    },
  });
}
