"use client";

/**
 * CaTrendChart — AreaChart de l'évolution du CA mensuel
 * Utilisé dans l'onglet "Vue d'ensemble" du Workspace BI
 */

import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";

interface CaTrendPoint {
  mois: string;
  ca: number;
  achats?: number;
}

interface CaTrendChartProps {
  data: CaTrendPoint[];
  height?: number;
}

import { formatFcfaCompact, formatFcfaSmart } from "@/lib/format-money";

const formatFCFA = (v: number) => formatFcfaCompact(v);

const CustomTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-card border border-border rounded-xl shadow-lg p-3 text-xs space-y-1">
      <p className="font-semibold text-foreground">{label}</p>
      {payload.map((entry: any) => (
        <div key={entry.dataKey} className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full inline-block" style={{ background: entry.color }} />
          <span className="text-muted-foreground">{entry.name} :</span>
          <span className="font-mono font-bold">{entry.value.toLocaleString("fr-FR")} FCFA</span>
        </div>
      ))}
    </div>
  );
};

export function CaTrendChart({ data, height = 240 }: CaTrendChartProps) {
  if (!data.length) {
    return (
      <div
        className="flex items-center justify-center text-muted-foreground text-xs"
        style={{ height }}
      >
        Aucune donnée disponible — importez vos fichiers de ventes
      </div>
    );
  }

  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id="gradCA" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#16a34a" stopOpacity={0.25} />
            <stop offset="95%" stopColor="#16a34a" stopOpacity={0} />
          </linearGradient>
          <linearGradient id="gradAchats" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#eab308" stopOpacity={0.2} />
            <stop offset="95%" stopColor="#eab308" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
        <XAxis dataKey="mois" tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} />
        <YAxis tickFormatter={formatFCFA} tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} />
        <Tooltip content={<CustomTooltip />} />
        <Legend
          iconType="circle"
          iconSize={8}
          wrapperStyle={{ fontSize: 10, paddingTop: 8 }}
          formatter={(v: string) => <span className="text-foreground">{v}</span>}
        />
        <Area
          type="monotone"
          dataKey="ca"
          name="CA HT"
          stroke="#16a34a"
          strokeWidth={2.5}
          fill="url(#gradCA)"
          dot={{ r: 3, fill: "#16a34a" }}
          activeDot={{ r: 5 }}
        />
        {data[0]?.achats !== undefined && (
          <Area
            type="monotone"
            dataKey="achats"
            name="Achats HT"
            stroke="#eab308"
            strokeWidth={2}
            fill="url(#gradAchats)"
            dot={{ r: 3, fill: "#eab308" }}
            activeDot={{ r: 5 }}
          />
        )}
      </AreaChart>
    </ResponsiveContainer>
  );
}
