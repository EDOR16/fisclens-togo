"use client";

/**
 * CaTrendChart — AreaChart de l'évolution du CA mensuel
 * Utilisé dans l'onglet "Vue d'ensemble" du Workspace BI
 */

import {
  ComposedChart,
  Area,
  LabelList,
  Line,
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
  /** Nom de la série, par exemple « Encaissé » pour les ventes de FiscLens. */
  libelle?: string;
}

import { formatFcfaCompact, formatFcfaSmart } from "@/lib/format-money";
import { DetailsGraphe, FondRelief, styleRelief } from "./relief";

const formatFCFA = (v: number) => formatFcfaCompact(v);

const CustomTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-card border border-border rounded-xl shadow-lg p-3 text-xs space-y-1">
      <p className="font-semibold text-foreground">{label}</p>
      {payload.filter((e: any) => e.type !== "none").map((entry: any) => (
        <div key={entry.dataKey} className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full inline-block" style={{ background: entry.color }} />
          <span className="text-muted-foreground">{entry.name} :</span>
          <span className="font-mono font-bold">{entry.value.toLocaleString("fr-FR")} FCFA</span>
        </div>
      ))}
    </div>
  );
};

export function CaTrendChart({ data, height = 240, libelle = "CA HT" }: CaTrendChartProps) {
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

  const avecAchats = data[0]?.achats !== undefined;
  const totalCa = data.reduce((s, d) => s + d.ca, 0);
  const totalAchats = data.reduce((s, d) => s + (d.achats ?? 0), 0);
  const haut = data.reduce((m, d) => (d.ca > m.ca ? d : m));
  const bas = data.reduce((m, d) => (d.ca < m.ca ? d : m));
  // Libellés de l'API : « 3 Jan » pour un jour, « Jan 2026 » pour un mois.
  const parJour = /^\d/.test(data[0].mois);
  const vides = data.filter((d) => d.ca === 0).length;
  const point = (couleur: string) => (data.length > 31 ? false : { r: 3, fill: couleur });
  const details = [
    { libelle: "CA total de la période", valeur: formatFcfaSmart(totalCa), note: `${data.length} ${parJour ? "jour" : "mois"}${parJour && data.length > 1 ? "s" : ""}` },
    { libelle: parJour ? "Moyenne par jour" : "Moyenne par mois", valeur: formatFcfaSmart(totalCa / data.length) },
    { libelle: parJour ? "Meilleur jour" : "Meilleur mois", valeur: formatFcfaSmart(haut.ca), note: haut.mois },
    parJour
      ? { libelle: "Jours sans vente", valeur: String(vides) }
      : { libelle: "Mois le plus faible", valeur: formatFcfaSmart(bas.ca), note: bas.mois },
    ...(avecAchats ? [{ libelle: "Achats de la période", valeur: formatFcfaSmart(totalAchats) }] : []),
  ];

  return (
    <FondRelief>
    <ResponsiveContainer width="100%" height={height}>
      <ComposedChart data={data} margin={{ top: 22, right: 24, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id="gradCA" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#16a34a" stopOpacity={0.4} />
            <stop offset="95%" stopColor="#16a34a" stopOpacity={0} />
          </linearGradient>
          <linearGradient id="gradAchats" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#eab308" stopOpacity={0.35} />
            <stop offset="95%" stopColor="#eab308" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
        <XAxis dataKey="mois" tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} />
        <YAxis tickFormatter={formatFCFA} tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} />
        <Tooltip content={<CustomTooltip />} />
        <Legend
          payload={[
            { value: libelle, type: "circle", color: "#16a34a", id: "ca" },
            ...(avecAchats ? [{ value: "Achats HT", type: "circle" as const, color: "#eab308", id: "achats" }] : []),
          ]}
          iconType="circle"
          iconSize={8}
          wrapperStyle={{ fontSize: 10, paddingTop: 8 }}
          formatter={(v: string) => <span className="text-foreground">{v}</span>}
        />
        <Area type="monotone" dataKey="ca" stroke="none" fill="url(#gradCA)" legendType="none" tooltipType="none" activeDot={false} isAnimationActive={false} />
        {avecAchats && (
          <Area type="monotone" dataKey="achats" stroke="none" fill="url(#gradAchats)" legendType="none" tooltipType="none" activeDot={false} isAnimationActive={false} />
        )}
        {avecAchats && (
          <Line
            type="monotone"
            dataKey="achats"
            name="Achats HT"
            stroke="#eab308"
            strokeWidth={3}
            style={styleRelief("#eab308")}
            dot={point("#eab308")}
            activeDot={{ r: 5 }}
            isAnimationActive={false}
          />
        )}
        <Line
          type="monotone"
          dataKey="ca"
          name={libelle}
          stroke="#16a34a"
          strokeWidth={4}
          style={styleRelief("#16a34a")}
          dot={point("#16a34a")}
          activeDot={{ r: 5 }}
          isAnimationActive={false}
        >
          {/* Seul le meilleur mois porte sa valeur : les autres sont dans l'infobulle. */}
          <LabelList
            dataKey="ca"
            content={({ x, y, index }: any) =>
              data[index] === haut && haut.ca > 0 ? (
                <text x={x} y={y - 10} textAnchor={index === 0 ? "start" : index === data.length - 1 ? "end" : "middle"} fontSize={11} fontWeight={600} fill="hsl(var(--foreground))">
                  {formatFCFA(haut.ca)}
                </text>
              ) : null
            }
          />
        </Line>
      </ComposedChart>
    </ResponsiveContainer>
    <DetailsGraphe details={details} />
    </FondRelief>
  );
}
