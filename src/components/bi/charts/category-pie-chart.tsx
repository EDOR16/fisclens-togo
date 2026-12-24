"use client";

/**
 * CategoryPieChart — PieChart répartition CA par catégorie de produit
 * Utilisé dans l'onglet "Rentabilité" du Workspace BI
 */

import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { formatFcfaCompact, formatFcfaSmart } from "@/lib/format-money";
import { FondRelief, nuance } from "./relief";

interface CategoryPoint {
  category: string;
  ca: number;
  /** Absent quand la marge n'est pas connue : elle n'est alors pas affichée. */
  margePercent?: number;
}

interface CategoryPieChartProps {
  data: CategoryPoint[];
  height?: number;
}

// Couleurs distinctes, lisibles sur fond clair comme sur fond sombre.
const PALETTE = [
  "#16a34a", // vert
  "#eab308", // jaune
  "#dc2626", // rouge
  "#4ade80", // vert clair
  "#f97316", // orange
  "#fde047", // jaune clair
  "#0d9488", // vert d'eau
  "#f87171", // rouge clair
  "#a3e635", // vert anis
];

const renderCustomLabel = ({ cx, cy, midAngle, outerRadius, percent }: any) => {
  if (percent < 0.06) return null;
  const RADIAN = Math.PI / 180;
  const radius = outerRadius + 16;
  const x = cx + radius * Math.cos(-midAngle * RADIAN);
  const sinus = Math.sin(-midAngle * RADIAN);
  // En bas, l'étiquette passe sous la tranche de l'anneau.
  const y = cy + radius * sinus + (sinus > 0 ? EPAISSEUR * sinus : 0);
  return (
    <text x={x} y={y} fill="hsl(var(--foreground))" textAnchor="middle" dominantBaseline="central" fontSize={10}>
      {`${(percent * 100).toFixed(0)}%`}
    </text>
  );
};

const CustomTooltip = ({ active, payload }: any) => {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload as CategoryPoint;
  return (
    <div className="bg-card border border-border rounded-xl shadow-lg p-3 text-xs space-y-1">
      <p className="font-semibold text-foreground">{d.category}</p>
      <div className="flex justify-between gap-4">
        <span className="text-muted-foreground">CA :</span>
        <span className="font-mono">{d.ca.toLocaleString("fr-FR")} FCFA</span>
      </div>
      {d.margePercent !== undefined && (
        <div className="flex justify-between gap-4">
          <span className="text-muted-foreground">Marge :</span>
          <span className={`font-mono font-bold ${d.margePercent >= 25 ? "text-success" : "text-warning"}`}>
            {d.margePercent}%
          </span>
        </div>
      )}
    </div>
  );
};

/** Épaisseur de l'anneau, en pixels (nombre pair). */
const EPAISSEUR = 10;

export function CategoryPieChart({ data, height = 260 }: CategoryPieChartProps) {
  if (!data.length) {
    return (
      <div
        className="flex items-center justify-center text-muted-foreground text-xs"
        style={{ height }}
      >
        Aucune donnée catégorie disponible
      </div>
    );
  }

  const total = data.reduce((t, d) => t + d.ca, 0);
  const couleur = (i: number) => PALETTE[i % PALETTE.length];
  const part = (ca: number) => (total > 0 ? (ca / total) * 100 : 0);
  const cy = height / 2 - EPAISSEUR / 2;
  const anneau = { data, dataKey: "ca", nameKey: "category", cx: "50%", outerRadius: 90, innerRadius: 52, paddingAngle: 2, isAnimationActive: false };

  return (
    <FondRelief>
      <div className="relative">
        <ResponsiveContainer width="100%" height={height}>
          <PieChart>
            {/* Tranche de l'anneau : copies foncées sous la face, vue de dessus pour ne pas déformer les parts. */}
            {Array.from({ length: EPAISSEUR / 2 }, (_, k) => EPAISSEUR - k * 2).map((decalage, k) => (
              <Pie key={`tranche-${decalage}`} {...anneau} cy={cy + decalage} stroke="none" tooltipType="none" style={{ pointerEvents: "none" }}>
                {data.map((_, i) => (
                  <Cell
                    key={i}
                    fill={nuance(couleur(i), -0.4)}
                    style={k === 0 ? { filter: "drop-shadow(0 6px 6px rgb(0 0 0 / 0.25))" } : undefined}
                  />
                ))}
              </Pie>
            ))}
            <Pie {...anneau} cy={cy} labelLine={false} label={renderCustomLabel} stroke="none">
              {data.map((_, i) => (
                <Cell key={i} fill={couleur(i)} />
              ))}
            </Pie>
            <Tooltip content={<CustomTooltip />} />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-x-0 flex -translate-y-1/2 flex-col items-center" style={{ top: cy }}>
          <span className="text-[11px] text-muted-foreground">CA total</span>
          <span className="text-sm font-semibold tabular-nums text-foreground">{formatFcfaCompact(total)}</span>
        </div>
      </div>
      <ul className="mt-2 space-y-1.5 border-t border-border/60 pt-3 text-xs">
        {data.map((d, i) => (
          <li key={d.category} className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: couleur(i) }} />
            <span className="min-w-0 flex-1 truncate text-foreground" title={d.category}>{d.category}</span>
            {d.margePercent !== undefined && (
              <span className="shrink-0 tabular-nums text-muted-foreground">marge {d.margePercent.toLocaleString("fr-FR")} %</span>
            )}
            <span className="shrink-0 text-right font-medium tabular-nums text-foreground">
              {formatFcfaSmart(d.ca)} · {part(d.ca).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} %
            </span>
          </li>
        ))}
      </ul>
    </FondRelief>
  );
}
