"use client";

/**
 * MarginBarChart — BarChart horizontal des marges par produit
 * Utilisé dans l'onglet "Rentabilité" du Workspace BI
 */

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell,
  ResponsiveContainer,
} from "recharts";

interface ProductMarginPoint {
  name: string;
  marge: number;
  margePercent: number;
  ca: number;
}

interface MarginBarChartProps {
  data: ProductMarginPoint[];
  height?: number;
}

/** Seuil déjà utilisé par l'infobulle : 25 % de marge et plus = bonne marge. */
const SEUIL_BONNE_MARGE = 25;
const VERT = "#16a34a";
const JAUNE = "#eab308";
const ROUGE = "#dc2626";

/** Vert : marge ≥ 25 % ; jaune : marge positive sous 25 % ; rouge : vente à perte. */
function couleurMarge(d: ProductMarginPoint): string {
  if (d.marge < 0) return ROUGE;
  return d.margePercent >= SEUIL_BONNE_MARGE ? VERT : JAUNE;
}

const LEGENDE = [
  { libelle: `Marge ≥ ${SEUIL_BONNE_MARGE} %`, couleur: VERT },
  { libelle: `Marge < ${SEUIL_BONNE_MARGE} %`, couleur: JAUNE },
  { libelle: "Vendu à perte", couleur: ROUGE },
];

const CustomTooltip = ({ active, payload }: any) => {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload as ProductMarginPoint;
  return (
    <div className="bg-card border border-border rounded-xl shadow-lg p-3 text-xs space-y-1.5 max-w-[220px]">
      <p className="font-semibold text-foreground truncate">{d.name}</p>
      <div className="flex justify-between gap-4">
        <span className="text-muted-foreground">CA HT :</span>
        <span className="font-mono">{d.ca.toLocaleString("fr-FR")} FCFA</span>
      </div>
      <div className="flex justify-between gap-4">
        <span className="text-muted-foreground">Marge nette :</span>
        <span className="font-mono font-bold text-success">{d.marge.toLocaleString("fr-FR")} FCFA</span>
      </div>
      <div className="flex justify-between gap-4">
        <span className="text-muted-foreground">Taux :</span>
        <span
          className={`font-mono font-bold ${
            d.margePercent >= 25 ? "text-success" : "text-warning"
          }`}
        >
          {d.margePercent}%
        </span>
      </div>
    </div>
  );
};

export function MarginBarChart({ data, height = 280 }: MarginBarChartProps) {
  if (!data.length) {
    return (
      <div
        className="flex items-center justify-center text-muted-foreground text-xs"
        style={{ height }}
      >
        Aucune donnée de marge disponible
      </div>
    );
  }

  const chartData = data.slice(0, 8).map((d) => ({
    ...d,
    name: d.name.length > 18 ? d.name.slice(0, 16) + "…" : d.name,
    fullName: d.name,
  }));

  const presentes = LEGENDE.filter((l) => chartData.some((d) => couleurMarge(d) === l.couleur));

  return (
    <div>
    <ResponsiveContainer width="100%" height={height - 24}>
      <BarChart
        data={chartData}
        layout="vertical"
        margin={{ top: 4, right: 20, left: 0, bottom: 4 }}
        barSize={16}
      >
        <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="hsl(var(--border))" />
        <XAxis
          type="number"
          tickFormatter={(v) =>
            Math.abs(v) >= 1_000_000 ? `${(v / 1_000_000).toFixed(1)}M` : `${(v / 1_000).toFixed(0)}k`
          }
          tick={{ fontSize: 9, fill: "hsl(var(--muted-foreground))" }}
          axisLine={false}
          tickLine={false}
        />
        <YAxis
          type="category"
          dataKey="name"
          width={100}
          tick={{ fontSize: 10, fill: "hsl(var(--foreground))" }}
          axisLine={false}
          tickLine={false}
        />
        <Tooltip content={<CustomTooltip />} cursor={{ fill: "hsl(var(--muted))", opacity: 0.4 }} />
        <Bar dataKey="marge" name="Marge nette" radius={[0, 6, 6, 0]}>
          {chartData.map((d, index) => (
            <Cell key={index} fill={couleurMarge(d)} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
    <div className="flex flex-wrap justify-center gap-x-4 gap-y-1 h-6 items-center text-[11px] text-foreground">
      {presentes.map((l) => (
        <span key={l.libelle} className="inline-flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: l.couleur }} />
          {l.libelle}
        </span>
      ))}
    </div>
    </div>
  );
}
