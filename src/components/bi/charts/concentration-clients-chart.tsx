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
  LabelList,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatFcfaSmart } from "@/lib/format-money";
import { Barre3D, DetailsGraphe, FondRelief, PROFONDEUR, styleRelief } from "./relief";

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
  const premier = data[0];
  const cinq = data[Math.min(4, data.length - 1)];
  const moitie = data.find((d) => d.partCumulee >= 50);
  const details = [
    { libelle: "Premier client", valeur: pct(premier.part), note: premier.nom },
    ...(data.length > 1 ? [{ libelle: `${cinq.rang} premiers clients`, valeur: pct(cinq.partCumulee), note: "du CA" }] : []),
    ...(moitie ? [{ libelle: "Clients pour 50 % du CA", valeur: String(moitie.rang) }] : []),
    { libelle: "CA des clients affichés", valeur: formatFcfaSmart(data.reduce((s, d) => s + d.ca, 0)), note: `${data.length} client${data.length > 1 ? "s" : ""}` },
  ];

  return (
    <FondRelief>
    <ResponsiveContainer width="100%" height={height}>
      <ComposedChart data={data} margin={{ top: 24, right: 8, left: 0, bottom: 0 }}>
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
        <Bar yAxisId="part" dataKey="part" name="Part du client dans le CA" fill="#eab308" shape={<Barre3D />} isAnimationActive={false} maxBarSize={40}>
          {/* Les trois premiers clients portent leur part ; les autres sont dans l'infobulle. */}
          <LabelList
            dataKey="part"
            content={({ x, y, width, index }: any) =>
              index < 3 ? (
                <text x={x + width / 2 + PROFONDEUR / 2} y={y - PROFONDEUR - 5} textAnchor="middle" fontSize={10} fill="hsl(var(--foreground))">
                  {pct(data[index].part)}
                </text>
              ) : null
            }
          />
        </Bar>
        <Line
          yAxisId="cumul"
          type="monotone"
          dataKey="partCumulee"
          name="Part cumulée"
          stroke="#dc2626"
          strokeWidth={3}
          style={styleRelief("#dc2626", 2)}
          isAnimationActive={false}
          dot={{ r: 3, fill: "#dc2626" }}
          activeDot={{ r: 5 }}
        />
      </ComposedChart>
    </ResponsiveContainer>
    <DetailsGraphe details={details} />
    </FondRelief>
  );
}
