"use client";

import { useState, useEffect, useCallback } from "react";
import { Badge } from "@/components/ui/badge";
import { formatFcfa, formatDate } from "@/lib/utils";
import Link from "next/link";
import {
  TrendingUp, TrendingDown, AlertTriangle, CalendarClock,
  BookOpen, Receipt, CheckCircle2, Clock, Loader2, RefreshCw, PlusCircle, Sparkles
} from "lucide-react";
import { api } from "@/lib/api-client";
import { useAuth } from "@/lib/auth-context";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { AdminDashboard } from "@/components/admin/admin-dashboard";

type DashboardStatsResponse = {
  chiffreAffaires: number;
  totalCharges: number;
  resultatNet: number;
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

const OBLIGATIONS_TOGO = [
  { label: "Déclaration TVA (OTR M-1)", date: "15 du mois", status: "warning", icon: Receipt },
  { label: "Acompte IS / IMF Trimestriel", date: "31 mars / 30 juin", status: "ok", icon: CalendarClock },
  { label: "Déclaration & Paiement CNSS", date: "15 du mois", status: "ok", icon: CheckCircle2 },
];

const STATUS_BADGE: Record<string, React.ReactNode> = {
  urgent:  <Badge variant="destructive">Urgent</Badge>,
  warning: <Badge variant="warning">À venir</Badge>,
  ok:      <Badge variant="success">Planifié</Badge>,
};

export default function DashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState<DashboardStatsResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const isSuperAdmin = user?.role === "ADMIN_SYS" || user?.isSuperAdmin;

  const fetchStats = useCallback(async () => {
    if (isSuperAdmin) return;
    setLoading(true);
    try {
      const res = await api.get<DashboardStatsResponse>("/accounting/dashboard-stats");
      setData(res);
    } catch {
      // Garder les stats par défaut en cas d'absence de session ou offline
    } finally {
      setLoading(false);
    }
  }, [isSuperAdmin]);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  // SuperAdmin → vue plateforme dédiée (après les hooks, jamais avant)
  if (isSuperAdmin) return <AdminDashboard />;

  const ca = data?.chiffreAffaires ?? 0;
  const charges = data?.totalCharges ?? 0;
  const tva = data?.tvaADeclarer ?? 0;
  const totalEcritures = data?.totalEcrituresCount ?? 0;
  const entries = data?.recentEntries ?? [];

  // Couleurs d'accent : tokens sémantiques (suivent les modes Papier / Encre)
  const kpis = [
    {
      label: "Chiffre d'affaires",
      value: formatFcfa(ca),
      change: ca > 0 ? "Comptes 70x mouvementés" : "Aucun produit saisi",
      up: ca > 0,
      icon: TrendingUp,
      accent: "primary",
    },
    {
      label: "Charges d'exploitation",
      value: formatFcfa(charges),
      change: charges > 0 ? "Comptes 60x mouvementés" : "Aucune charge saisie",
      up: false,
      icon: TrendingDown,
      accent: "destructive",
    },
    {
      label: "TVA nette à déclarer",
      value: formatFcfa(tva),
      change: (data?.tvaDeductible ?? 0) > 0 ? `TVA déd. : ${formatFcfa(data?.tvaDeductible ?? 0)}` : "TVA Togo (18 %)",
      up: true,
      icon: Receipt,
      accent: "info",
    },
    {
      label: "Écritures enregistrées",
      value: `${totalEcritures} ${totalEcritures > 1 ? "écritures" : "écriture"}`,
      change: totalEcritures > 0 ? "SYSCOHADA actif" : "Aucune écriture",
      up: totalEcritures > 0,
      icon: totalEcritures > 0 ? CheckCircle2 : AlertTriangle,
      accent: "warning",
    },
  ] as const;

  const ACCENT: Record<(typeof kpis)[number]["accent"], { border: string; text: string; chip: string }> = {
    primary: { border: "border-t-primary", text: "text-primary", chip: "bg-primary/10 text-primary" },
    destructive: { border: "border-t-destructive", text: "text-destructive", chip: "bg-destructive/10 text-destructive" },
    info: { border: "border-t-info", text: "text-info", chip: "bg-info/10 text-info" },
    warning: { border: "border-t-warning", text: "text-warning", chip: "bg-warning/10 text-warning" },
  };

  const firstName = user?.name?.split(" ")[0];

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
            Situation comptable et fiscale au{" "}
            <span className="num text-foreground">{formatDate(new Date())}</span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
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
              <div className="num mt-3 text-2xl font-semibold tracking-tight text-foreground">
                {loading && !data ? (
                  <span className="inline-block h-7 w-32 animate-pulse rounded bg-muted" aria-label="Chargement" />
                ) : (
                  stat.value
                )}
              </div>
              <p className={cn("mt-1.5 text-xs", stat.up ? "text-success" : "text-muted-foreground")}>
                {stat.change}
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

      {/* ── Panneaux ── */}
      <div className="grid gap-6 lg:grid-cols-5">
        {/* Obligations fiscales */}
        <section className="overflow-hidden rounded-lg border bg-card shadow-paper lg:col-span-2">
          <header className="flex items-center gap-2 bg-sidebar px-5 py-3 text-sidebar-foreground">
            <CalendarClock className="h-4 w-4 text-sidebar-primary" />
            <h3 className="font-mono text-[11px] uppercase tracking-widest">Échéances fiscales (OTR / CNSS)</h3>
          </header>
          <ul className="divide-y divide-border/70 px-5 py-2">
            {OBLIGATIONS_TOGO.map((ob, i) => {
              const Icon = ob.icon;
              return (
                <li key={i} className="flex items-center gap-3 py-3">
                  <span className="ledger-line-num">{String(i + 1).padStart(3, "0")}</span>
                  <Icon className="h-4 w-4 shrink-0 text-muted-foreground" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-foreground">{ob.label}</p>
                    <p className="num text-xs text-muted-foreground">{ob.date}</p>
                  </div>
                  {STATUS_BADGE[ob.status]}
                </li>
              );
            })}
          </ul>
          <div className="border-t px-5 py-3">
            <Link href="/calendrier" className="text-xs font-medium text-primary hover:underline">
              Voir le calendrier complet →
            </Link>
          </div>
        </section>

        {/* Dernières écritures réelles */}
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
            ) : entries.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-2 py-10 text-center">
                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-muted">
                  <Clock className="h-6 w-6 text-muted-foreground" />
                </span>
                <p className="text-sm font-medium text-foreground">Aucune écriture enregistrée</p>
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
