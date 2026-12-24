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
  LabelList,
  ReferenceLine,
  ResponsiveContainer,
} from "recharts";
import { formatFcfaCompact, formatFcfaSmart } from "@/lib/format-money";
import { Barre3D, DetailsGraphe, FondRelief, normaliserBoite, PROFONDEUR } from "./relief";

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
  const d = payload[0].payload as ProductMarginPoint & { fullName: string };
  return (
    <div className="bg-card border border-border rounded-xl shadow-lg p-3 text-xs space-y-1.5 max-w-[220px]">
      <p className="font-semibold text-foreground">{d.fullName}</p>
      <div className="flex justify-between gap-4">
        <span className="text-muted-foreground">CA HT :</span>
        <span className="font-mono">{d.ca.toLocaleString("fr-FR")} FCFA</span>
      </div>
      <div className="flex justify-between gap-4">
        <span className="text-muted-foreground">Marge nette :</span>
        <span className="font-mono font-bold text-foreground">{d.marge.toLocaleString("fr-FR")} FCFA</span>
      </div>
      <div className="flex justify-between gap-4">
        <span className="text-muted-foreground">Taux :</span>
        <span
          className={`font-mono font-bold ${
            d.marge < 0 ? "text-destructive" : d.margePercent >= SEUIL_BONNE_MARGE ? "text-success" : "text-warning"
          }`}
        >
          {d.margePercent}%
        </span>
      </div>
    </div>
  );
};

/** Montant et taux de marge au bout de chaque barre. */
const Etiquette = ({ x, y, width, height, index, points }: any) => {
  const d = points[index] as ProductMarginPoint | undefined;
  if (!d || ![x, y, width, height].every(Number.isFinite)) return null;
  const b = normaliserBoite({ x, y, width, height });
  return (
    <text x={b.x + b.width + PROFONDEUR + 5} y={b.y + b.height / 2} dominantBaseline="central" fontSize={10} fill="hsl(var(--foreground))">
      {`${formatFcfaCompact(d.marge)} · ${d.margePercent.toLocaleString("fr-FR")} %`}
    </text>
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

  const totalCa = chartData.reduce((s, d) => s + d.ca, 0);
  const totalMarge = chartData.reduce((s, d) => s + d.marge, 0);
  const meilleur = chartData.reduce((m, d) => (d.marge > m.marge ? d : m));
  const pertes = chartData.filter((d) => d.marge < 0).length;

  return (
    <FondRelief>
    <ResponsiveContainer width="100%" height={height - 24}>
      <BarChart
        data={chartData}
        layout="vertical"
        margin={{ top: 10, right: 100, left: 0, bottom: 4 }}
        barSize={16}
      >
        <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="hsl(var(--border))" />
        <XAxis
          type="number"
          tickFormatter={formatFcfaCompact}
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
        <ReferenceLine x={0} stroke="hsl(var(--muted-foreground))" />
        <Bar dataKey="marge" name="Marge nette" shape={<Barre3D epaisseur={16} />} isAnimationActive={false}>
          {chartData.map((d, index) => (
            <Cell key={index} fill={couleurMarge(d)} />
          ))}
          <LabelList dataKey="marge" content={<Etiquette points={chartData} />} />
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
    <DetailsGraphe
      details={[
        { libelle: "CA des produits affichés", valeur: formatFcfaSmart(totalCa) },
        {
          libelle: "Marge totale",
          valeur: formatFcfaSmart(totalMarge),
          note: totalCa > 0 ? `${((totalMarge / totalCa) * 100).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} % du CA` : undefined,
        },
        { libelle: "Plus forte marge", valeur: formatFcfaSmart(meilleur.marge), note: meilleur.fullName },
        { libelle: "Produits vendus à perte", valeur: String(pertes) },
      ]}
    />
    </FondRelief>
  );
}
