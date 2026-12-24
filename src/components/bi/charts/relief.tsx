"use client";

/**
 * Relief des graphiques du Workspace BI : barres en volume, rubans épais,
 * ombre légère. La face avant garde la position et la taille exactes de la
 * valeur : le relief est ajouté derrière et ne change pas la lecture des axes.
 */

import type { CSSProperties, ReactNode } from "react";

/** Mélange une couleur #rrggbb avec du noir (t < 0) ou du blanc (t > 0), t entre -1 et 1. */
export function nuance(hex: string, t: number): string {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) return hex;
  const cible = t < 0 ? 0 : 255;
  const k = Math.min(1, Math.abs(t));
  const c = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16);
    return Math.round(v + (cible - v) * k).toString(16).padStart(2, "0");
  });
  return `#${c.join("")}`;
}

const OMBRE = "drop-shadow(2px 5px 5px rgb(0 0 0 / 0.22))";

/** Ruban épais (courbes, jauge) : `epaisseur` copies foncées décalées, puis une ombre douce. */
export function styleRelief(couleur: string, epaisseur = 3): CSSProperties {
  const tranche = nuance(couleur, -0.4);
  return { filter: `${`drop-shadow(1px 1px 0 ${tranche}) `.repeat(epaisseur)}${OMBRE}` };
}

export type Boite = { x: number; y: number; width: number; height: number };

/** Remet une barre négative (largeur ou hauteur négative) dans le sens normal. */
export function normaliserBoite(b: Boite): Boite {
  return {
    x: b.width < 0 ? b.x + b.width : b.x,
    y: b.height < 0 ? b.y + b.height : b.y,
    width: Math.abs(b.width),
    height: Math.abs(b.height),
  };
}

export const PROFONDEUR = 8;

/** Barre en volume pour la propriété `shape` d'un <Bar>. */
export function Barre3D(props: any) {
  const { fill = "#16a34a" } = props;
  if (![props.x, props.y, props.width, props.height].every(Number.isFinite)) return null;
  const { x, y, width: w, height: h } = normaliserBoite(props);
  if (w < 0.5 || h < 0.5) return null;
  const d = Math.min(PROFONDEUR, Math.min(props.epaisseur ?? w, w + h) * 0.4);
  return (
    <g style={{ filter: OMBRE }}>
      <polygon points={`${x},${y} ${x + d},${y - d} ${x + w + d},${y - d} ${x + w},${y}`} fill={nuance(fill, 0.35)} />
      <polygon
        points={`${x + w},${y} ${x + w + d},${y - d} ${x + w + d},${y + h - d} ${x + w},${y + h}`}
        fill={nuance(fill, -0.35)}
      />
      <rect x={x} y={y} width={w} height={h} fill={fill} />
    </g>
  );
}

/** Fond du graphique : léger dégradé et ombre douce. */
export function FondRelief({ children }: { children: ReactNode }) {
  return (
    <div className="w-full min-w-0 rounded-xl border border-border/60 bg-gradient-to-b from-card to-muted/40 p-3 shadow-[0_10px_24px_-12px_rgb(0_0_0/0.35)]">
      {children}
    </div>
  );
}

export type Detail = { libelle: string; valeur: string; note?: string };

/** Chiffres clés sous un graphique. */
export function DetailsGraphe({ details }: { details: Detail[] }) {
  if (!details.length) return null;
  return (
    <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 border-t border-border/60 pt-3 sm:grid-cols-[repeat(auto-fit,minmax(150px,1fr))]">
      {details.map((d) => (
        <div key={d.libelle} className="min-w-0">
          <dt className="text-[11px] text-muted-foreground">{d.libelle}</dt>
          <dd className="text-sm font-semibold tabular-nums text-foreground">{d.valeur}</dd>
          {d.note && <dd className="truncate text-[11px] text-muted-foreground" title={d.note}>{d.note}</dd>}
        </div>
      ))}
    </dl>
  );
}
