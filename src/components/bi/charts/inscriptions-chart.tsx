"use client";

/** Nouveaux utilisateurs et nouveaux dossiers par mois (espace super administrateur). */

import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Barre3D, DetailsGraphe, FondRelief, PROFONDEUR } from "./relief";

type Point = { mois: string; utilisateurs: number; dossiers: number };

const Infobulle = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="space-y-1 rounded-lg border border-border bg-card p-2.5 text-xs shadow-lg">
      <p className="font-semibold text-foreground">{label}</p>
      {payload.map((p: any) => (
        <div key={p.dataKey} className="flex justify-between gap-4">
          <span className="text-muted-foreground">{p.name}</span>
          <span className="font-medium tabular-nums text-foreground">{p.value}</span>
        </div>
      ))}
    </div>
  );
};

export function InscriptionsChart({ data, height = 240 }: { data: Point[]; height?: number }) {
  const total = (cle: "utilisateurs" | "dossiers") => data.reduce((t, d) => t + d[cle], 0);
  const axe = { fontSize: 10, fill: "hsl(var(--muted-foreground))" };
  return (
    <FondRelief>
      <ResponsiveContainer width="100%" height={height}>
        <BarChart data={data} margin={{ top: 16, right: 16, left: -20, bottom: 0 }} barGap={data.length > 12 ? 2 : PROFONDEUR}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
          <XAxis dataKey="mois" tick={axe} axisLine={false} tickLine={false} />
          <YAxis allowDecimals={false} tick={axe} axisLine={false} tickLine={false} />
          <Tooltip content={<Infobulle />} cursor={{ fill: "hsl(var(--muted))", opacity: 0.4 }} />
          <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 10, paddingTop: 8 }} formatter={(v: string) => <span className="text-foreground">{v}</span>} />
          <Bar dataKey="utilisateurs" name="Utilisateurs" fill="#16a34a" shape={<Barre3D />} maxBarSize={22} isAnimationActive={false} />
          <Bar dataKey="dossiers" name="Dossiers" fill="#eab308" shape={<Barre3D />} maxBarSize={22} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
      <DetailsGraphe
        details={[
          { libelle: "Nouveaux utilisateurs", valeur: String(total("utilisateurs")), note: `sur ${data.length} mois` },
          { libelle: "Nouveaux dossiers", valeur: String(total("dossiers")), note: `sur ${data.length} mois` },
        ]}
      />
    </FondRelief>
  );
}
