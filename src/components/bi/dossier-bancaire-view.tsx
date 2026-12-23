"use client";

/**
 * Onglet « Dossier bancaire » du Workspace BI : trois exercices côte à côte,
 * les ratios qu'une banque regarde avant un prêt, et un export PDF.
 * Tout est calculé sur les écritures validées (route /accounting/dossier-bancaire).
 */

import { authFetch } from "@/lib/api-client";
import React, { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { AlertTriangle, Download, Landmark, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { RATIOS, type ChiffresExercice, type CleRatio, type DossierBancaire } from "@/lib/comptabilite/dossier-bancaire";
import { exportDossierBancairePdf, type DossierBancaireExport } from "@/lib/export/pdf-generator";
import { formatRatio, LIGNES_DOSSIER } from "@/lib/comptabilite/dossier-bancaire-lignes";

type Reponse = DossierBancaire & {
  exercice: number;
  exercicesDisponibles: number[];
  entreprise: DossierBancaireExport["entreprise"];
};

const montant = (v: number, disponible: boolean) =>
  disponible && Number.isFinite(v) ? `${Math.round(v).toLocaleString("fr-FR")}` : "—";

const pourcent = (v: number | null) => (v === null ? "—" : `${v >= 0 ? "+" : ""}${(v * 100).toFixed(1).replace(".", ",")} %`);

export function DossierBancaireView() {
  const [data, setData] = useState<Reponse | null>(null);
  const [loading, setLoading] = useState(true);

  const charger = useCallback(async (exercice: number | null) => {
    setLoading(true);
    try {
      const r = await authFetch(`/api/v1/accounting/dossier-bancaire${exercice ? `?exercice=${exercice}` : ""}`);
      if (!r.ok) throw new Error(String(r.status));
      setData(await r.json());
    } catch {
      toast.error("Impossible de charger le dossier bancaire.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    charger(null);
  }, [charger]);

  const exercices = data?.exercices ?? [];
  const aucuneDonnee = data !== null && exercices.every((e) => !e.disponible);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-4 rounded-xl bg-muted/60 border border-border">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-lg bg-primary/20 text-primary flex items-center justify-center">
            <Landmark className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-foreground">Dossier bancaire</h2>
            <p className="text-xs text-muted-foreground">
              Trois exercices et les ratios qu&apos;une banque examine avant un prêt, calculés sur les écritures validées.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 w-full sm:w-auto">
          {data && data.exercicesDisponibles.length > 0 && (
            <select
              aria-label="Dernier exercice présenté"
              value={data.exercice}
              onChange={(e) => charger(Number(e.target.value))}
              className="h-8 rounded-md border border-border bg-background px-2 text-xs"
            >
              {data.exercicesDisponibles.map((y) => (
                <option key={y} value={y}>
                  Jusqu&apos;à {y}
                </option>
              ))}
            </select>
          )}
          <Button variant="outline" size="sm" onClick={() => charger(data?.exercice ?? null)} disabled={loading} className="text-xs gap-1.5">
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Actualiser
          </Button>
          <Button
            size="sm"
            disabled={!data || aucuneDonnee}
            onClick={() => data && exportDossierBancairePdf(data)}
            className="text-xs gap-1.5"
          >
            <Download className="h-3.5 w-3.5" />
            Télécharger le PDF
          </Button>
        </div>
      </div>

      {data && data.avertissements.length > 0 && (
        <div className="rounded-lg border border-warning/30 bg-warning/10 p-3 space-y-1">
          {data.avertissements.map((a) => (
            <p key={a} className="text-xs text-foreground flex gap-2">
              <AlertTriangle className="h-3.5 w-3.5 text-warning shrink-0 mt-0.5" />
              {a}
            </p>
          ))}
        </div>
      )}

      {aucuneDonnee ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            Aucune écriture validée sur ces trois exercices. Saisissez ou importez vos écritures pour constituer le dossier.
          </CardContent>
        </Card>
      ) : (
        data && (
          <>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">Chiffres clés</CardTitle>
                <CardDescription className="text-xs">En francs CFA, du plus récent au plus ancien.</CardDescription>
              </CardHeader>
              <CardContent className="overflow-x-auto">
                <TableauExercices exercices={exercices}>
                  {LIGNES_DOSSIER.map((l) => (
                    <tr key={l.cle} className={l.total ? "font-semibold border-t border-border" : ""}>
                      <th scope="row" className="text-left font-normal py-1.5 pr-4">
                        {l.libelle}
                        {l.aide && <span className="block text-[11px] text-muted-foreground">{l.aide}</span>}
                      </th>
                      {exercices.map((e) => (
                        <td key={e.exercice} className="text-right tabular-nums py-1.5 px-2">
                          {montant(e[l.cle], e.disponible)}
                        </td>
                      ))}
                    </tr>
                  ))}
                  <tr className="border-t border-border">
                    <th scope="row" className="text-left font-normal py-1.5 pr-4">Évolution du chiffre d&apos;affaires</th>
                    {data.evolutionChiffreAffaires.map((v, i) => (
                      <td key={i} className="text-right tabular-nums py-1.5 px-2">{pourcent(v)}</td>
                    ))}
                  </tr>
                  <tr>
                    <th scope="row" className="text-left font-normal py-1.5 pr-4">Évolution du résultat net</th>
                    {data.evolutionResultat.map((v, i) => (
                      <td key={i} className="text-right tabular-nums py-1.5 px-2">{pourcent(v)}</td>
                    ))}
                  </tr>
                </TableauExercices>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">Ratios</CardTitle>
                <CardDescription className="text-xs">
                  Indicateurs usuels, sans seuil fixé par un texte : chaque banque applique ses propres critères.
                </CardDescription>
              </CardHeader>
              <CardContent className="overflow-x-auto">
                <TableauExercices exercices={exercices}>
                  {RATIOS.map((r) => (
                    <tr key={r.cle} className="border-t border-border align-top">
                      <th scope="row" className="text-left font-normal py-2 pr-4">
                        <span className="font-medium">{r.libelle}</span>
                        <span className="block text-[11px] text-muted-foreground">{r.formule}</span>
                        <span className="block text-[11px] text-muted-foreground">{r.explication}</span>
                      </th>
                      {exercices.map((e) => (
                        <td key={e.exercice} className="text-right tabular-nums py-2 px-2">
                          {formatRatio(e.ratios[r.cle as CleRatio], r.unite)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </TableauExercices>
              </CardContent>
            </Card>
          </>
        )
      )}
    </div>
  );
}

function TableauExercices({ exercices, children }: { exercices: ChiffresExercice[]; children: React.ReactNode }) {
  return (
    <table className="w-full text-xs min-w-[560px]">
      <thead>
        <tr className="text-muted-foreground">
          <th className="text-left font-medium pb-2" />
          {exercices.map((e) => (
            <th key={e.exercice} scope="col" className="text-right font-semibold pb-2 px-2 text-foreground">
              {e.exercice}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>{children}</tbody>
    </table>
  );
}
