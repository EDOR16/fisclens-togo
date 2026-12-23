"use client";

/**
 * ConcentrationClientsChart — part de chaque client dans le CA (barres jaunes)
 * et part cumulée (courbe rouge), dans l'ordre du classement.
 * Utilisé dans l'onglet "Clients" du Workspace BI.
 */

import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatFcfaSmart } from "@/lib/format-money";

export type PointConcentration = { rang: number; nom: string; ca: number; part: number; partCumulee: number };

const pct = (v: number) => `${v.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} %`;

const Infobulle = ({ active, payload }: any) => {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload as PointConcentration;
  return (
    <div className="bg-card border border-border rounded-xl shadow-lg p-3 text-xs space-y-1 max-w-[240px]">
      <p className="font-semibold text-foreground">
        {d.rang}. {d.nom}
      </p>
      <div className="flex justify-between gap-4">
        <span className="text-muted-foreground">CA HT :</span>
        <span className="font-mono">{formatFcfaSmart(d.ca)}</span>
      </div>
      <div className="flex justify-between gap-4">
        <span className="text-muted-foreground">Part :</span>
        <span className="font-mono font-bold">{pct(d.part)}</span>
      </div>
      <div className="flex justify-between gap-4">
        <span className="text-muted-foreground">Part cumulée :</span>
        <span className="font-mono">{pct(d.partCumulee)}</span>
      </div>
    </div>
  );
};

export function ConcentrationClientsChart({ data, height = 260 }: { data: PointConcentration[]; height?: number }) {
  if (!data.length) return null;
  return (
    <ResponsiveContainer width="100%" height={height}>
      <ComposedChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
        <XAxis
          dataKey="rang"
          tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }}
          axisLine={{ stroke: "hsl(var(--border))" }}
          tickLine={false}
        />
        <YAxis
          yAxisId="part"
          tickFormatter={(v) => `${v} %`}
          tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }}
          axisLine={false}
          tickLine={false}
          width={44}
        />
        <YAxis
          yAxisId="cumul"
          orientation="right"
          domain={[0, 100]}
          tickFormatter={(v) => `${v} %`}
          tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }}
          axisLine={false}
          tickLine={false}
          width={52}
        />
        <Tooltip content={<Infobulle />} cursor={{ fill: "hsl(var(--muted))", opacity: 0.4 }} />
        <Legend
          iconSize={8}
          wrapperStyle={{ fontSize: 11 }}
          formatter={(v: string) => <span className="text-foreground">{v}</span>}
        />
        <Bar yAxisId="part" dataKey="part" name="Part du client dans le CA" fill="#eab308" radius={[3, 3, 0, 0]} maxBarSize={40} />
        <Line
          yAxisId="cumul"
          type="monotone"
          dataKey="partCumulee"
          name="Part cumulée"
          stroke="#dc2626"
          strokeWidth={2.5}
          dot={{ r: 3, fill: "#dc2626" }}
          activeDot={{ r: 5 }}
        />
      </ComposedChart>
    </ResponsiveContainer>
  );
}
