"use client";

/**
 * ForecastChart — ComposedChart prévisions CA avec intervalle de confiance
 * Utilisé dans l'onglet "Prévisions" du Workspace BI
 */

import {
  ComposedChart,
  Line,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";

interface ForecastPoint {
  date: string;
  projectedCA: number;
  lowerBound: number;
  upperBound: number;
}

interface ForecastChartProps {
  data: ForecastPoint[];
  height?: number;
  mape?: number | null;
  /** Libellé de la courbe (légende et infobulle) */
  serieLabel?: string;
  /**
   * La borne basse est-elle ramenée à 0 par le calcul ? Vrai pour un CA (jamais
   * négatif), faux pour une trésorerie (une borne négative est réelle).
   */
  borneBasseAZero?: boolean;
}

import { formatFcfaCompact } from "@/lib/format-money";

const formatFCFA = (v: number) => formatFcfaCompact(v);

const CustomTooltip = ({ active, payload, label, serieLabel }: any) => {
  if (!active || !payload?.length) return null;
  const proj = payload.find((p: any) => p.dataKey === "projectedCA");
  const point = payload[0]?.payload as { lowerBound: number; upperBound: number } | undefined;

  return (
    <div className="bg-card border border-border rounded-xl shadow-lg p-3 text-xs space-y-1.5">
      <p className="font-semibold text-foreground">{label}</p>
      {proj && (
        <div className="flex justify-between gap-4">
          <span className="text-success font-medium">{serieLabel} :</span>
          <span className="font-mono font-bold">{proj.value.toLocaleString("fr-FR")} FCFA</span>
        </div>
      )}
      {point && (
        <div className="flex justify-between gap-4 text-muted-foreground">
          <span>Fourchette à 95 % :</span>
          <span className="font-mono">
            {point.lowerBound.toLocaleString("fr-FR")} à {point.upperBound.toLocaleString("fr-FR")}
          </span>
        </div>
      )}
    </div>
  );
};

export function ForecastChart({
  data,
  height = 300,
  mape,
  serieLabel = "CA prévu",
  borneBasseAZero = true,
}: ForecastChartProps) {
  if (!data.length) {
    return (
      <div
        className="flex items-center justify-center text-muted-foreground text-xs"
        style={{ height }}
      >
        Pas assez de données historiques pour générer une prévision
      </div>
    );
  }

  // Transformer pour que l'aire de confiance soit [lower, upper]
  const chartData = data.map((d) => ({
    date: d.date.slice(5), // MM-DD
    projectedCA: Math.round(d.projectedCA),
    ci: [Math.round(d.lowerBound), Math.round(d.upperBound)] as [number, number],
    lowerBound: Math.round(d.lowerBound),
    upperBound: Math.round(d.upperBound),
  }));

  // La borne basse est ramenée à 0 par le calcul quand la variabilité dépasse la moyenne
  // (un CA journalier ne peut pas être négatif) : on le dit au lieu de le laisser deviner.
  const borneBasseRameneeAZero = borneBasseAZero && data.some((d) => d.lowerBound <= 0 && d.projectedCA > 0);

  return (
    <div className="space-y-1">
      <ResponsiveContainer width="100%" height={height}>
        <ComposedChart data={chartData} margin={{ top: 8, right: 16, left: 4, bottom: 0 }}>
          <defs>
            <linearGradient id="gradCI" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#eab308" stopOpacity={0.22} />
              <stop offset="95%" stopColor="#eab308" stopOpacity={0.08} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
          <XAxis
            dataKey="date"
            tick={{ fontSize: 9, fill: "hsl(var(--muted-foreground))" }}
            axisLine={false}
            tickLine={false}
            interval={4}
          />
          <YAxis
            tickFormatter={formatFCFA}
            width={60}
            tick={{ fontSize: 9, fill: "hsl(var(--muted-foreground))" }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip content={<CustomTooltip serieLabel={serieLabel} />} />
          <Legend iconSize={8} wrapperStyle={{ fontSize: 10, paddingTop: 8 }} formatter={(v: string) => <span className="text-foreground">{v}</span>} />

          {/* Fourchette à 95 % : aire entre borne basse et borne haute */}
          <Area
            type="monotone"
            dataKey="ci"
            name="Fourchette à 95 %"
            stroke="#eab308"
            strokeOpacity={0.5}
            strokeWidth={1}
            legendType="square"
            fill="url(#gradCI)"
            activeDot={false}
          />

          {/* Ligne de prévision principale */}
          <Line
            type="monotone"
            dataKey="projectedCA"
            name={serieLabel}
            stroke="#22c55e"
            strokeWidth={2.5}
            dot={false}
            activeDot={{ r: 5, fill: "#22c55e" }}
          />
        </ComposedChart>
      </ResponsiveContainer>

      {borneBasseRameneeAZero && (
        <p className="text-[10px] text-muted-foreground text-right pr-4">
          Borne basse ramenée à 0 : la variabilité des ventes journalières dépasse le CA moyen.
        </p>
      )}
      {mape !== undefined && mape !== null && (
        <p className="text-[10px] text-muted-foreground text-right pr-4">
          Erreur moyenne mesurée (14 derniers jours) : {mape.toLocaleString("fr-FR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} %
        </p>
      )}
    </div>
  );
}
