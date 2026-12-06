"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  Loader2, AlertTriangle, AlertOctagon, CheckCircle2, Pencil, Save, X, Plus, Trash2, Sparkles, Target,
} from "lucide-react";
import { api, ApiException } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { cn, formatAmount } from "@/lib/utils";
import { RUBRIQUES_SYSCOHADA } from "@/lib/analytique";
import type { Alerte, ControleSection, StatutBudget } from "@/lib/analytique-budget";

type BudgetResponse = {
  exercice: number;
  axeId: string | null;
  sections: Array<{ id: string; code: string; libelle: string }>;
  dateArrete: string;
  prorata: number;
  aBudget: boolean;
  controle: { sections: ControleSection[]; alertes: Alerte[] } | null;
};

function errMsg(err: unknown, fallback: string) {
  return err instanceof ApiException ? err.message : fallback;
}

const STATUT: Record<StatutBudget, { label: string; cls: string }> = {
  OK: { label: "Dans le budget", cls: "bg-success/15 text-success" },
  ATTENTION: { label: "À surveiller", cls: "bg-warning/15 text-warning" },
  DEPASSE: { label: "Dépassé", cls: "bg-destructive/15 text-destructive" },
  HORS_BUDGET: { label: "Hors budget", cls: "bg-muted text-muted-foreground" },
};

function Badge({ statut }: { statut: StatutBudget }) {
  return <span className={cn("whitespace-nowrap rounded px-1.5 py-0.5 text-[10px] font-semibold", STATUT[statut].cls)}>{STATUT[statut].label}</span>;
}

/** Barre de consommation : budget à date en repère, réalisé en remplissage. */
function Jauge({ realise, budget, budgetADate, nature }: { realise: number; budget: number; budgetADate: number; nature: "CHARGE" | "PRODUIT" }) {
  if (budget <= 0) return <span className="text-xs text-muted-foreground">—</span>;
  const pct = Math.max(0, realise / budget);
  const repere = Math.min(1, budgetADate / budget);
  const couleur =
    nature === "CHARGE"
      ? pct > 1 ? "bg-destructive" : realise > budgetADate * 1.1 ? "bg-warning" : "bg-primary"
      : realise < budgetADate * 0.9 ? "bg-warning" : "bg-success";
  return (
    <div className="flex items-center gap-2" title={`${Math.round(pct * 100)} % du budget annuel`}>
      <div className="relative h-2 w-24 overflow-hidden rounded-full bg-muted">
        <div className={cn("h-full", couleur)} style={{ width: `${Math.min(100, pct * 100)}%` }} />
        <div className="absolute top-0 h-full w-px bg-foreground/60" style={{ left: `${repere * 100}%` }} />
      </div>
      <span className="w-10 text-right font-mono text-[11px] tabular-nums">{Math.round(pct * 100)} %</span>
    </div>
  );
}

type LigneEdition = { rubrique: string; montant: string };

export function BudgetView({ axeId, exercice, canManage }: { axeId: string; exercice: string; canManage: boolean }) {
  const [data, setData] = useState<BudgetResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [sectionId, setSectionId] = useState<string>("");
  const [edition, setEdition] = useState<LigneEdition[] | null>(null);
  const [saving, setSaving] = useState(false);
  const [initOpen, setInitOpen] = useState(false);

  const load = useCallback(async () => {
    if (!axeId || !exercice) return;
    setLoading(true);
    try {
      const res = await api.get<BudgetResponse>(`/analytique/budget?axeId=${encodeURIComponent(axeId)}&exercice=${exercice}`);
      setData(res);
      setSectionId((cur) => (res.sections.some((s) => s.id === cur) ? cur : res.sections[0]?.id ?? ""));
    } catch (err) {
      toast.error(errMsg(err, "Impossible de charger le budget"));
    } finally {
      setLoading(false);
    }
  }, [axeId, exercice]);

  useEffect(() => {
    setEdition(null);
    load();
  }, [load]);

  const sectionsById = useMemo(() => Object.fromEntries((data?.sections ?? []).map((s) => [s.id, s])), [data]);
  const controle = data?.controle;
  const courant = controle?.sections.find((s) => s.sectionId === sectionId);

  function commencerEdition() {
    setEdition(
      (courant?.lignes ?? [])
        .filter((l) => l.budget > 0 || l.realise !== 0)
        .map((l) => ({ rubrique: l.rubrique, montant: l.budget > 0 ? String(l.budget) : "" }))
    );
  }

  async function enregistrer() {
    if (!edition) return;
    setSaving(true);
    try {
      await api.put("/analytique/budget", {
        sectionId,
        exercice: Number(exercice),
        lignes: edition
          .filter((l) => l.rubrique)
          .map((l) => ({ rubrique: l.rubrique, montant: Math.max(0, Math.round(Number(l.montant.replace(/\s/g, "")) || 0)) })),
      });
      toast.success(`Budget ${sectionsById[sectionId]?.code ?? ""} ${exercice} enregistré`);
      setEdition(null);
      await load();
    } catch (err) {
      toast.error(errMsg(err, "Enregistrement impossible"));
    } finally {
      setSaving(false);
    }
  }

  if (loading && !data) {
    return (
      <div className="flex items-center justify-center gap-2 py-12 text-muted-foreground">
        <Loader2 className="h-5 w-5 animate-spin" />
      </div>
    );
  }
  if (!data || !controle) return null;
  if (data.sections.length === 0) {
    return <p className="rounded-lg border border-dashed bg-card p-8 text-center text-sm text-muted-foreground">Cet axe n&apos;a pas de section active.</p>;
  }

  const rubriquesDispo = Object.keys(RUBRIQUES_SYSCOHADA).filter((r) => !edition?.some((l) => l.rubrique === r));

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <p className="text-muted-foreground">
          <Target className="mr-1 inline h-3.5 w-3.5" />
          Budget à date au {data.dateArrete.split("-").reverse().join("/")} : <strong className="text-foreground">{Math.round(data.prorata * 100)} %</strong> de
          l&apos;exercice écoulé (répartition linéaire). Réalisé = écritures validées.
        </p>
        {canManage && (
          <Button variant="outline" size="sm" className="ml-auto" onClick={() => setInitOpen(true)}>
            <Sparkles className="h-3.5 w-3.5" /> Préparer depuis N-1
          </Button>
        )}
      </div>

      {/* Alertes */}
      {controle.alertes.length > 0 && (
        <div className="rounded-lg border border-warning/40 bg-warning/5 p-4">
          <p className="mb-2 flex items-center gap-2 text-sm font-semibold">
            <AlertTriangle className="h-4 w-4 text-warning" />
            {controle.alertes.length} alerte{controle.alertes.length > 1 ? "s" : ""} budgétaire{controle.alertes.length > 1 ? "s" : ""}
          </p>
          <ul className="space-y-1.5">
            {controle.alertes.map((a) => (
              <li key={`${a.sectionId}-${a.rubrique}`}>
                <button className="flex w-full items-start gap-2 text-left text-sm hover:underline" onClick={() => setSectionId(a.sectionId)}>
                  {a.statut === "DEPASSE" ? (
                    <AlertOctagon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-destructive" />
                  ) : (
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warning" />
                  )}
                  <span>
                    <span className="font-mono font-semibold">{sectionsById[a.sectionId]?.code}</span> · {a.rubrique} {a.libelle} — {a.message}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {!data.aBudget && (
        <div className="rounded-lg border border-dashed bg-card p-6 text-center shadow-paper">
          <Target className="mx-auto h-8 w-8 text-muted-foreground" />
          <p className="mt-2 font-medium">Aucun budget pour {exercice}</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
            {canManage
              ? "Préparez-le à partir du réalisé ou du budget de l'année précédente, ou saisissez-le section par section."
              : "Le gérant ou le cabinet peut saisir le budget de chaque section."}
          </p>
        </div>
      )}

      {/* Synthèse par section */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {controle.sections.map((s) => {
          const info = sectionsById[s.sectionId];
          return (
            <button
              key={s.sectionId}
              onClick={() => {
                setSectionId(s.sectionId);
                setEdition(null);
              }}
              className={cn(
                "rounded-lg border bg-card p-4 text-left shadow-paper transition-colors hover:border-primary/50",
                s.sectionId === sectionId && "border-primary ring-1 ring-primary/30"
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <p className="font-mono text-[11px] uppercase tracking-widest text-muted-foreground">{info?.code}</p>
                {s.charges.budget + s.produits.budget > 0 ? <Badge statut={s.statut} /> : <span className="text-[10px] text-muted-foreground">Sans budget</span>}
              </div>
              <p className="truncate text-xs text-muted-foreground">{info?.libelle}</p>
              <p className="mt-2 text-xs text-muted-foreground">Résultat réalisé / budget à date</p>
              <p className={cn("font-display text-lg font-semibold tabular-nums", s.resultat.realise < s.resultat.budgetADate ? "text-warning" : "text-foreground")}>
                {formatAmount(s.resultat.realise)}
                <span className="text-xs font-normal text-muted-foreground"> / {formatAmount(s.resultat.budgetADate)}</span>
              </p>
              <div className="mt-2 space-y-1 text-[11px] text-muted-foreground">
                <div className="flex items-center justify-between gap-2">
                  <span>Charges</span>
                  <Jauge nature="CHARGE" realise={s.charges.realise} budget={s.charges.budget} budgetADate={s.charges.budgetADate} />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span>Produits</span>
                  <Jauge nature="PRODUIT" realise={s.produits.realise} budget={s.produits.budget} budgetADate={s.produits.budgetADate} />
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Détail de la section */}
      {courant && (
        <div className="rounded-lg border bg-card shadow-paper">
          <div className="flex flex-wrap items-center gap-2 border-b px-4 py-3">
            <h3 className="font-medium">
              <span className="font-mono">{sectionsById[courant.sectionId]?.code}</span> — {sectionsById[courant.sectionId]?.libelle} · budget {exercice}
            </h3>
            {canManage &&
              (edition ? (
                <div className="ml-auto flex gap-2">
                  <Button variant="ghost" size="sm" onClick={() => setEdition(null)} disabled={saving}>
                    <X className="h-3.5 w-3.5" /> Annuler
                  </Button>
                  <Button size="sm" onClick={enregistrer} disabled={saving}>
                    {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />} Enregistrer
                  </Button>
                </div>
              ) : (
                <Button variant="outline" size="sm" className="ml-auto" onClick={commencerEdition}>
                  <Pencil className="h-3.5 w-3.5" /> Modifier le budget
                </Button>
              ))}
          </div>

          {edition ? (
            <div className="space-y-2 p-4">
              {edition.length === 0 && <p className="text-sm text-muted-foreground">Ajoutez les rubriques à budgéter.</p>}
              {edition.map((l, i) => (
                <div key={l.rubrique} className="flex items-center gap-2">
                  <span className="w-72 truncate text-sm">
                    <span className="font-mono text-xs text-muted-foreground">{l.rubrique}</span> {RUBRIQUES_SYSCOHADA[l.rubrique]}
                  </span>
                  <Input
                    aria-label={`Budget ${l.rubrique}`}
                    inputMode="numeric"
                    placeholder="0"
                    value={l.montant}
                    onChange={(e) => setEdition(edition.map((x, j) => (j === i ? { ...x, montant: e.target.value.replace(/[^\d]/g, "") } : x)))}
                    className="h-9 w-44 text-right font-mono"
                  />
                  <span className="text-xs text-muted-foreground">FCFA / an</span>
                  <Button variant="ghost" size="icon" aria-label={`Retirer ${l.rubrique}`} onClick={() => setEdition(edition.filter((_, j) => j !== i))}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              ))}
              <div className="flex items-center gap-2 pt-2">
                <Plus className="h-3.5 w-3.5 text-muted-foreground" />
                <select
                  aria-label="Ajouter une rubrique"
                  value=""
                  onChange={(e) => e.target.value && setEdition([...edition, { rubrique: e.target.value, montant: "" }])}
                  className="h-9 rounded-md border bg-background px-2 text-sm"
                >
                  <option value="">Ajouter une rubrique…</option>
                  {rubriquesDispo.map((r) => (
                    <option key={r} value={r}>
                      {r} — {RUBRIQUES_SYSCOHADA[r]}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          ) : courant.lignes.length === 0 ? (
            <p className="p-6 text-center text-sm text-muted-foreground">Ni budget ni réalisé sur cette section.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] border-collapse text-sm">
                <thead>
                  <tr className="border-b bg-muted/50 text-xs">
                    <th className="px-3 py-2 text-left font-medium">Rubrique</th>
                    <th className="px-3 py-2 text-right font-medium">Budget annuel</th>
                    <th className="px-3 py-2 text-right font-medium">Budget à date</th>
                    <th className="px-3 py-2 text-right font-medium">Réalisé</th>
                    <th className="px-3 py-2 text-right font-medium">Écart à date</th>
                    <th className="px-3 py-2 text-left font-medium">Consommation</th>
                    <th className="px-3 py-2 text-left font-medium">Statut</th>
                  </tr>
                </thead>
                <tbody>
                  {courant.lignes.map((l) => {
                    // Écart défavorable : charge au-dessus du budget à date, produit en dessous
                    const defavorable = l.nature === "CHARGE" ? l.ecart > 0 : l.ecart < 0;
                    return (
                      <tr key={l.rubrique} className="border-b">
                        <td className="px-3 py-2">
                          <span className="font-mono text-xs text-muted-foreground">{l.rubrique}</span> {l.libelle}
                          <span className="ml-1 text-[10px] text-muted-foreground">({l.nature === "CHARGE" ? "charge" : "produit"})</span>
                        </td>
                        <td className="px-3 py-2 text-right font-mono text-xs tabular-nums">{l.budget ? formatAmount(l.budget) : "—"}</td>
                        <td className="px-3 py-2 text-right font-mono text-xs tabular-nums text-muted-foreground">{l.budget ? formatAmount(l.budgetADate) : "—"}</td>
                        <td className="px-3 py-2 text-right font-mono text-xs tabular-nums">{formatAmount(l.realise)}</td>
                        <td className={cn("px-3 py-2 text-right font-mono text-xs tabular-nums", l.budget && defavorable ? "text-destructive" : "text-success")}>
                          {l.budget ? `${l.ecart > 0 ? "+" : ""}${formatAmount(l.ecart)}` : "—"}
                        </td>
                        <td className="px-3 py-2">
                          <Jauge nature={l.nature} realise={l.realise} budget={l.budget} budgetADate={l.budgetADate} />
                        </td>
                        <td className="px-3 py-2">
                          <Badge statut={l.statut} />
                        </td>
                      </tr>
                    );
                  })}
                  {(["produits", "charges", "resultat"] as const).map((k) => {
                    const v = courant[k];
                    return (
                      <tr key={k} className="border-b bg-muted/40 font-semibold last:border-0">
                        <td className="px-3 py-2">{k === "produits" ? "Total produits" : k === "charges" ? "Total charges" : "Résultat"}</td>
                        <td className="px-3 py-2 text-right font-mono text-xs tabular-nums">{formatAmount(v.budget)}</td>
                        <td className="px-3 py-2 text-right font-mono text-xs tabular-nums">{formatAmount(v.budgetADate)}</td>
                        <td className="px-3 py-2 text-right font-mono text-xs tabular-nums">{formatAmount(v.realise)}</td>
                        <td className="px-3 py-2 text-right font-mono text-xs tabular-nums">
                          {v.realise - v.budgetADate > 0 ? "+" : ""}
                          {formatAmount(v.realise - v.budgetADate)}
                        </td>
                        <td colSpan={2} />
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {canManage && (
        <InitialiserDialog
          open={initOpen}
          onOpenChange={setInitOpen}
          axeId={axeId}
          exercice={Number(exercice)}
          onDone={load}
        />
      )}
    </section>
  );
}

function InitialiserDialog({
  open, onOpenChange, axeId, exercice, onDone,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  axeId: string;
  exercice: number;
  onDone: () => void;
}) {
  const [source, setSource] = useState<"REALISE" | "BUDGET">("REALISE");
  const [depuis, setDepuis] = useState(exercice - 1);
  const [majoration, setMajoration] = useState("5");
  const [ecraser, setEcraser] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) setDepuis(exercice - 1);
  }, [open, exercice]);

  async function go() {
    setBusy(true);
    try {
      const res = await api.post<{ sectionsInitialisees: number; sectionsIgnorees: number; sansDonnees: number }>(
        "/analytique/budget/initialiser",
        { axeId, exercice, source, depuis, majoration: Number(majoration.replace(",", ".")) || 0, ecraser }
      );
      const parts = [`${res.sectionsInitialisees} section(s) budgétée(s)`];
      if (res.sectionsIgnorees) parts.push(`${res.sectionsIgnorees} déjà budgétée(s), conservée(s)`);
      if (res.sansDonnees) parts.push(`${res.sansDonnees} sans données en ${depuis}`);
      toast.success(parts.join(" · "));
      onOpenChange(false);
      onDone();
    } catch (err) {
      toast.error(errMsg(err, "Préparation impossible"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Préparer le budget {exercice}</DialogTitle>
          <DialogDescription>
            Propose un budget pour chaque section de l&apos;axe, que vous pourrez ensuite ajuster. Montants arrondis au millier.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3 text-sm">
          <label className="flex items-center justify-between gap-3">
            <span>À partir du</span>
            <select value={source} onChange={(e) => setSource(e.target.value as "REALISE" | "BUDGET")} className="h-9 rounded-md border bg-background px-2">
              <option value="REALISE">réalisé</option>
              <option value="BUDGET">budget</option>
            </select>
          </label>
          <label className="flex items-center justify-between gap-3">
            <span>de l&apos;exercice</span>
            <Input type="number" value={depuis} onChange={(e) => setDepuis(Number(e.target.value))} className="h-9 w-28 text-right font-mono" />
          </label>
          <label className="flex items-center justify-between gap-3">
            <span>Majoration (%)</span>
            <Input inputMode="decimal" value={majoration} onChange={(e) => setMajoration(e.target.value)} className="h-9 w-28 text-right font-mono" />
          </label>
          <label className="flex items-center gap-2 text-muted-foreground">
            <input type="checkbox" checked={ecraser} onChange={(e) => setEcraser(e.target.checked)} className="h-4 w-4" />
            Remplacer les budgets {exercice} déjà saisis
          </label>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={busy}>
            Annuler
          </Button>
          <Button onClick={go} disabled={busy}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />} Préparer
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
