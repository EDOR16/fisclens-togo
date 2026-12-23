"use client";

/**
 * Graphiques du dossier bancaire : colonnes groupées par exercice, sur le
 * modèle du tableau de bord bancaire ORTELA (capitaux propres et fonds de
 * roulement ; chiffre d'affaires et EBE ; mensualité supportable).
 */

import { Bar, BarChart, CartesianGrid, Legend, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export type SerieGraphe = { cle: string; libelle: string; couleur: string };
export type PointGraphe = { exercice: string } & Record<string, number | string | null>;

/** Axe lisible : 12 M, 1,5 Md. */
export function montantCourt(v: number): string {
  const a = Math.abs(v);
  const f = (n: number) => n.toLocaleString("fr-FR", { maximumFractionDigits: 1 });
  if (a >= 1e9) return `${f(v / 1e9)} Md`;
  if (a >= 1e6) return `${f(v / 1e6)} M`;
  if (a >= 1e3) return `${f(v / 1e3)} k`;
  return f(v);
}

const Infobulle = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-card border border-border rounded-lg shadow-lg p-2.5 text-xs space-y-1">
      <p className="font-semibold text-foreground">Exercice {label}</p>
      {payload.map((p: any) => (
        <div key={p.dataKey} className="flex justify-between gap-4">
          <span style={{ color: p.color }}>{p.name}</span>
          <span className="font-mono tabular-nums">
            {p.value === null || p.value === undefined ? "—" : `${Math.round(p.value).toLocaleString("fr-FR")} F`}
          </span>
        </div>
      ))}
    </div>
  );
};

export function GrapheColonnes({
  data,
  series,
  reference,
  height = 260,
}: {
  data: PointGraphe[];
  series: SerieGraphe[];
  /** Ligne horizontale (par exemple une mensualité visée). */
  reference?: { valeur: number; libelle: string };
  height?: number;
}) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 10, right: 12, left: 4, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
        <XAxis dataKey="exercice" tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" />
        <YAxis tickFormatter={montantCourt} tick={{ fontSize: 11 }} width={56} stroke="hsl(var(--muted-foreground))" />
        <Tooltip content={<Infobulle />} cursor={{ fill: "hsl(var(--muted))", opacity: 0.4 }} />
        {/* Légende explicite : la ligne de référence y figure, son libellé sur le graphique serait masqué par les barres. */}
        <Legend
          wrapperStyle={{ fontSize: 11 }}
          formatter={(v: string) => <span className="text-foreground">{v}</span>}
          payload={[
            ...series.map((s) => ({ value: s.libelle, type: "square" as const, color: s.couleur, id: s.cle })),
            ...(reference ? [{ value: reference.libelle, type: "plainline" as const, color: "#b45309", id: "reference", payload: { strokeDasharray: "5 4" } }] : []),
          ]}
        />
        <ReferenceLine y={0} stroke="hsl(var(--muted-foreground))" />
        {reference && (
          <ReferenceLine
            y={reference.valeur}
            stroke="#b45309"
            strokeDasharray="5 4"
          />
        )}
        {series.map((s) => (
          <Bar key={s.cle} dataKey={s.cle} name={s.libelle} fill={s.couleur} radius={[3, 3, 0, 0]} maxBarSize={56} />
        ))}
      </BarChart>
    </ResponsiveContainer>
  );
}
