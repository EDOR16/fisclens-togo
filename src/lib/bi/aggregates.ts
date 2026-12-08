/**
 * Utilitaires d'agrégation et calcul de KPIs pour le BI
 * Agrégats SQL matérialisés pour les dashboards
 */

import { prisma } from "@/lib/server/prisma";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface DashboardKPIs {
  ca: number; // Chiffre d'affaires total (HT)
  margeBrute: number | null; // CA − coût d'achat ; null si aucun coût renseigné
  margePercent: number | null; // Marge en % du CA ; null si non calculable
  sourceMarge: "COUT_ARTICLES_VENDUS" | "ACHATS_ENREGISTRES" | null; // Origine du coût retenu
  clientsActifs: number; // Nombre de clients distincts avec ventes
  trésorerie: number | null; // Solde des comptes 51-58 (écritures validées) ; null si aucune écriture
  tendanceVsN1: number | null; // Non calculé pour l'instant
}

export interface TopProduct {
  code: string;
  designation: string;
  volume: number; // Quantité totale
  ca: number; // CA HT
  marge: number; // Marge absolue
  margePercent: number; // Marge %
  coutRenseigne: boolean; // false : coût d'achat absent, marge non significative
}

export interface RFMSegment {
  clientCode: string;
  clientName: string;
  recency: number; // Jours depuis dernière vente
  frequency: number; // Nombre de ventes
  monetary: number; // CA total
  rfmScore: string; // VIP, Normal, At Risk, etc
}

export interface ForecastMetrics {
  caProjected: number; // CA projeté
  trésorerieProjected: number; // Trésorerie projetée 90j
  mape: number; // Mean Absolute Percentage Error %
}

// ---------------------------------------------------------------------------
// KPIs Globaux
// ---------------------------------------------------------------------------

export interface CaTrendPoint {
  moisKey: string; // "2026-08" ou "2026-08-15" selon la granularité
  mois: string;    // "Aoû 2026" ou "15 Aoû"
  ca: number;
  achats: number;
}

export type TrendPeriod =
  | { type: "last-n-days"; days: number }
  | { type: "month"; year: number; month: number }
  | { type: "year"; year: number }
  | { type: "all" }
  | { type: "custom"; from: string; to: string };

const MOIS_COURTS = ["Jan", "Fév", "Mar", "Avr", "Mai", "Jun", "Jul", "Aoû", "Sep", "Oct", "Nov", "Déc"];

function dayKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function monthKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}
function dayLabel(d: Date): string {
  return `${d.getDate()} ${MOIS_COURTS[d.getMonth()]}`;
}
function monthLabel(d: Date): string {
  return `${MOIS_COURTS[d.getMonth()]} ${d.getFullYear()}`;
}

export async function getCaTrend(tenantId: string, period: TrendPeriod): Promise<CaTrendPoint[]> {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  let from: Date;
  let to: Date = today;
  let granularity: "day" | "month";

  type RawRow = { key: string; total: bigint | number | string | null };
  let salesRows: RawRow[];
  let purchasesRows: RawRow[];

  if (period.type === "all") {
    granularity = "month";
    [salesRows, purchasesRows] = await Promise.all([
      prisma.$queryRaw<RawRow[]>`
        SELECT SUBSTRING("date", 1, 7) AS key, COALESCE(SUM("montantHT"), 0) AS total
        FROM "sales"
        WHERE "tenantId" = ${tenantId}
        GROUP BY SUBSTRING("date", 1, 7)
        ORDER BY SUBSTRING("date", 1, 7)
      `,
      prisma.$queryRaw<RawRow[]>`
        SELECT SUBSTRING("date", 1, 7) AS key, COALESCE(SUM("montantHT"), 0) AS total
        FROM "purchases"
        WHERE "tenantId" = ${tenantId}
        GROUP BY SUBSTRING("date", 1, 7)
        ORDER BY SUBSTRING("date", 1, 7)
      `,
    ]);

    const allKeys = [...salesRows.map((r) => r.key), ...purchasesRows.map((r) => r.key)].sort();
    if (allKeys.length === 0) return [];

    const [ly, lm] = allKeys[allKeys.length - 1].split("-").map(Number);
    const lastMonthEnd = new Date(ly, lm, 0);
    to = lastMonthEnd > today ? lastMonthEnd : today;

    if (allKeys.length < 6) {
      // Si moins de 6 mois d'historique, afficher une vue continue sur les 12 derniers mois
      from = new Date(to.getFullYear(), to.getMonth() - 11, 1);
    } else {
      const [fy, fm] = allKeys[0].split("-").map(Number);
      from = new Date(fy, fm - 1, 1);
    }
  } else {
    // ── Détermination des bornes et granularité en mémoire ─────────────────
    if (period.type === "last-n-days") {
      from = new Date(today);
      from.setDate(from.getDate() - (period.days - 1));
      granularity = period.days <= 92 ? "day" : "month";
    } else if (period.type === "month") {
      from = new Date(period.year, period.month - 1, 1);
      const lastDayOfMonth = new Date(period.year, period.month, 0);
      to = lastDayOfMonth < today ? lastDayOfMonth : today;
      granularity = "day";
    } else if (period.type === "year") {
      from = new Date(period.year, 0, 1);
      const lastDayOfYear = new Date(period.year, 11, 31);
      to = lastDayOfYear < today ? lastDayOfYear : today;
      granularity = "month";
    } else if (period.type === "custom") {
      const [fy, fm, fd] = period.from.split("-").map(Number);
      const [ty, tm, td] = period.to.split("-").map(Number);
      from = new Date(fy, fm - 1, fd);
      to = new Date(ty, tm - 1, td);
      if (to > today) to = today;
      const spanDays = Math.round((to.getTime() - from.getTime()) / 86400000) + 1;
      granularity = spanDays <= 92 ? "day" : "month";
    } else {
      return [];
    }

    if (to < from) return [];

    const toDate = (d: Date) =>
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    const fromStr = toDate(from);
    const toStr = toDate(to);

    if (granularity === "day") {
      [salesRows, purchasesRows] = await Promise.all([
        prisma.$queryRaw<RawRow[]>`
          SELECT "date" AS key, COALESCE(SUM("montantHT"), 0) AS total
          FROM "sales"
          WHERE "tenantId" = ${tenantId}
            AND "date" >= ${fromStr}
            AND "date" <= ${toStr}
          GROUP BY "date" ORDER BY "date"
        `,
        prisma.$queryRaw<RawRow[]>`
          SELECT "date" AS key, COALESCE(SUM("montantHT"), 0) AS total
          FROM "purchases"
          WHERE "tenantId" = ${tenantId}
            AND "date" >= ${fromStr}
            AND "date" <= ${toStr}
          GROUP BY "date" ORDER BY "date"
        `,
      ]);
    } else {
      [salesRows, purchasesRows] = await Promise.all([
        prisma.$queryRaw<RawRow[]>`
          SELECT SUBSTRING("date", 1, 7) AS key, COALESCE(SUM("montantHT"), 0) AS total
          FROM "sales"
          WHERE "tenantId" = ${tenantId}
            AND "date" >= ${fromStr}
            AND "date" <= ${toStr}
          GROUP BY SUBSTRING("date", 1, 7)
          ORDER BY SUBSTRING("date", 1, 7)
        `,
        prisma.$queryRaw<RawRow[]>`
          SELECT SUBSTRING("date", 1, 7) AS key, COALESCE(SUM("montantHT"), 0) AS total
          FROM "purchases"
          WHERE "tenantId" = ${tenantId}
            AND "date" >= ${fromStr}
            AND "date" <= ${toStr}
          GROUP BY SUBSTRING("date", 1, 7)
          ORDER BY SUBSTRING("date", 1, 7)
        `,
      ]);
    }
  }

  const caByKey = new Map<string, number>();
  const achatsByKey = new Map<string, number>();
  for (const row of salesRows) caByKey.set(row.key, Number(row.total || 0));
  for (const row of purchasesRows) achatsByKey.set(row.key, Number(row.total || 0));

  // ── Génération des points continus (même si CA/achats = 0) ───────────────
  const points: CaTrendPoint[] = [];
  const cursor = new Date(from);

  while (cursor <= to) {
    const key = granularity === "day" ? dayKey(cursor) : monthKey(cursor);
    points.push({
      moisKey: key,
      mois: granularity === "day" ? dayLabel(cursor) : monthLabel(cursor),
      ca: caByKey.get(key) ?? 0,
      achats: achatsByKey.get(key) ?? 0,
    });
    if (granularity === "day") cursor.setDate(cursor.getDate() + 1);
    else cursor.setMonth(cursor.getMonth() + 1);
  }
  return points;
}


export async function getRealCaTrend(tenantId: string): Promise<CaTrendPoint[]> {
  return getCaTrend(tenantId, { type: "all" });
}

export type SourceMarge = "COUT_ARTICLES_VENDUS" | "ACHATS_ENREGISTRES";

export interface AgregatsKpis {
  ca: number;
  coutArticlesVendus: number; // Σ quantité vendue × coût d'achat de l'article
  coutAchats: number; // Σ quantité achetée × coût d'achat de l'article
  clientsActifs: number;
  tresorerieSolde: number; // Σ (débit − crédit) des comptes 51 à 58, écritures validées
  tresorerieLignes: number; // nombre de lignes de trésorerie validées
}

/**
 * KPIs de la vue d'ensemble, sans aucune estimation : une donnée absente
 * donne `null` (l'écran affiche « — »), jamais un pourcentage forfaitaire.
 */
export function kpisDepuisAgregats(a: AgregatsKpis): DashboardKPIs {
  const ca = Number(a.ca) || 0;
  let sourceMarge: SourceMarge | null = null;
  let cout = 0;
  if (Number(a.coutArticlesVendus) > 0) {
    sourceMarge = "COUT_ARTICLES_VENDUS";
    cout = Number(a.coutArticlesVendus);
  } else if (Number(a.coutAchats) > 0) {
    sourceMarge = "ACHATS_ENREGISTRES";
    cout = Number(a.coutAchats);
  }
  const margeBrute = sourceMarge ? ca - cout : null;
  const margePercent = margeBrute !== null && ca > 0 ? Math.round((margeBrute / ca) * 1000) / 10 : null;

  return {
    ca,
    margeBrute,
    margePercent,
    sourceMarge,
    clientsActifs: Number(a.clientsActifs) || 0,
    trésorerie: Number(a.tresorerieLignes) > 0 ? Number(a.tresorerieSolde) || 0 : null,
    tendanceVsN1: null,
  };
}

export async function calculateGlobalKPIs(tenantId: string): Promise<DashboardKPIs> {
  const [salesAgg, salesCostRow, purchaseCostRow, clientsActifsAgg, tresorerieRow] = await Promise.all([
    prisma.sale.aggregate({ where: { tenantId }, _sum: { montantHT: true } }),
    prisma.$queryRaw<Array<{ costAchat: bigint }>>`
      SELECT COALESCE(SUM(s.quantity * pr."costAchatHT"), 0)::bigint AS "costAchat"
      FROM sales s
      JOIN product_refs pr ON s."productId" = pr.id
      WHERE s."tenantId" = ${tenantId}
    `,
    prisma.$queryRaw<Array<{ costAchat: bigint }>>`
      SELECT COALESCE(SUM(p."quantity" * pr."costAchatHT"), 0)::bigint AS "costAchat"
      FROM purchases p
      JOIN product_refs pr ON p."productId" = pr.id
      WHERE p."tenantId" = ${tenantId}
    `,
    prisma.$queryRaw<Array<{ count: bigint }>>`
      SELECT COUNT(DISTINCT "clientId")::bigint AS count
      FROM sales
      WHERE "tenantId" = ${tenantId}
    `,
    // Trésorerie réelle : comptes de trésorerie SYSCOHADA 51 à 58, écritures validées
    prisma.$queryRaw<Array<{ solde: bigint; lignes: bigint }>>`
      SELECT COALESCE(SUM(el.debit - el.credit), 0)::bigint AS solde, COUNT(*)::bigint AS lignes
      FROM ecriture_lines el
      JOIN ecritures e ON el."ecritureId" = e.id
      WHERE e."tenantId" = ${tenantId}
        AND e.status IN ('VALIDE', 'CLOTURE')
        AND substring(el."accountCode", 1, 2) IN ('51','52','53','54','55','56','57','58')
    `,
  ]);

  return kpisDepuisAgregats({
    ca: Number(salesAgg._sum.montantHT || 0),
    coutArticlesVendus: Number(salesCostRow[0]?.costAchat || 0),
    coutAchats: Number(purchaseCostRow[0]?.costAchat || 0),
    clientsActifs: Number(clientsActifsAgg[0]?.count || 0),
    tresorerieSolde: Number(tresorerieRow[0]?.solde || 0),
    tresorerieLignes: Number(tresorerieRow[0]?.lignes || 0),
  });
}

export interface DatasetSqlIntegrity {
  salesCount: number;
  salesTotalHT: number;
  salesTotalTTC: number;
  purchasesCount: number;
  purchasesTotalHT: number;
  productsCount: number;
  clientsCount: number;
  ecrituresCount: number;
  lastSaleDate: string | null;
  lastImportedAt: string;
}

export async function getDatasetSqlIntegrity(tenantId: string): Promise<DatasetSqlIntegrity> {
  const [salesStats, purchasesStats, productsCount, clientsCount, ecrituresCount] = await Promise.all([
    prisma.$queryRaw<Array<{ count: bigint; totalHT: bigint; totalTTC: bigint; maxDate: string | null }>>`
      SELECT 
        COUNT(*)::bigint AS count,
        COALESCE(SUM("montantHT"), 0)::bigint AS "totalHT",
        COALESCE(SUM("montantTTC"), 0)::bigint AS "totalTTC",
        MAX(date) AS "maxDate"
      FROM sales
      WHERE "tenantId" = ${tenantId}
    `,
    prisma.$queryRaw<Array<{ count: bigint; totalHT: bigint }>>`
      SELECT 
        COUNT(*)::bigint AS count,
        COALESCE(SUM("montantHT"), 0)::bigint AS "totalHT"
      FROM purchases
      WHERE "tenantId" = ${tenantId}
    `,
    prisma.productRef.count({ where: { tenantId } }),
    prisma.clientRef.count({ where: { tenantId } }),
    prisma.ecriture.count({ where: { tenantId } }),
  ]);

  return {
    salesCount: Number(salesStats[0]?.count || 0),
    salesTotalHT: Number(salesStats[0]?.totalHT || 0),
    salesTotalTTC: Number(salesStats[0]?.totalTTC || 0),
    purchasesCount: Number(purchasesStats[0]?.count || 0),
    purchasesTotalHT: Number(purchasesStats[0]?.totalHT || 0),
    productsCount,
    clientsCount,
    ecrituresCount,
    lastSaleDate: salesStats[0]?.maxDate || null,
    lastImportedAt: new Date().toISOString(),
  };
}

// ---------------------------------------------------------------------------
// Top Produits
// ---------------------------------------------------------------------------

export async function getTopProducts(
  tenantId: string,
  limit: number = 10
): Promise<TopProduct[]> {
  const rows = await prisma.$queryRaw<Array<{
    code: string;
    designation: string;
    volume: bigint;
    ca: bigint;
    marge: bigint;
    margePercent: number;
    cout: bigint;
  }>>`
    SELECT
      pr.code,
      pr.designation,
      COALESCE(SUM(s.quantity * pr."costAchatHT"), 0)::bigint                     AS cout,
      COALESCE(SUM(s.quantity), 0)::bigint                                        AS volume,
      COALESCE(SUM(s."montantHT"), 0)::bigint                                     AS ca,
      COALESCE(SUM(s."montantHT") - SUM(s.quantity * pr."costAchatHT"), 0)::bigint AS marge,
      CASE WHEN SUM(s."montantHT") > 0
        THEN ROUND(
          (SUM(s."montantHT") - SUM(s.quantity * pr."costAchatHT"))::numeric
          / SUM(s."montantHT")::numeric * 100
        )::int
        ELSE 0
      END AS "margePercent"
    FROM sales s
    JOIN product_refs pr ON s."productId" = pr.id
    WHERE s."tenantId" = ${tenantId}
    GROUP BY pr.id, pr.code, pr.designation
    ORDER BY marge DESC
    LIMIT ${limit}
  `;

  return rows.map((r) => ({
    code: r.code,
    designation: r.designation,
    volume: Number(r.volume),
    ca: Number(r.ca),
    marge: Number(r.marge),
    margePercent: Number(r.margePercent),
    coutRenseigne: Number(r.cout) > 0,
  }));
}

// ---------------------------------------------------------------------------
// Segmentation RFM (Recency, Frequency, Monetary)
// ---------------------------------------------------------------------------

export async function getRFMSegmentation(
  tenantId: string
): Promise<RFMSegment[]> {
  const rows = await prisma.$queryRaw<Array<{
    clientCode: string;
    clientName: string;
    lastDate: string;
    frequency: bigint;
    monetary: bigint;
  }>>`
    SELECT
      c.code                               AS "clientCode",
      c.name                               AS "clientName",
      MAX(s.date)                          AS "lastDate",
      COUNT(*)::bigint                     AS frequency,
      COALESCE(SUM(s."montantTTC"), 0)::bigint AS monetary
    FROM sales s
    JOIN client_refs c ON s."clientId" = c.id
    WHERE s."tenantId" = ${tenantId}
    GROUP BY c.id, c.code, c.name
    ORDER BY monetary DESC
  `;

  const today = new Date();
  return rows.map((agg) => {
    const lastDate = new Date(agg.lastDate);
    const recency = Math.floor((today.getTime() - lastDate.getTime()) / 86400000);
    const freq = Number(agg.frequency);
    const monetary = Number(agg.monetary);

    let rfmScore = "Normal";
    if (freq >= 10 && recency <= 30) rfmScore = "VIP";
    else if (freq < 3 && recency > 90) rfmScore = "At Risk";
    else if (monetary > 10_000_000) rfmScore = "High Value";

    return { clientCode: agg.clientCode, clientName: agg.clientName, recency, frequency: freq, monetary, rfmScore };
  });
}

// ---------------------------------------------------------------------------
// Top Clients (Pareto)
// ---------------------------------------------------------------------------

export async function getTopClients(
  tenantId: string,
  limit: number = 20
): Promise<Array<{
  clientCode: string;
  clientName: string;
  ca: number;
  weight: number;
}>> {
  const rows = await prisma.$queryRaw<Array<{
    clientCode: string;
    clientName: string;
    ca: bigint;
    totalCA: bigint;
  }>>`
    SELECT
      c.code                                  AS "clientCode",
      c.name                                  AS "clientName",
      COALESCE(SUM(s."montantTTC"), 0)::bigint AS ca,
      SUM(SUM(s."montantTTC")) OVER ()::bigint  AS "totalCA"
    FROM sales s
    JOIN client_refs c ON s."clientId" = c.id
    WHERE s."tenantId" = ${tenantId}
    GROUP BY c.id, c.code, c.name
    ORDER BY ca DESC
    LIMIT ${limit}
  `;

  return rows.map((r) => {
    const ca = Number(r.ca);
    const totalCA = Number(r.totalCA);
    return {
      clientCode: r.clientCode,
      clientName: r.clientName,
      ca,
      weight: totalCA > 0 ? Math.round((ca / totalCA) * 100) : 0,
    };
  });
}

// ---------------------------------------------------------------------------
// Analyse Achats
// ---------------------------------------------------------------------------

export async function getTopSuppliers(
  tenantId: string,
  limit: number = 10
): Promise<Array<{
  supplierId: string;
  totalAmount: number;
  orderCount: number;
}>> {
  const rows = await prisma.$queryRaw<Array<{
    supplierId: string;
    totalAmount: bigint;
    orderCount: bigint;
  }>>`
    SELECT
      "supplierId",
      COALESCE(SUM("montantTTC"), 0)::bigint AS "totalAmount",
      COUNT(*)::bigint                        AS "orderCount"
    FROM purchases
    WHERE "tenantId" = ${tenantId}
    GROUP BY "supplierId"
    ORDER BY "totalAmount" DESC
    LIMIT ${limit}
  `;

  return rows.map((r) => ({
    supplierId: r.supplierId,
    totalAmount: Number(r.totalAmount),
    orderCount: Number(r.orderCount),
  }));
}

// ---------------------------------------------------------------------------
// Rentabilité par Catégorie
// ---------------------------------------------------------------------------

export async function getProfitabilityByCategory(
  tenantId: string
): Promise<Array<{
  category: string;
  ca: number;
  costAchat: number;
  marge: number | null;
  margePercent: number | null;
}>> {
  const rows = await prisma.$queryRaw<Array<{
    category: string;
    ca: bigint;
    costAchat: bigint;
    marge: bigint;
    margePercent: number;
  }>>`
    SELECT
      COALESCE(NULLIF(TRIM(pr.category), ''), 'Général')  AS category,
      COALESCE(SUM(s."montantHT"), 0)::bigint              AS ca,
      COALESCE(SUM(s.quantity * pr."costAchatHT"), 0)::bigint AS "costAchat",
      COALESCE(SUM(s."montantHT") - SUM(s.quantity * pr."costAchatHT"), 0)::bigint AS marge,
      CASE WHEN SUM(s."montantHT") > 0
        THEN ROUND(
          (SUM(s."montantHT") - SUM(s.quantity * pr."costAchatHT"))::numeric
          / SUM(s."montantHT")::numeric * 100
        )::int
        ELSE 0
      END AS "margePercent"
    FROM sales s
    JOIN product_refs pr ON s."productId" = pr.id
    WHERE s."tenantId" = ${tenantId}
    GROUP BY COALESCE(NULLIF(TRIM(pr.category), ''), 'Général')
    ORDER BY ca DESC
  `;

  // Coût non renseigné → marge null (et non 100 %).
  return rows.map((r) => {
    const costAchat = Number(r.costAchat);
    const connu = costAchat > 0;
    return {
      category: r.category,
      ca: Number(r.ca),
      costAchat,
      marge: connu ? Number(r.marge) : null,
      margePercent: connu ? Number(r.margePercent) : null,
    };
  });
}