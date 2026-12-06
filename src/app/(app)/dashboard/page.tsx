"use client";

import { useState, useEffect, useCallback } from "react";
import { Badge } from "@/components/ui/badge";
import { formatFcfa, formatDate } from "@/lib/utils";
import Link from "next/link";
import {
  TrendingUp, Scale, Wallet, Receipt, CalendarClock, BookOpen, Clock, Loader2,
  RefreshCw, PlusCircle, Sparkles, AlertTriangle, Users, Truck, TrendingDown,
} from "lucide-react";
import { api, ApiException } from "@/lib/api-client";
import { useAuth } from "@/lib/auth-context";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { AdminDashboard } from "@/components/admin/admin-dashboard";
import { AlertesBudget } from "@/components/analytique/alertes-budget";

type StatutEcheance = "DEPASSEE" | "URGENTE" | "A_VENIR" | "PLANIFIEE" | "TRANSMISE" | "A_PARAMETRER";

type DashboardStatsResponse = {
  exercice: number;
  exercicesDisponibles: number[];
  periode: { debut: string; fin: string };
  dateArrete: string;
  regime: string;
  echeances: Array<{
    key: string;
    label: string;
    dueDate: string;
    legalRef: string;
    joursRestants: number;
    statut: StatutEcheance;
  }>;
  chiffreAffaires: number;
  totalCharges: number;
  resultatNet: number;
  tauxMargeNette: number;
  tresorerie: number;
  encoursClients: number;
  encoursFournisseurs: number;
  tvaCollectee: number;
  tvaDeductible: number;
  tvaADeclarer: number;
  creditTva: number;
  totalEcrituresCount: number;
  recentEntries: Array<{
    id: string;
    date: string;
    piece: string;
    journal: string;
    libelle: string;
    debit: number;
    credit: number;
    status: string;
  }>;
};

const STATUT_BADGE: Record<StatutEcheance, { label: string; variant: "destructive" | "warning" | "info" | "success" | "outline" | "secondary" }> = {
  DEPASSEE:     { label: "Dépassée",     variant: "destructive" },
  URGENTE:      { label: "Urgente",      variant: "warning" },
  A_VENIR:      { label: "À venir",      variant: "info" },
  PLANIFIEE:    { label: "Planifiée",    variant: "outline" },
  TRANSMISE:    { label: "Transmise",    variant: "success" },
  A_PARAMETRER: { label: "À paramétrer", variant: "secondary" },
};

const DUE_FORMAT = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

function delaiLabel(jours: number): string {
  if (jours === 0) return "aujourd'hui";
  if (jours === 1) return "demain";
  if (jours > 1) return `dans ${jours} jours`;
  return jours === -1 ? "dépassée d'1 jour" : `dépassée de ${-jours} jours`;
}

const ACCENT = {
  primary:     { border: "border-t-primary",     chip: "bg-primary/10 text-primary" },
  success:     { border: "border-t-success",     chip: "bg-success/10 text-success" },
  destructive: { border: "border-t-destructive", chip: "bg-destructive/10 text-destructive" },
  info:        { border: "border-t-info",        chip: "bg-info/10 text-info" },
  warning:     { border: "border-t-warning",     chip: "bg-warning/10 text-warning" },
} as const;

export default function DashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState<DashboardStatsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [exercice, setExercice] = useState<number | null>(null);

  const isSuperAdmin = user?.role === "ADMIN_SYS" || user?.isSuperAdmin;

  const fetchStats = useCallback(async () => {
    if (isSuperAdmin) return;
    setLoading(true);
    setError(null);
    try {
      const qs = exercice ? `?exercice=${exercice}` : "";
      const res = await api.get<DashboardStatsResponse>(`/accounting/dashboard-stats${qs}`);
      setData(res);
    } catch (err) {
      setError(
        err instanceof ApiException && err.status === 401
          ? "Votre session a expiré. Reconnectez-vous pour afficher vos chiffres."
          : "Impossible de charger les chiffres du dossier. Vérifiez votre connexion puis réessayez."
      );
    } finally {
      setLoading(false);
    }
  }, [isSuperAdmin, exercice]);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  // SuperAdmin → vue plateforme dédiée (après les hooks, jamais avant)
  if (isSuperAdmin) return <AdminDashboard />;

  const ready = !!data;
  const show = (n: number | undefined) => (ready ? formatFcfa(n ?? 0) : "—");
  const entries = data?.recentEntries ?? [];
  const echeances = data?.echeances ?? [];
  const resultat = data?.resultatNet ?? 0;
  const tresorerie = data?.tresorerie ?? 0;
  const creditTva = data?.creditTva ?? 0;

  const kpis = [
    {
      label: "Chiffre d'affaires",
      value: show(data?.chiffreAffaires),
      note: ready ? `Exercice ${data!.exercice} · comptes 70 à 79` : "",
      tone: "muted" as const,
      icon: TrendingUp,
      accent: "primary" as const,
    },
    {
      label: "Résultat net",
      value: show(resultat),
      note: ready
        ? data!.chiffreAffaires > 0
          ? `Marge nette ${data!.tauxMargeNette.toFixed(1).replace(".", ",")} %`
          : "Aucun produit sur l'exercice"
        : "",
      tone: !ready ? ("muted" as const) : resultat >= 0 ? ("good" as const) : ("bad" as const),
      icon: Scale,
      accent: resultat < 0 && ready ? ("destructive" as const) : ("success" as const),
    },
    {
      label: "Trésorerie",
      value: show(tresorerie),
      note: ready ? `Banque et caisse au ${formatDate(data!.dateArrete)}` : "",
      tone: !ready ? ("muted" as const) : tresorerie < 0 ? ("bad" as const) : ("muted" as const),
      icon: Wallet,
      accent: tresorerie < 0 && ready ? ("destructive" as const) : ("info" as const),
    },
    {
      label: creditTva > 0 ? "Crédit de TVA" : "TVA nette à reverser",
      value: show(creditTva > 0 ? creditTva : data?.tvaADeclarer),
      note: ready
        ? `Collectée ${formatFcfa(data!.tvaCollectee)} · déductible ${formatFcfa(data!.tvaDeductible)}`
        : "",
      tone: "muted" as const,
      icon: Receipt,
      accent: "warning" as const,
    },
  ];

  const secondaires = [
    { label: "Créances clients", value: show(data?.encoursClients), icon: Users, hint: "Solde des comptes 411" },
    { label: "Dettes fournisseurs", value: show(data?.encoursFournisseurs), icon: Truck, hint: "Solde des comptes 401" },
    { label: "Charges de l'exercice", value: show(data?.totalCharges), icon: TrendingDown, hint: "Comptes 60 à 69" },
  ];

  const firstName = user?.name?.split(" ")[0];
  const exercices = data?.exercicesDisponibles ?? [];

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* ── En-tête de page ── */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="eyebrow">SYSCOHADA Révisé · République Togolaise</p>
          <h2 className="page-title mt-2 text-2xl sm:text-3xl">
            {firstName ? `Bonjour, ${firstName}` : "Vue d'ensemble"}
          </h2>
          <p className="mt-1.5 text-sm text-muted-foreground">
            {ready ? (
              <>
                Exercice <span className="num text-foreground">{data!.exercice}</span> · du{" "}
                <span className="num text-foreground">{formatDate(data!.periode.debut)}</span> au{" "}
                <span className="num text-foreground">{formatDate(data!.periode.fin)}</span>
                {" "}— écritures validées · {data!.totalEcrituresCount}{" "}
                {data!.totalEcrituresCount > 1 ? "écritures" : "écriture"}
              </>
            ) : (
              <>Situation comptable et fiscale au <span className="num text-foreground">{formatDate(new Date())}</span></>
            )}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {exercices.length > 1 && (
            <label className="flex items-center gap-2 text-xs text-muted-foreground">
              <span className="font-mono uppercase tracking-widest">Exercice</span>
              <select
                value={data?.exercice ?? ""}
                onChange={(e) => setExercice(Number(e.target.value))}
                disabled={loading}
                className="h-8 rounded-md border bg-card px-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
              >
                {exercices.map((y) => (
                  <option key={y} value={y}>{y}</option>
                ))}
              </select>
            </label>
          )}
          <Button variant="outline" size="sm" onClick={fetchStats} disabled={loading}>
            <RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} />
            Actualiser
          </Button>
          <Button asChild size="sm" variant="outline">
            <Link href="/comptabilite/saisie?tab=ocr">
              <Sparkles className="h-3.5 w-3.5 text-warning" />
              Scanner une facture
            </Link>
          </Button>
          <Button asChild size="sm">
            <Link href="/comptabilite/saisie?tab=manual">
              <PlusCircle className="h-4 w-4" />
              Nouvelle écriture
            </Link>
          </Button>
        </div>
      </div>

      {/* ── Erreur de chargement ── */}
      {error && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
            <div>
              <p className="text-sm font-medium text-foreground">
                {ready ? "Les chiffres affichés ne sont peut-être plus à jour" : "Chiffres indisponibles"}
              </p>
              <p className="text-xs text-muted-foreground">{error}</p>
            </div>
          </div>
          <Button size="sm" variant="outline" onClick={fetchStats} disabled={loading}>
            <RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} />
            Réessayer
          </Button>
        </div>
      )}

      {/* ── KPI — reçus ── */}
      <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((stat) => {
          const Icon = stat.icon;
          const a = ACCENT[stat.accent];
          return (
            <div
              key={stat.label}
              className={cn(
                "relative rounded-lg border border-t-[3px] bg-card p-5 pb-6 shadow-paper transition-shadow hover:shadow-paper-lg",
                a.border
              )}
            >
              <div className="flex items-start justify-between gap-3">
                <p className="eyebrow leading-tight">{stat.label}</p>
                <span className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-md", a.chip)}>
                  <Icon className="h-4 w-4" />
                </span>
              </div>
              <div
                className={cn(
                  "num mt-3 text-2xl font-semibold tracking-tight",
                  stat.tone === "bad" ? "text-destructive" : "text-foreground"
                )}
              >
                {loading && !data ? (
                  <span className="inline-block h-7 w-32 animate-pulse rounded bg-muted" aria-label="Chargement" />
                ) : (
                  stat.value
                )}
              </div>
              <p
                className={cn(
                  "mt-1.5 min-h-[1rem] text-xs",
                  stat.tone === "good" ? "text-success" : stat.tone === "bad" ? "text-destructive" : "text-muted-foreground"
                )}
              >
                {stat.note}
              </p>
              {/* Perforation bas de reçu */}
              <div
                aria-hidden="true"
                className="absolute bottom-0 left-4 right-4 h-px bg-[repeating-linear-gradient(90deg,transparent_0,transparent_4px,hsl(var(--border))_4px,hsl(var(--border))_8px)]"
              />
            </div>
          );
        })}
      </div>

      {/* ── Indicateurs secondaires ── */}
      <div className="grid grid-cols-1 divide-y rounded-lg border bg-card shadow-paper sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        {secondaires.map((s) => {
          const Icon = s.icon;
          return (
            <div key={s.label} className="flex items-center gap-3 px-5 py-3.5" title={s.hint}>
              <Icon className="h-4 w-4 shrink-0 text-muted-foreground" />
              <div className="min-w-0">
                <p className="eyebrow leading-tight">{s.label}</p>
                <p className="num mt-0.5 text-base font-semibold text-foreground">
                  {loading && !data ? <span className="inline-block h-5 w-24 animate-pulse rounded bg-muted" /> : s.value}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      {/* ── Alertes budgétaires analytiques (si un budget est saisi) ── */}
      <AlertesBudget refreshKey={data?.dateArrete} />

      {/* ── Panneaux ── */}
      <div className="grid gap-6 lg:grid-cols-5">
        {/* Échéances fiscales réelles */}
        <section className="overflow-hidden rounded-lg border bg-card shadow-paper lg:col-span-2">
          <header className="flex items-center gap-2 bg-sidebar px-5 py-3 text-sidebar-foreground">
            <CalendarClock className="h-4 w-4 text-sidebar-primary" />
            <h3 className="font-mono text-[11px] uppercase tracking-widest">Prochaines échéances (OTR / CNSS)</h3>
          </header>
          {loading && !data ? (
            <div className="flex items-center justify-center gap-2 py-10 text-muted-foreground">
              <Loader2 className="h-5 w-5 animate-spin" />
              <span className="font-mono text-xs">Chargement…</span>
            </div>
          ) : !ready ? (
            <p className="px-5 py-8 text-center text-xs text-muted-foreground">Échéances indisponibles.</p>
          ) : echeances.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-muted-foreground">
              Aucune échéance dans les 60 prochains jours.
            </p>
          ) : (
            <ul className="divide-y divide-border/70 px-5 py-1">
              {echeances.map((ob, i) => {
                const b = STATUT_BADGE[ob.statut];
                return (
                  <li key={ob.key} className="flex items-center gap-3 py-3" title={ob.legalRef}>
                    <span className="ledger-line-num">{String(i + 1).padStart(3, "0")}</span>
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-2 text-sm font-medium leading-snug text-foreground">{ob.label}</p>
                      <p className="num text-xs text-muted-foreground">
                        {DUE_FORMAT.format(new Date(`${ob.dueDate}T00:00:00Z`))}
                        {ob.statut !== "TRANSMISE" && (
                          <span
                            className={cn(
                              "ml-1.5",
                              ob.statut === "DEPASSEE" && "text-destructive",
                              ob.statut === "URGENTE" && "text-warning"
                            )}
                          >
                            · {delaiLabel(ob.joursRestants)}
                          </span>
                        )}
                      </p>
                    </div>
                    <Badge variant={b.variant}>{b.label}</Badge>
                  </li>
                );
              })}
            </ul>
          )}
          <div className="flex flex-col gap-1 border-t px-5 py-3">
            <Link href="/calendrier" className="text-xs font-medium text-primary hover:underline">
              Voir le calendrier complet →
            </Link>
            <p className="text-[11px] text-muted-foreground">
              Dates légales selon le régime du dossier, hors reports pour jours fériés.
            </p>
          </div>
        </section>

        <section className="overflow-hidden rounded-lg border bg-card shadow-paper lg:col-span-3">
          <header className="flex items-center justify-between bg-sidebar px-5 py-3 text-sidebar-foreground">
            <div className="flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-sidebar-primary" />
              <h3 className="font-mono text-[11px] uppercase tracking-widest">Dernières écritures</h3>
            </div>
            <Link href="/comptabilite/journaux" className="text-[11px] font-mono text-sidebar-muted hover:text-sidebar-foreground hover:underline">
              Voir tout →
            </Link>
          </header>
          <div className="px-5 py-4">
            {loading && !data ? (
              <div className="flex items-center justify-center gap-2 py-10 text-muted-foreground">
                <Loader2 className="h-5 w-5 animate-spin" />
                <span className="font-mono text-xs">Chargement…</span>
              </div>
            ) : !ready ? (
              <p className="py-10 text-center text-xs text-muted-foreground">Écritures indisponibles.</p>
            ) : entries.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-2 py-10 text-center">
                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-muted">
                  <Clock className="h-6 w-6 text-muted-foreground" />
                </span>
                <p className="text-sm font-medium text-foreground">Aucune écriture sur l'exercice {data?.exercice}</p>
                <p className="max-w-xs text-xs text-muted-foreground">
                  Saisissez une première écriture ou scannez une facture pour alimenter votre grand livre.
                </p>
                <span className="margin-note mt-1 text-sm">Débit = Crédit</span>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <div className="min-w-[480px]">
                  <div className="grid grid-cols-[2.5rem_5rem_1fr_7rem_7rem] gap-2 border-b-2 border-destructive/70 pb-1.5 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                    <span className="text-destructive">#</span>
                    <span>Pièce</span>
                    <span>Libellé</span>
                    <span className="text-right text-destructive">Débit</span>
                    <span className="text-right text-success">Crédit</span>
                  </div>
                  {entries.map((e, i) => (
                    <div
                      key={e.id || i}
                      className="grid grid-cols-[2.5rem_5rem_1fr_7rem_7rem] items-center gap-2 border-b border-border/60 py-2 text-xs transition-colors hover:bg-accent/40"
                    >
                      <span className="ledger-line-num">{String(i + 1).padStart(3, "0")}</span>
                      <span className="num truncate text-[11px] font-semibold text-foreground">{e.piece}</span>
                      <span className="truncate text-foreground">{e.libelle}</span>
                      <span className="num text-right font-semibold text-destructive">
                        {e.debit > 0 ? formatFcfa(e.debit) : "—"}
                      </span>
                      <span className="num text-right font-semibold text-success">
                        {e.credit > 0 ? formatFcfa(e.credit) : "—"}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>
      </div>

      {/* ── Tampon SYSCOHADA ── */}
      <div className="flex justify-end pt-2 opacity-40">
        <div className="stamp-badge text-primary" style={{ fontSize: "0.55rem" }}>
          SYSCOHADA Révisé · OTR · CGI Togo
        </div>
      </div>
    </div>
  );
}
