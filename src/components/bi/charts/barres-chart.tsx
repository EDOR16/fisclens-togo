"use client";

/** Barres en volume, une ou plusieurs séries. */

import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Barre3D, DetailsGraphe, FondRelief, PROFONDEUR, type Detail } from "./relief";

type Serie = { cle: string; nom: string; couleur: string };

const Infobulle = ({ active, payload, label, format }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="space-y-1 rounded-lg border border-border bg-card p-2.5 text-xs shadow-lg">
      <p className="font-semibold text-foreground">{label}</p>
      {payload.map((p: any) => (
        <div key={p.dataKey} className="flex justify-between gap-4">
          <span className="text-muted-foreground">{p.name}</span>
          <span className="font-medium tabular-nums text-foreground">{format(p.value)}</span>
        </div>
      ))}
    </div>
  );
};

export function BarresChart({ data, axe, series, details = [], format = String, formatAxe = format, height = 240 }: {
  data: Array<Record<string, string | number>>;
  /** Champ affiché sous les barres */
  axe: string;
  series: Serie[];
  details?: Detail[];
  format?: (v: number) => string;
  formatAxe?: (v: number) => string;
  height?: number;
}) {
  const texte = { fontSize: 10, fill: "hsl(var(--muted-foreground))" };
  return (
    <FondRelief>
      <ResponsiveContainer width="100%" height={height}>
        <BarChart data={data} margin={{ top: 16, right: 16, left: 0, bottom: 0 }} barGap={data.length > 12 ? 2 : PROFONDEUR}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
          <XAxis dataKey={axe} tick={texte} axisLine={false} tickLine={false} />
          <YAxis allowDecimals={false} tick={texte} axisLine={false} tickLine={false} width={44} tickFormatter={formatAxe} />
          <Tooltip content={<Infobulle format={format} />} cursor={{ fill: "hsl(var(--muted))", opacity: 0.4 }} />
          {series.length > 1 && (
            <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 10, paddingTop: 8 }} formatter={(v: string) => <span className="text-foreground">{v}</span>} />
          )}
          {series.map((s) => (
            <Bar key={s.cle} dataKey={s.cle} name={s.nom} fill={s.couleur} shape={<Barre3D />} maxBarSize={series.length > 1 ? 22 : 44} isAnimationActive={false} />
          ))}
        </BarChart>
      </ResponsiveContainer>
      <DetailsGraphe details={details} />
    </FondRelief>
  );
}
