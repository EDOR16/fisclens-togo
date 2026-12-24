"use client";

/** Gains de FiscLens par mois : abonnements et services côte à côte. */

import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatFcfaCompact, formatFcfaSmart } from "@/lib/format-money";
import { Barre3D, DetailsGraphe, FondRelief, PROFONDEUR } from "./relief";

type Point = { mois: string; abonnements: number; services: number };

const Infobulle = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  const lignes = [...payload.map((p: any) => [p.name, p.value]), ["Total", payload.reduce((t: number, p: any) => t + p.value, 0)]];
  return (
    <div className="space-y-1 rounded-lg border border-border bg-card p-2.5 text-xs shadow-lg">
      <p className="font-semibold text-foreground">{label}</p>
      {lignes.map(([nom, valeur]) => (
        <div key={nom} className="flex justify-between gap-4">
          <span className="text-muted-foreground">{nom}</span>
          <span className="font-medium tabular-nums text-foreground">{formatFcfaSmart(valeur)}</span>
        </div>
      ))}
    </div>
  );
};

export function GainsChart({ data, height = 260 }: { data: Point[]; height?: number }) {
  const totaux = data.map((d) => d.abonnements + d.services);
  const total = totaux.reduce((t, v) => t + v, 0);
  const haut = totaux.indexOf(Math.max(...totaux));
  const axe = { fontSize: 10, fill: "hsl(var(--muted-foreground))" };
  return (
    <FondRelief>
      <ResponsiveContainer width="100%" height={height}>
        <BarChart data={data} margin={{ top: 16, right: 16, left: 0, bottom: 0 }} barGap={data.length > 12 ? 2 : PROFONDEUR}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
          <XAxis dataKey="mois" tick={axe} axisLine={false} tickLine={false} />
          <YAxis tick={axe} axisLine={false} tickLine={false} width={48} tickFormatter={formatFcfaCompact} />
          <Tooltip content={<Infobulle />} cursor={{ fill: "hsl(var(--muted))", opacity: 0.4 }} />
          <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 10, paddingTop: 8 }} formatter={(v: string) => <span className="text-foreground">{v}</span>} />
          <Bar dataKey="abonnements" name="Abonnements" fill="#16a34a" shape={<Barre3D />} maxBarSize={22} isAnimationActive={false} />
          <Bar dataKey="services" name="Services" fill="#eab308" shape={<Barre3D />} maxBarSize={22} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
      <DetailsGraphe
        details={[
          { libelle: "Gagné sur la période", valeur: formatFcfaSmart(total), note: `${data.length} mois` },
          { libelle: "Moyenne par mois", valeur: formatFcfaSmart(total / data.length) },
          { libelle: "Meilleur mois", valeur: formatFcfaSmart(totaux[haut]), note: data[haut]?.mois },
        ]}
      />
    </FondRelief>
  );
}
