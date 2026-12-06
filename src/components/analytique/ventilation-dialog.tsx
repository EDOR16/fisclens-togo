"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import type { Route } from "next";
import { toast } from "sonner";
import { Loader2, Plus, Trash2, Layers3, Equal } from "lucide-react";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api, ApiException } from "@/lib/api-client";
import { formatFcfa, cn } from "@/lib/utils";
import { repartir, VentilationError, type PartSaisie } from "@/lib/analytique";

type Section = { id: string; code: string; libelle: string; archived: boolean };
type Axe = { id: string; code: string; libelle: string; archived: boolean; sections: Section[] };

type Row = { sectionId: string; valeur: string };
type Mode = "pourcentage" | "montant";

/**
 * Fenêtre de ventilation analytique d'une ligne.
 * - Mode « saisie » : `onApply` reçoit les parts (envoyées avec l'écriture).
 * - Mode « ligne existante » : `ligneId` fourni → chargement et enregistrement via l'API.
 */
export function VentilationDialog(props: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  accountCode: string;
  libelle?: string;
  montant: number;
  initial?: PartSaisie[];
  onApply?: (parts: PartSaisie[]) => void;
  ligneId?: string;
  onSaved?: () => void;
}) {
  const { open, onOpenChange, accountCode, libelle, montant, initial, onApply, ligneId, onSaved } = props;

  const [axes, setAxes] = useState<Axe[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [mode, setMode] = useState<Mode>("pourcentage");
  const [rows, setRows] = useState<Record<string, Row[]>>({});

  // Chargement des axes (et de la ventilation existante en mode ligne)
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const res = await api.get<{ axes: Axe[] }>("/analytique/axes");
        const actifs = res.axes
          .filter((a) => !a.archived)
          .map((a) => ({ ...a, sections: a.sections.filter((s) => !s.archived) }));

        let parts: PartSaisie[] = initial ?? [];
        if (ligneId) {
          const v = await api.get<{ ventilations: Array<{ sectionId: string; montant: number }> }>(
            `/analytique/ventilations/${ligneId}`
          );
          parts = v.ventilations.map((x) => ({ sectionId: x.sectionId, montant: x.montant }));
        }
        if (cancelled) return;

        const enMontant = parts.length > 0 && parts.every((p) => p.montant !== undefined);
        setMode(enMontant ? "montant" : "pourcentage");
        const next: Record<string, Row[]> = {};
        for (const axe of actifs) {
          const ids = new Set(axe.sections.map((s) => s.id));
          next[axe.id] = parts
            .filter((p) => ids.has(p.sectionId))
            .map((p) => ({ sectionId: p.sectionId, valeur: String(enMontant ? p.montant : p.pourcentage ?? "") }));
        }
        setAxes(actifs);
        setRows(next);
      } catch (err) {
        toast.error(err instanceof ApiException ? err.message : "Impossible de charger l'analytique");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open, ligneId, initial]);

  const toParts = (axeRows: Row[]): PartSaisie[] =>
    axeRows
      .filter((r) => r.sectionId && r.valeur !== "")
      .map((r) =>
        mode === "pourcentage"
          ? { sectionId: r.sectionId, pourcentage: Number(r.valeur.replace(",", ".")) }
          : { sectionId: r.sectionId, montant: Math.round(Number(r.valeur.replace(/\s/g, ""))) }
      );

  // Aperçu et contrôle par axe
  const apercu = useMemo(() => {
    const out: Record<string, { montants?: Map<string, number>; erreur?: string; total: number }> = {};
    for (const [axeId, axeRows] of Object.entries(rows)) {
      const parts = toParts(axeRows);
      const total =
        mode === "pourcentage"
          ? parts.reduce((s, p) => s + (p.pourcentage ?? 0), 0)
          : parts.reduce((s, p) => s + (p.montant ?? 0), 0);
      if (parts.length === 0) {
        out[axeId] = { total: 0 };
        continue;
      }
      try {
        const r = repartir(montant, parts);
        out[axeId] = { total, montants: new Map(r.map((x) => [x.sectionId, x.montant])) };
      } catch (err) {
        out[axeId] = { total, erreur: err instanceof VentilationError ? err.message : "Ventilation invalide" };
      }
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, mode, montant]);

  const hasErreur = Object.values(apercu).some((a) => a.erreur);

  function setAxeRows(axeId: string, fn: (r: Row[]) => Row[]) {
    setRows((prev) => ({ ...prev, [axeId]: fn(prev[axeId] ?? []) }));
  }

  function partsEgales(axe: Axe) {
    const current = (rows[axe.id] ?? []).filter((r) => r.sectionId);
    const ids = current.length > 0 ? current.map((r) => r.sectionId) : axe.sections.map((s) => s.id);
    if (ids.length === 0) return;
    if (mode === "pourcentage") {
      const base = Math.floor(10_000 / ids.length);
      const vals = ids.map(() => base);
      vals[vals.length - 1] += 10_000 - base * ids.length;
      setAxeRows(axe.id, () => ids.map((id, i) => ({ sectionId: id, valeur: String(vals[i] / 100) })));
    } else {
      const base = Math.floor(montant / ids.length);
      const vals = ids.map(() => base);
      vals[vals.length - 1] += montant - base * ids.length;
      setAxeRows(axe.id, () => ids.map((id, i) => ({ sectionId: id, valeur: String(vals[i]) })));
    }
  }

  function switchMode(next: Mode) {
    if (next === mode) return;
    // Conversion des valeurs saisies d'un mode à l'autre
    setRows((prev) => {
      const out: Record<string, Row[]> = {};
      for (const [axeId, axeRows] of Object.entries(prev)) {
        out[axeId] = axeRows.map((r) => {
          const v = Number(r.valeur.replace(",", ".").replace(/\s/g, ""));
          if (!r.valeur || !Number.isFinite(v)) return r;
          return {
            ...r,
            valeur: next === "montant" ? String(Math.round((montant * v) / 100)) : String(Math.round((v / montant) * 10_000) / 100),
          };
        });
      }
      return out;
    });
    setMode(next);
  }

  async function valider() {
    const parts = Object.values(rows).flatMap((r) => toParts(r));
    if (onApply) {
      onApply(parts);
      onOpenChange(false);
      return;
    }
    if (!ligneId) return;
    setSaving(true);
    try {
      await api.put(`/analytique/ventilations/${ligneId}`, { parts });
      toast.success(parts.length ? "Ventilation enregistrée" : "Ventilation retirée");
      onSaved?.();
      onOpenChange(false);
    } catch (err) {
      toast.error(err instanceof ApiException ? err.message : "Enregistrement impossible");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Layers3 className="h-5 w-5 text-primary" />
            Ventilation analytique
          </DialogTitle>
          <DialogDescription>
            Compte <span className="num font-semibold text-foreground">{accountCode}</span>
            {libelle ? <> · {libelle}</> : null} · montant{" "}
            <span className="num font-semibold text-foreground">{formatFcfa(montant)}</span>. Pour chaque axe utilisé, la
            répartition doit couvrir 100 % du montant. Un axe laissé vide reste « non affecté ».
          </DialogDescription>
        </DialogHeader>

        {loading || !axes ? (
          <div className="flex items-center justify-center gap-2 py-10 text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin" />
            <span className="font-mono text-xs">Chargement…</span>
          </div>
        ) : axes.length === 0 ? (
          <div className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">
            Aucun axe analytique actif pour ce dossier.{" "}
            <Link href={"/parametres/analytique" as Route} className="font-medium text-primary hover:underline">
              Créer un axe
            </Link>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="inline-flex rounded-md border p-0.5 text-xs" role="radiogroup" aria-label="Mode de saisie">
              {(["pourcentage", "montant"] as Mode[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  role="radio"
                  aria-checked={mode === m}
                  onClick={() => switchMode(m)}
                  className={cn(
                    "rounded px-3 py-1 font-medium transition-colors",
                    mode === m ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {m === "pourcentage" ? "En %" : "En FCFA"}
                </button>
              ))}
            </div>

            {axes.map((axe) => {
              const axeRows = rows[axe.id] ?? [];
              const ap = apercu[axe.id];
              const utilises = new Set(axeRows.map((r) => r.sectionId));
              return (
                <section key={axe.id} className="rounded-lg border">
                  <header className="flex items-center justify-between gap-2 border-b bg-muted/40 px-4 py-2">
                    <p className="text-sm font-medium text-foreground">
                      <span className="font-mono text-[11px] uppercase tracking-widest text-muted-foreground">{axe.code}</span>{" "}
                      {axe.libelle}
                    </p>
                    <Button type="button" variant="ghost" size="sm" className="h-7 text-xs" onClick={() => partsEgales(axe)}>
                      <Equal className="h-3.5 w-3.5" /> Parts égales
                    </Button>
                  </header>
                  <div className="space-y-2 p-3">
                    {axeRows.length === 0 && (
                      <p className="px-1 text-xs text-muted-foreground">Non affecté sur cet axe.</p>
                    )}
                    {axeRows.map((r, i) => (
                      <div key={i} className="grid grid-cols-[1fr_110px_120px_32px] items-center gap-2">
                        <select
                          aria-label="Section"
                          value={r.sectionId}
                          onChange={(e) => setAxeRows(axe.id, (rs) => rs.map((x, j) => (j === i ? { ...x, sectionId: e.target.value } : x)))}
                          className="h-9 rounded-md border bg-card px-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                        >
                          <option value="">— Section —</option>
                          {axe.sections.map((s) => (
                            <option key={s.id} value={s.id} disabled={utilises.has(s.id) && s.id !== r.sectionId}>
                              {s.code} · {s.libelle}
                            </option>
                          ))}
                        </select>
                        <div className="relative">
                          <Input
                            aria-label={mode === "pourcentage" ? "Pourcentage" : "Montant"}
                            inputMode="decimal"
                            value={r.valeur}
                            onChange={(e) => setAxeRows(axe.id, (rs) => rs.map((x, j) => (j === i ? { ...x, valeur: e.target.value } : x)))}
                            className="pr-8 text-right font-mono text-sm"
                          />
                          <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
                            {mode === "pourcentage" ? "%" : "F"}
                          </span>
                        </div>
                        <span className="num text-right text-xs text-muted-foreground">
                          {ap?.montants?.get(r.sectionId) !== undefined ? formatFcfa(ap.montants.get(r.sectionId)!) : "—"}
                        </span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-muted-foreground hover:text-destructive"
                          aria-label="Retirer"
                          onClick={() => setAxeRows(axe.id, (rs) => rs.filter((_, j) => j !== i))}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    ))}
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-7 border-dashed text-xs"
                        disabled={axeRows.length >= axe.sections.length}
                        onClick={() => setAxeRows(axe.id, (rs) => [...rs, { sectionId: "", valeur: "" }])}
                      >
                        <Plus className="h-3.5 w-3.5" /> Section
                      </Button>
                      {axeRows.length > 0 && (
                        <p className={cn("text-xs", ap?.erreur ? "text-destructive" : "text-success")}>
                          {ap?.erreur ?? "Répartition complète"}
                        </p>
                      )}
                    </div>
                  </div>
                </section>
              );
            })}
          </div>
        )}

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Annuler
          </Button>
          <Button type="button" onClick={valider} disabled={loading || saving || hasErreur || !axes || axes.length === 0}>
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            {onApply ? "Appliquer" : "Enregistrer"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
