"use client";

/**
 * HealthScoreGauge — Jauge animée du score de santé commerciale
 * Utilisé dans l'onglet "Analyse IA" du Workspace BI
 */

import { useEffect, useState } from "react";
import { styleRelief } from "./relief";

interface HealthScoreGaugeProps {
  score: number; // 0–100
  size?: number;
}

function getScoreColor(score: number) {
  if (score >= 80) return "#16a34a"; // vert
  if (score >= 60) return "#ca8a04"; // amber
  return "#dc2626"; // rouge
}

function getScoreLabel(score: number) {
  if (score >= 85) return "Excellent";
  if (score >= 70) return "Bon";
  if (score >= 55) return "Moyen";
  return "À améliorer";
}

export function HealthScoreGauge({ score, size = 160 }: HealthScoreGaugeProps) {
  const [displayed, setDisplayed] = useState(0);

  // Animation d'incrémentation du score
  useEffect(() => {
    let start = 0;
    const step = Math.ceil(score / 40);
    const timer = setInterval(() => {
      start += step;
      if (start >= score) {
        setDisplayed(score);
        clearInterval(timer);
      } else {
        setDisplayed(start);
      }
    }, 30);
    return () => clearInterval(timer);
  }, [score]);

  const color = getScoreColor(score);
  const label = getScoreLabel(score);

  // Arc de 270° ouvert vers le bas ; la longueur colorée est proportionnelle au score.
  const c = size / 2;
  const epaisseur = Math.round(size * 0.1);
  const r = c - epaisseur / 2 - 6;
  const pt = (deg: number) => `${c + r * Math.cos((deg * Math.PI) / 180)},${c + r * Math.sin((deg * Math.PI) / 180)}`;
  const arc = `M${pt(135)} A${r},${r} 0 1 1 ${pt(45)}`;
  const ruban = { d: arc, fill: "none", strokeWidth: epaisseur, strokeLinecap: "round" as const };

  return (
    <div className="relative flex flex-col items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} role="img" aria-label={`Score ${score} sur 100, ${label}`}>
        <path {...ruban} stroke="hsl(var(--muted))" style={{ filter: "drop-shadow(1px 3px 3px rgb(0 0 0 / 0.2))" }} />
        {displayed > 0 && (
          <path {...ruban} stroke={color} pathLength={100} strokeDasharray={`${Math.min(100, displayed)} 200`} style={styleRelief(color, 3)} />
        )}
      </svg>

      {/* Score au centre */}
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span
          className="font-black font-mono leading-none transition-all"
          style={{ fontSize: size * 0.24, color }}
        >
          {displayed}
        </span>
        <span
          className="font-semibold text-muted-foreground mt-0.5"
          style={{ fontSize: size * 0.1 }}
        >
          {label}
        </span>
        <span
          className="text-muted-foreground/60"
          style={{ fontSize: size * 0.08 }}
        >
          / 100
        </span>
      </div>
    </div>
  );
}
