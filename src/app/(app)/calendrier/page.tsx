"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import Link from "next/link";
import type { Route } from "next";
import { toast } from "sonner";
import {
  CalendarDays, AlertTriangle, Clock, CheckCircle2, RefreshCw, ArrowUpRight, Loader2, Undo2, Scale,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { api, ApiException } from "@/lib/api-client";
import { cn } from "@/lib/utils";

type StatutEcheance = "DEPASSEE" | "URGENTE" | "A_VENIR" | "PLANIFIEE" | "TRANSMISE" | "A_PARAMETRER";

type Echeance = {
  key: string;
  ruleKey: string;
  label: string;
  dueDate: string;
  freq: string;
  legalRef: string;
  joursRestants: number;
  statut: StatutEcheance;
};

type EcheancesResponse = { today: string; regime: string; echeances: Echeance[] };

const STATUT_BADGE: Record<StatutEcheance, { label: string; variant: "destructive" | "warning" | "info" | "success" | "outline" | "secondary" }> = {
  DEPASSEE:     { label: "Dépassée",     variant: "destructive" },
  URGENTE:      { label: "Urgente",      variant: "warning" },
  A_VENIR:      { label: "À venir",      variant: "info" },
  PLANIFIEE:    { label: "Planifiée",    variant: "outline" },
  TRANSMISE:    { label: "Transmise",    variant: "success" },
  A_PARAMETRER: { label: "À paramétrer", variant: "secondary" },
};

const REGIME_LABEL: Record<string, string> = {
  REEL_NORMAL: "Réel normal",
  RSI: "Régime simplifié (RSI)",
  TPU: "Taxe professionnelle unique (TPU)",
};

/** Page de l'application où traiter chaque type d'échéance. */
const TRAITER: Record<string, { href: string; label: string }> = {
  TVA:      { href: "/fiscal/tva", label: "TVA" },
  IRPP_SAL: { href: "/fiscal/irpp", label: "IRPP" },
  CNSS:     { href: "/fiscal/irpp", label: "Paie" },
  DAS:      { href: "/fiscal/irpp", label: "Paie" },
  PATENTE:  { href: "/fiscal/patente", label: "Patente" },
  LIASSE:   { href: "/comptabilite/etats-financiers", label: "États financiers" },
  IS_ACC1:  { href: "/fiscal/is", label: "IS" },
  IS_ACC2:  { href: "/fiscal/is", label: "IS" },
  TPU_FR:   { href: "/parametres/parametres-fiscaux", label: "Paramètres" },
  CUSTOM:   { href: "/fiscal/declarations", label: "Déclarations" },
};

const DATE_LONG = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const MONTH_TITLE = new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" });

function delaiLabel(jours: number): string {
  if (jours === 0) return "aujourd'hui";
  if (jours === 1) return "demain";
  if (jours > 1) return `dans ${jours} jours`;
  return jours === -1 ? "dépassée d'1 jour" : `dépassée de ${-jours} jours`;
}

type Filtre = "a_traiter" | "toutes" | "transmises";

export default function CalendrierPage() {
  const [data, setData] = useState<EcheancesResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filtre, setFiltre] = useState<Filtre>("a_traiter");
  const [pending, setPending] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await api.get<EcheancesResponse>("/fiscal/echeances"));
    } catch (err) {
      setError(
        err instanceof ApiException && err.status === 401
          ? "Votre session a expiré. Reconnectez-vous pour afficher l'échéancier."
          : "Impossible de charger l'échéancier. Vérifiez votre connexion puis réessayez."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function toggleTransmise(e: Echeance) {
    const transmise = e.statut !== "TRANSMISE";
    setPending(e.key);
    try {
      await api.post("/fiscal/echeances", { key: e.key, transmise });
      toast.success(transmise ? "Échéance marquée comme transmise" : "Marquage annulé");
      await load();
    } catch (err) {
      toast.error(
        err instanceof ApiException && err.status === 403
          ? "Votre rôle ne permet pas de modifier l'échéancier"
          : "Modification impossible — réessayez"
      );
    } finally {
      setPending(null);
    }
  }

  const all = data?.echeances ?? [];

  const stats = useMemo(() => {
    const ouvertes = all.filter((e) => e.statut !== "TRANSMISE" && e.statut !== "A_PARAMETRER");
    return {
      depassees: ouvertes.filter((e) => e.statut === "DEPASSEE").length,
      sous7j: ouvertes.filter((e) => e.statut === "URGENTE").length,
      prochaine: ouvertes.find((e) => e.joursRestants >= 0) ?? null,
    };
  }, [all]);

  const visibles = useMemo(() => {
    if (filtre === "transmises") return all.filter((e) => e.statut === "TRANSMISE");
    if (filtre === "a_traiter") return all.filter((e) => e.statut !== "TRANSMISE" && e.joursRestants <= 90);
    return all;
  }, [all, filtre]);

  const groupes = useMemo(() => {
    const map = new Map<string, Echeance[]>();
    for (const e of visibles) {
      const k = e.dueDate.slice(0, 7);
      map.set(k, [...(map.get(k) ?? []), e]);
    }
    return Array.from(map.entries());
  }, [visibles]);

  const filtres: Array<{ id: Filtre; label: string }> = [
    { id: "a_traiter", label: "À traiter (90 jours)" },
    { id: "toutes", label: "Tout l'échéancier" },
    { id: "transmises", label: "Transmises" },
  ];

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* ── En-tête ── */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="eyebrow">OTR · CNSS · CGI Togo</p>
          <h2 className="page-title mt-2 flex items-center gap-2 text-2xl sm:text-3xl">
            <CalendarDays className="h-6 w-6 text-primary" />
            Calendrier fiscal
          </h2>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Échéances calculées selon le régime du dossier
            {data && <> · <span className="text-foreground">{REGIME_LABEL[data.regime] ?? data.regime}</span></>}
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={load} disabled={loading}>
          <RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} />
          Actualiser
        </Button>
      </div>

      {error && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
            <p className="text-sm text-foreground">{error}</p>
          </div>
          <Button size="sm" variant="outline" onClick={load} disabled={loading}>
            <RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} />
            Réessayer
          </Button>
        </div>
      )}

      {/* ── Synthèse ── */}
      <div className="grid gap-4 sm:grid-cols-3">
        <SummaryCard
          label="Dépassées non transmises"
          icon={AlertTriangle}
          accent={stats.depassees > 0 ? "destructive" : "success"}
          value={data ? String(stats.depassees) : "—"}
          note={data ? (stats.depassees > 0 ? "Sur les 60 derniers jours" : "Aucun retard") : ""}
          loading={loading && !data}
        />
        <SummaryCard
          label="À déposer sous 7 jours"
          icon={Clock}
          accent={stats.sous7j > 0 ? "warning" : "info"}
          value={data ? String(stats.sous7j) : "—"}
          note={data ? (stats.sous7j > 1 ? "déclarations" : "déclaration") : ""}
          loading={loading && !data}
        />
        <SummaryCard
          label="Prochaine échéance"
          icon={Scale}
          accent="primary"
          value={stats.prochaine ? DATE_LONG.format(new Date(`${stats.prochaine.dueDate}T00:00:00Z`)) : data ? "Aucune" : "—"}
          note={stats.prochaine ? `${stats.prochaine.label} · ${delaiLabel(stats.prochaine.joursRestants)}` : ""}
          loading={loading && !data}
          small
        />
      </div>

      {/* ── Filtres ── */}
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filtrer les échéances">
        {filtres.map((f) => (
          <button
            key={f.id}
            role="tab"
            aria-selected={filtre === f.id}
            onClick={() => setFiltre(f.id)}
            className={cn(
              "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
              filtre === f.id
                ? "border-primary bg-primary text-primary-foreground"
                : "bg-card text-muted-foreground hover:text-foreground"
            )}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* ── Échéancier par mois ── */}
      {loading && !data ? (
        <div className="flex items-center justify-center gap-2 py-16 text-muted-foreground">
          <Loader2 className="h-5 w-5 animate-spin" />
          <span className="font-mono text-xs">Chargement…</span>
        </div>
      ) : data && groupes.length === 0 ? (
        <div className="rounded-lg border bg-card py-12 text-center shadow-paper">
          <CheckCircle2 className="mx-auto h-8 w-8 text-success" />
          <p className="mt-2 text-sm font-medium text-foreground">
            {filtre === "transmises" ? "Aucune échéance marquée comme transmise" : "Rien à traiter pour le moment"}
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {groupes.map(([mois, items]) => (
            <section key={mois} className="overflow-hidden rounded-lg border bg-card shadow-paper">
              <header className="flex items-center justify-between bg-sidebar px-5 py-2.5 text-sidebar-foreground">
                <h3 className="font-mono text-[11px] uppercase tracking-widest">
                  {MONTH_TITLE.format(new Date(`${mois}-01T00:00:00Z`))}
                </h3>
                <span className="font-mono text-[11px] text-sidebar-muted">
                  {items.length} {items.length > 1 ? "échéances" : "échéance"}
                </span>
              </header>
              <ul className="divide-y divide-border/70">
                {items.map((e) => {
                  const b = STATUT_BADGE[e.statut];
                  const t = TRAITER[e.ruleKey] ?? TRAITER.CUSTOM;
                  return (
                    <li key={e.key} className="flex flex-col gap-3 px-5 py-3.5 sm:flex-row sm:items-center">
                      <div className="w-24 shrink-0">
                        <p className="num text-sm font-semibold text-foreground">
                          {DATE_LONG.format(new Date(`${e.dueDate}T00:00:00Z`)).replace(/ \d{4}$/, "")}
                        </p>
                        {e.statut !== "TRANSMISE" && (
                          <p
                            className={cn(
                              "text-[11px]",
                              e.statut === "DEPASSEE" ? "text-destructive" : e.statut === "URGENTE" ? "text-warning" : "text-muted-foreground"
                            )}
                          >
                            {delaiLabel(e.joursRestants)}
                          </p>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium leading-snug text-foreground">{e.label}</p>
                        {e.legalRef && <p className="mt-0.5 text-[11px] text-muted-foreground">{e.legalRef}</p>}
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <Badge variant={b.variant}>{b.label}</Badge>
                        {e.statut !== "A_PARAMETRER" && (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-8 text-xs"
                            onClick={() => toggleTransmise(e)}
                            disabled={pending === e.key}
                          >
                            {pending === e.key ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : e.statut === "TRANSMISE" ? (
                              <Undo2 className="h-3.5 w-3.5" />
                            ) : (
                              <CheckCircle2 className="h-3.5 w-3.5" />
                            )}
                            {e.statut === "TRANSMISE" ? "Annuler" : "Transmise"}
                          </Button>
                        )}
                        <Button asChild variant="outline" size="sm" className="h-8 text-xs">
                          <Link href={t.href as Route}>
                            {t.label}
                            <ArrowUpRight className="h-3 w-3" />
                          </Link>
                        </Button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}

      <p className="text-[11px] text-muted-foreground">
        Dates légales issues du référentiel fiscal FiscLens, hors reports pour week-ends et jours fériés.
        Marquez une échéance « transmise » une fois la déclaration déposée auprès de l&apos;OTR ou de la CNSS.
      </p>
    </div>
  );
}

const ACCENT = {
  primary:     { border: "border-t-primary",     chip: "bg-primary/10 text-primary" },
  success:     { border: "border-t-success",     chip: "bg-success/10 text-success" },
  destructive: { border: "border-t-destructive", chip: "bg-destructive/10 text-destructive" },
  info:        { border: "border-t-info",        chip: "bg-info/10 text-info" },
  warning:     { border: "border-t-warning",     chip: "bg-warning/10 text-warning" },
} as const;

function SummaryCard(props: {
  label: string;
  value: string;
  note: string;
  icon: React.ComponentType<{ className?: string }>;
  accent: keyof typeof ACCENT;
  loading: boolean;
  small?: boolean;
}) {
  const Icon = props.icon;
  const a = ACCENT[props.accent];
  return (
    <div className={cn("rounded-lg border border-t-[3px] bg-card p-5 shadow-paper", a.border)}>
      <div className="flex items-start justify-between gap-3">
        <p className="eyebrow leading-tight">{props.label}</p>
        <span className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-md", a.chip)}>
          <Icon className="h-4 w-4" />
        </span>
      </div>
      <div className={cn("num mt-3 font-semibold tracking-tight text-foreground", props.small ? "text-lg" : "text-2xl")}>
        {props.loading ? <span className="inline-block h-7 w-28 animate-pulse rounded bg-muted" /> : props.value}
      </div>
      <p className="mt-1.5 line-clamp-2 min-h-[1rem] text-xs text-muted-foreground">{props.note}</p>
    </div>
  );
}
