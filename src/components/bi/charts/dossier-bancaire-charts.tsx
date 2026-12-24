"use client";

/**
 * Graphiques du dossier bancaire : colonnes groupées par exercice, sur le
 * modèle du tableau de bord bancaire ORTELA (capitaux propres et fonds de
 * roulement ; chiffre d'affaires et EBE ; mensualité supportable).
 */

import { couleurBarre, COULEURS, legendeGraphe } from "@/lib/comptabilite/dossier-bancaire-lignes";
import { Bar, BarChart, CartesianGrid, Cell, LabelList, Legend, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Barre3D, FondRelief, normaliserBoite, PROFONDEUR } from "./relief";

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
          <span className="text-muted-foreground">{p.name}</span>
          <span className="font-mono tabular-nums">
            {p.value === null || p.value === undefined ? "—" : `${Math.round(p.value).toLocaleString("fr-FR")} F`}
          </span>
        </div>
      ))}
    </div>
  );
};

/** Montant court au-dessus de chaque colonne (dessous si elle est négative). */
const Montant = ({ x, y, width, height, value }: any) => {
  if (!Number.isFinite(value) || ![x, y, width, height].every(Number.isFinite)) return null;
  const b = normaliserBoite({ x, y, width, height });
  return (
    <text
      x={b.x + b.width / 2 + (value < 0 ? 0 : PROFONDEUR / 2)}
      y={value < 0 ? b.y + b.height + 12 : b.y - PROFONDEUR - 5}
      textAnchor="middle"
      fontSize={10}
      fill="hsl(var(--foreground))"
    >
      {montantCourt(value)}
    </text>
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
    <FondRelief>
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 24, right: 16, left: 4, bottom: 0 }} barGap={PROFONDEUR + 2}>
        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
        <XAxis dataKey="exercice" tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" />
        <YAxis tickFormatter={montantCourt} tick={{ fontSize: 11 }} width={56} stroke="hsl(var(--muted-foreground))" />
        <Tooltip content={<Infobulle />} cursor={{ fill: "hsl(var(--muted))", opacity: 0.4 }} />
        {/* Légende explicite : la ligne de référence y figure, son libellé sur le graphique serait masqué par les barres. */}
        <Legend
          wrapperStyle={{ fontSize: 11 }}
          formatter={(v: string) => <span className="text-foreground">{v}</span>}
          payload={legendeGraphe({ titre: "", explication: "", series, points: data }, reference?.valeur).map((e, k) => ({
            value: e.libelle,
            type: e.ligne ? ("plainline" as const) : ("square" as const),
            color: e.couleur,
            id: String(k),
            ...(e.ligne ? { payload: { strokeDasharray: "5 4" } } : {}),
          }))}
        />
        <ReferenceLine y={0} stroke="hsl(var(--muted-foreground))" />
        {reference && (
          <ReferenceLine
            y={reference.valeur}
            stroke={COULEURS.rouge}
            strokeDasharray="5 4"
          />
        )}
        {series.map((s) => (
          <Bar key={s.cle} dataKey={s.cle} name={s.libelle} fill={s.couleur} shape={<Barre3D />} isAnimationActive={false} maxBarSize={56}>
            <LabelList dataKey={s.cle} content={<Montant />} />
            {data.map((p) => (
              <Cell key={p.exercice} fill={couleurBarre(s, Number(p[s.cle] ?? 0), reference?.valeur)} />
            ))}
          </Bar>
        ))}
      </BarChart>
    </ResponsiveContainer>
    </FondRelief>
  );
}
