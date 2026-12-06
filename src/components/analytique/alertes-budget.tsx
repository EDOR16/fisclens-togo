"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { Route } from "next";
import { AlertOctagon, AlertTriangle, ChevronRight } from "lucide-react";
import { api } from "@/lib/api-client";
import { cn } from "@/lib/utils";

type AlertesResponse = {
  exercice: number;
  total: number;
  depassements: number;
  alertes: Array<{
    sectionId: string;
    rubrique: string;
    libelle: string;
    statut: "ATTENTION" | "DEPASSE";
    message: string;
    axe: { code: string };
    section: { code: string; libelle: string };
  }>;
};

/**
 * Bandeau du tableau de bord : alertes budgétaires analytiques de l'exercice en
 * cours. N'affiche rien sans budget, sans alerte ou en cas d'erreur (non bloquant).
 */
export function AlertesBudget({ refreshKey }: { refreshKey?: unknown }) {
  const [data, setData] = useState<AlertesResponse | null>(null);

  useEffect(() => {
    let actif = true;
    api
      .get<AlertesResponse>("/analytique/alertes")
      .then((res) => actif && setData(res))
      .catch(() => actif && setData(null));
    return () => {
      actif = false;
    };
  }, [refreshKey]);

  if (!data || data.total === 0) return null;
  const grave = data.depassements > 0;

  return (
    <section
      className={cn(
        "rounded-lg border p-4 shadow-paper",
        grave ? "border-destructive/40 bg-destructive/5" : "border-warning/40 bg-warning/5"
      )}
    >
      <div className="flex flex-wrap items-center gap-2">
        {grave ? <AlertOctagon className="h-4 w-4 text-destructive" /> : <AlertTriangle className="h-4 w-4 text-warning" />}
        <h3 className="text-sm font-semibold">
          {data.total} alerte{data.total > 1 ? "s" : ""} budgétaire{data.total > 1 ? "s" : ""} {data.exercice}
          {grave && ` dont ${data.depassements} dépassement${data.depassements > 1 ? "s" : ""}`}
        </h3>
        <Link
          href={"/comptabilite/analytique" as Route}
          className="ml-auto flex items-center text-xs font-medium text-primary hover:underline"
        >
          Voir le budget <ChevronRight className="h-3.5 w-3.5" />
        </Link>
      </div>
      <ul className="mt-2 space-y-1 text-sm">
        {data.alertes.slice(0, 3).map((a) => (
          <li key={`${a.sectionId}-${a.rubrique}`} className="flex gap-2">
            <span className={cn("mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full", a.statut === "DEPASSE" ? "bg-destructive" : "bg-warning")} />
            <span>
              <span className="font-mono text-xs font-semibold">{a.section.code}</span>
              <span className="text-muted-foreground"> · {a.libelle} — </span>
              {a.message}
            </span>
          </li>
        ))}
        {data.total > 3 && <li className="pl-3.5 text-xs text-muted-foreground">et {data.total - 3} autre(s)…</li>}
      </ul>
    </section>
  );
}
