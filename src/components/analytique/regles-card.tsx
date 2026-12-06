"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Wand2, Plus, Trash2, Pencil, Loader2, Equal, X, PlayCircle } from "lucide-react";
import { api, ApiException } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type SectionLite = { id: string; code: string; libelle: string; archived: boolean };
type AxeLite = { id: string; code: string; libelle: string; sections: SectionLite[] };

type Regle = {
  accountPrefix: string;
  compteLibelle: string | null;
  axe: { id: string; code: string; libelle: string };
  inactive: boolean;
  parts: Array<{ sectionId: string; code: string; libelle: string; pourcentage: number }>;
};

type Ligne = { sectionId: string; pourcentage: string };

function errMsg(err: unknown, fallback: string) {
  return err instanceof ApiException ? err.message : fallback;
}

const fmtPct = (n: number) => `${n.toLocaleString("fr-FR", { maximumFractionDigits: 2 })} %`;

/**
 * Règles de ventilation automatique : un préfixe de compte (ex. « 605 ») est
 * réparti d'office sur des sections. Appliquées à la saisie et au scan de
 * factures quand la ligne n'est pas ventilée à la main ; applicables en lot
 * aux écritures déjà saisies.
 */
export function ReglesCard({ axes, canManage, canWrite }: { axes: AxeLite[]; canManage: boolean; canWrite: boolean }) {
  const [regles, setRegles] = useState<Regle[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [prefix, setPrefix] = useState("");
  const [axeId, setAxeId] = useState(axes[0]?.id ?? "");
  const [lignes, setLignes] = useState<Ligne[]>([{ sectionId: "", pourcentage: "100" }]);
  const [editing, setEditing] = useState(false);

  const annee = new Date().getFullYear();
  const [exercice, setExercice] = useState(String(annee));
  const [simulation, setSimulation] = useState<number | null>(null);
  const [applying, setApplying] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get<{ regles: Regle[] }>("/analytique/regles");
      setRegles(res.regles);
    } catch (err) {
      toast.error(errMsg(err, "Impossible de charger les règles"));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!axes.some((a) => a.id === axeId)) setAxeId(axes[0]?.id ?? "");
  }, [axes, axeId]);

  const axe = axes.find((a) => a.id === axeId);
  const sectionsActives = (axe?.sections ?? []).filter((s) => !s.archived);
  const somme = useMemo(
    () => lignes.reduce((s, l) => s + Math.round((Number(l.pourcentage.replace(",", ".")) || 0) * 100), 0) / 100,
    [lignes]
  );
  const prefixValide = /^[678]\d{0,7}$/.test(prefix);
  const formValide = prefixValide && !!axe && lignes.every((l) => l.sectionId) && Math.abs(somme - 100) < 0.001;

  function reset() {
    setPrefix("");
    setLignes([{ sectionId: "", pourcentage: "100" }]);
    setEditing(false);
  }

  function edit(r: Regle) {
    setPrefix(r.accountPrefix);
    setAxeId(r.axe.id);
    setLignes(r.parts.map((p) => ({ sectionId: p.sectionId, pourcentage: String(p.pourcentage) })));
    setEditing(true);
  }

  function partsEgales() {
    const n = lignes.length;
    if (n === 0) return;
    const base = Math.floor(10_000 / n);
    setLignes(lignes.map((l, i) => ({ ...l, pourcentage: String((i === n - 1 ? 10_000 - base * (n - 1) : base) / 100) })));
  }

  async function save(parts: Array<{ sectionId: string; pourcentage: number }>, p = prefix, a = axeId) {
    setSaving(true);
    try {
      await api.put("/analytique/regles", { accountPrefix: p, axeId: a, parts });
      toast.success(parts.length > 0 ? `Règle ${p} enregistrée` : `Règle ${p} supprimée`);
      setSimulation(null);
      reset();
      await load();
    } catch (err) {
      toast.error(errMsg(err, "Enregistrement impossible"));
    } finally {
      setSaving(false);
    }
  }

  async function simuler() {
    setApplying(true);
    try {
      const res = await api.post<{ lignesConcernees: number }>("/analytique/regles/appliquer", { exercice, simulation: true });
      setSimulation(res.lignesConcernees);
    } catch (err) {
      toast.error(errMsg(err, "Simulation impossible"));
    } finally {
      setApplying(false);
    }
  }

  async function appliquer() {
    setApplying(true);
    try {
      const res = await api.post<{ lignesVentilees: number }>("/analytique/regles/appliquer", { exercice });
      toast.success(`${res.lignesVentilees} ligne(s) ventilée(s) sur l'exercice ${exercice}`);
      setSimulation(null);
    } catch (err) {
      toast.error(errMsg(err, "Application impossible"));
    } finally {
      setApplying(false);
    }
  }

  return (
    <section className="rounded-lg border bg-card shadow-paper">
      <header className="flex flex-col gap-1 border-b p-5">
        <h3 className="flex items-center gap-2 font-display text-lg font-semibold">
          <Wand2 className="h-4 w-4 text-primary" /> Règles de ventilation automatique
        </h3>
        <p className="text-sm text-muted-foreground">
          Exemple : tout compte commençant par <span className="font-mono">605</span> (eau, électricité) réparti 60 % Lomé /
          40 % Kara. La règle s&apos;applique à la saisie et au scan de factures quand la ligne n&apos;est pas ventilée à la
          main ; le préfixe le plus précis l&apos;emporte.
        </p>
      </header>

      {loading && !regles ? (
        <div className="flex items-center gap-2 p-5 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Chargement…
        </div>
      ) : regles && regles.length > 0 ? (
        <ul className="divide-y">
          {regles.map((r) => (
            <li key={`${r.accountPrefix}-${r.axe.id}`} className="flex flex-wrap items-center gap-3 px-5 py-3">
              <div className="w-40 min-w-0">
                <p className="font-mono text-sm font-semibold">{r.accountPrefix}…</p>
                <p className="truncate text-xs text-muted-foreground">{r.compteLibelle ?? "Préfixe de compte"}</p>
              </div>
              <span className="rounded bg-muted px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                {r.axe.code}
              </span>
              <div className="flex flex-1 flex-wrap gap-1.5">
                {r.parts.map((p) => (
                  <span key={p.sectionId} className="rounded-full border px-2 py-0.5 text-xs">
                    <span className="font-mono font-semibold">{p.code}</span> {fmtPct(p.pourcentage)}
                  </span>
                ))}
                {r.inactive && (
                  <span className="rounded-full bg-warning/15 px-2 py-0.5 text-xs text-warning">
                    Section archivée : règle ignorée
                  </span>
                )}
              </div>
              {canManage && (
                <div className="flex gap-1">
                  <Button variant="ghost" size="icon" aria-label={`Modifier la règle ${r.accountPrefix}`} onClick={() => edit(r)}>
                    <Pencil className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="text-muted-foreground hover:text-destructive"
                    aria-label={`Supprimer la règle ${r.accountPrefix}`}
                    disabled={saving}
                    onClick={() => save([], r.accountPrefix, r.axe.id)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="p-5 text-sm text-muted-foreground">Aucune règle : les lignes non ventilées restent « Non affecté ».</p>
      )}

      {canManage && axes.length > 0 && (
        <form
          className="space-y-3 border-t bg-muted/20 p-5"
          onSubmit={(e) => {
            e.preventDefault();
            if (formValide) save(lignes.map((l) => ({ sectionId: l.sectionId, pourcentage: Number(l.pourcentage.replace(",", ".")) })));
          }}
        >
          <div className="flex items-center justify-between">
            <h4 className="font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
              {editing ? `Modifier la règle ${prefix}` : "Nouvelle règle"}
            </h4>
            {editing && (
              <Button type="button" variant="ghost" size="sm" onClick={reset}>
                <X className="h-3.5 w-3.5" /> Annuler
              </Button>
            )}
          </div>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Input
              aria-label="Préfixe de compte"
              placeholder="Préfixe (ex. 605)"
              value={prefix}
              onChange={(e) => setPrefix(e.target.value.replace(/\D/g, "").slice(0, 8))}
              disabled={editing}
              className={cn("font-mono sm:w-40", prefix && !prefixValide && "border-destructive")}
            />
            <select
              aria-label="Axe"
              value={axeId}
              onChange={(e) => {
                setAxeId(e.target.value);
                setLignes([{ sectionId: "", pourcentage: "100" }]);
              }}
              disabled={editing}
              className="h-10 rounded-md border bg-background px-3 text-sm"
            >
              {axes.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.code} — {a.libelle}
                </option>
              ))}
            </select>
          </div>
          {prefix && !prefixValide && (
            <p className="text-xs text-destructive">Seuls les comptes de classe 6, 7 ou 8 peuvent être ventilés.</p>
          )}

          <div className="space-y-2">
            {lignes.map((l, i) => (
              <div key={i} className="flex items-center gap-2">
                <select
                  aria-label={`Section ${i + 1}`}
                  value={l.sectionId}
                  onChange={(e) => setLignes(lignes.map((x, j) => (j === i ? { ...x, sectionId: e.target.value } : x)))}
                  className="h-9 flex-1 rounded-md border bg-background px-2 text-sm"
                >
                  <option value="">Choisir une section…</option>
                  {sectionsActives.map((s) => (
                    <option key={s.id} value={s.id} disabled={lignes.some((x, j) => j !== i && x.sectionId === s.id)}>
                      {s.code} — {s.libelle}
                    </option>
                  ))}
                </select>
                <div className="relative w-28">
                  <Input
                    aria-label={`Pourcentage ${i + 1}`}
                    inputMode="decimal"
                    value={l.pourcentage}
                    onChange={(e) => setLignes(lignes.map((x, j) => (j === i ? { ...x, pourcentage: e.target.value } : x)))}
                    className="h-9 pr-7 text-right font-mono"
                  />
                  <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">%</span>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Retirer la section"
                  disabled={lignes.length === 1}
                  onClick={() => setLignes(lignes.filter((_, j) => j !== i))}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={lignes.length >= sectionsActives.length}
              onClick={() => setLignes([...lignes, { sectionId: "", pourcentage: "" }])}
            >
              <Plus className="h-3.5 w-3.5" /> Section
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={partsEgales} disabled={lignes.length < 2}>
              <Equal className="h-3.5 w-3.5" /> Parts égales
            </Button>
            <span className={cn("ml-auto font-mono text-xs", Math.abs(somme - 100) < 0.001 ? "text-success" : "text-destructive")}>
              Total {fmtPct(somme)}
            </span>
            <Button type="submit" size="sm" disabled={!formValide || saving}>
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Enregistrer la règle
            </Button>
          </div>
        </form>
      )}

      {canWrite && regles && regles.length > 0 && (
        <div className="flex flex-col gap-3 border-t p-5 sm:flex-row sm:items-center">
          <div className="flex-1 text-sm">
            <p className="font-medium">Appliquer aux écritures déjà saisies</p>
            <p className="text-xs text-muted-foreground">
              Ventile les lignes encore non affectées de l&apos;exercice. Les ventilations existantes et les exercices clôturés
              ne sont jamais modifiés.
            </p>
          </div>
          <select
            aria-label="Exercice"
            value={exercice}
            onChange={(e) => {
              setExercice(e.target.value);
              setSimulation(null);
            }}
            className="h-9 rounded-md border bg-background px-2 text-sm"
          >
            {[annee, annee - 1, annee - 2].map((y) => (
              <option key={y} value={y}>
                Exercice {y}
              </option>
            ))}
          </select>
          {simulation === null ? (
            <Button variant="outline" size="sm" onClick={simuler} disabled={applying}>
              {applying ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <PlayCircle className="h-3.5 w-3.5" />}
              Simuler
            </Button>
          ) : simulation === 0 ? (
            <span className="text-sm text-muted-foreground">Aucune ligne à ventiler.</span>
          ) : (
            <Button size="sm" onClick={appliquer} disabled={applying}>
              {applying && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Ventiler {simulation} ligne{simulation > 1 ? "s" : ""}
            </Button>
          )}
        </div>
      )}
    </section>
  );
}
