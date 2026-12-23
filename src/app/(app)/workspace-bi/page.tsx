"use client";

/**
 * Workspace BI & Data Analyse — FiscLens Togo
 * Analyse opérationnelle, Prévisions prédictives, Rentabilité, Zones géographiques & Moteur IA
 */

import React, { useState, useEffect, useCallback, useRef } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import {
  Upload,
  BarChart3,
  TrendingUp,
  Target,
  Zap,
  MapPin,
  Sparkles,
  RefreshCw,
  FileSpreadsheet,
  AlertTriangle,
  CheckCircle2,
  ShieldCheck,
  ArrowUpRight,
  Building2,
  DollarSign,
  Users,
  Brain,
  Info,
  TrendingDown,
  Lightbulb,
  Trash2,
  FileText,
  Database,
  Landmark,
} from "lucide-react";

// Charts
import { CaTrendChart } from "@/components/bi/charts/ca-trend-chart";
import { MarginBarChart } from "@/components/bi/charts/margin-bar-chart";
import { ForecastChart } from "@/components/bi/charts/forecast-chart";
import { HealthScoreGauge } from "@/components/bi/charts/health-score-gauge";
import { CategoryPieChart } from "@/components/bi/charts/category-pie-chart";
import { formatFcfaSmart } from "@/lib/format-money";
import { RapportIntegreView } from "@/components/bi/rapport-integre-view";
import { ClientsAnalyseView } from "@/components/bi/clients-analyse-view";
import { DossierBancaireView } from "@/components/bi/dossier-bancaire-view";

// ─── Utilitaires ──────────────────────────────────────────────────────────────

const formatCFA = (val: number | undefined | null) => {
  return formatFcfaSmart(val);
};

/** Montant ou « — » quand la donnée n'existe pas (jamais 0 par défaut). */
const formatCFAouTiret = (val: number | undefined | null) =>
  val === undefined || val === null || !Number.isFinite(val) ? "—" : formatFcfaSmart(val);

const insightIcon = (type: string) => {
  switch (type) {
    case "warning": return <AlertTriangle className="h-3.5 w-3.5 text-warning shrink-0" />;
    case "opportunity": return <Lightbulb className="h-3.5 w-3.5 text-info shrink-0" />;
    case "success": return <CheckCircle2 className="h-3.5 w-3.5 text-success shrink-0" />;
    default: return <Info className="h-3.5 w-3.5 text-info shrink-0" />;
  }
};

const insightClasses = (type: string) => {
  switch (type) {
    case "warning": return "bg-warning/10 border-warning/30 text-warning";
    case "opportunity": return "bg-info/10 border-info/30 text-info";
    case "success": return "bg-success/10 border-success/30 text-success";
    default: return "bg-info/10 border-info/30 text-info";
  }
};

const priorityBadge = (priority: string) => {
  const map: Record<string, string> = {
    high: "bg-destructive/15 text-destructive",
    medium: "bg-warning/15 text-warning",
    low: "bg-muted text-muted-foreground",
  };
  const labels: Record<string, string> = { high: "Urgent", medium: "Moyen", low: "Info" };
  return (
    <span className={`text-[9px] font-semibold px-1.5 py-0.5 rounded-full ${map[priority] ?? map.low}`}>
      {labels[priority] ?? priority}
    </span>
  );
};

// ─── Composant Principal ─────────────────────────────────────────────────────

export default function WorkspaceBIPage() {
  const [activeTab, setActiveTab] = useState("overview");
  const [isLoading, setIsLoading] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [importProgress, setImportProgress] = useState<string | null>(null);

  const [overviewData, setOverviewData] = useState<any>(null);
  const [profitabilityData, setProfitabilityData] = useState<any>(null);
  const [forecastData, setForecastData] = useState<any>(null);
  const [salesData, setSalesData] = useState<any>(null);
  const [aiData, setAiData] = useState<any>(null);

  // Sélecteur de période pour la courbe CA/Achats (données réelles uniquement)
  const [caPeriod, setCaPeriod] = useState<string>("all");
  const [customFrom, setCustomFrom] = useState<string>("");
  const [customTo, setCustomTo] = useState<string>("");
  const [trendCA, setTrendCA] = useState<any[]>([]);

  const [simPriceChange, setSimPriceChange] = useState(0);
  const [simVolumeChange, setSimVolumeChange] = useState(0);

  // ── Helper fetch sécurisé : injecte le token + tenant de l'utilisateur connecté ──
  // SÉCURITÉ CRITIQUE : tous les appels BI DOIVENT passer par biFetch() pour
  // garantir que chaque requête est strictement isolée au tenant de la session.
  const biFetch = useCallback((url: string, init: RequestInit = {}): Promise<Response> => {
    const token = typeof window !== "undefined" ? localStorage.getItem("fl_token") : null;
    const tenantId = typeof window !== "undefined" ? localStorage.getItem("fl_tenant_id") : null;
    const extraHeaders: Record<string, string> = {};
    if (token) extraHeaders["Authorization"] = `Bearer ${token}`;
    if (tenantId) extraHeaders["x-tenant-id"] = tenantId;
    return fetch(url, {
      ...init,
      headers: {
        ...(init.headers || {}),
        ...extraHeaders,
      },
    });
  }, []);

  // ── Chargement des données ─────────────────────────────────────────────────
  const fetchTrend = useCallback(async (period: string, from?: string, to?: string) => {
    try {
      const params = new URLSearchParams({ period });
      if (period === "custom" && from && to) {
        params.set("from", from);
        params.set("to", to);
      }
      const r = await biFetch(`/api/v1/bi/dashboard/trend?${params.toString()}`);
      const json = r.ok ? await r.json() : null;
      if (json?.data?.trendCA) setTrendCA(json.data.trendCA);
    } catch {
      // Silencieux : la carte affiche "Aucune donnée disponible" par défaut
    }
  }, [biFetch]);

  useEffect(() => {
    if (caPeriod === "custom" && (!customFrom || !customTo)) return;
    fetchTrend(caPeriod, customFrom, customTo);
  }, [caPeriod, customFrom, customTo, fetchTrend]);

  const fetchTabMetrics = useCallback(async (tab: string) => {
    setIsLoading(true);
    try {
      const fetches: Promise<void>[] = [];

      if (tab === "overview" || tab === "all") {
        fetches.push(
          biFetch("/api/v1/bi/dashboard/overview")
            .then((r) => r.ok ? r.json() : null)
            .then((json) => json && setOverviewData(json.data))
        );
        // Exécution de l'IA en tâche de fond non bloquante
        biFetch("/api/v1/bi/dashboard/ai-analysis")
          .then((r) => r.ok ? r.json() : null)
          .then((json) => json && setAiData(json.data))
          .catch(() => { });
      }
      if (tab === "profitability" || tab === "all") {
        fetches.push(
          biFetch("/api/v1/bi/dashboard/profitability")
            .then((r) => r.ok ? r.json() : null)
            .then((json) => json && setProfitabilityData(json.data))
        );
      }
      if (tab === "forecast" || tab === "all") {
        fetches.push(
          biFetch("/api/v1/bi/dashboard/forecast")
            .then((r) => r.ok ? r.json() : null)
            .then((json) => json && setForecastData(json.data))
        );
      }
      if (tab === "zones" || tab === "all") {
        fetches.push(
          biFetch("/api/v1/bi/dashboard/sales")
            .then((r) => r.ok ? r.json() : null)
            .then((json) => json && setSalesData(json.data))
        );
      }
      if (tab === "ai" || tab === "all") {
        fetches.push(
          biFetch("/api/v1/bi/dashboard/ai-analysis")
            .then((r) => r.ok ? r.json() : null)
            .then((json) => json && setAiData(json.data))
        );
      }

      await Promise.allSettled(fetches);
    } catch (err) {
      console.error("Erreur chargement données BI:", err);
    } finally {
      setIsLoading(false);
    }
  }, [biFetch]);

  useEffect(() => {
    fetchTabMetrics(activeTab);
  }, [activeTab, fetchTabMetrics]);

  // ── Import Excel Unifié via FormData (sans Vercel Blob) ───────────────────
  async function handleUnifiedFileImport(file: File) {
    if (!file) return;
    const isExcel = file.name.endsWith(".xlsx") || file.name.endsWith(".xls");
    if (!isExcel) {
      toast.error("Format invalide : veuillez sélectionner un fichier Excel (.xlsx ou .xls)");
      return;
    }

    setIsImporting(true);
    const sizeMo = (file.size / 1024 / 1024).toFixed(2);
    setImportProgress(`📖 Lecture de ${file.name} (${sizeMo} Mo)...`);

    const t0 = Date.now();
    try {
      setImportProgress(`📤 Envoi du fichier (${sizeMo} Mo) au serveur...`);
      const t1 = Date.now();

      // ✅ Import direct via FormData — plus de dépendance @vercel/blob
      const formData = new FormData();
      formData.append("file", file);

      const res = await biFetch("/api/v1/bi/import/unified", {
        method: "POST",
        body: formData,
      });

      const tServer = ((Date.now() - t1) / 1000).toFixed(1);
      setImportProgress(`⚙️ Traitement serveur terminé (${tServer}s)...`);

      const data = await res.json();
      if (!res.ok) throw new Error(data.message || data.error || "Échec de l'import");

      const tTotal = ((Date.now() - t0) / 1000).toFixed(1);
      toast.success(`Import réussi en ${tTotal}s`, { description: data.message });
      setImportProgress(`✅ Import réussi en ${tTotal}s — ${data.message}`);
      await fetchTabMetrics("all");
      setTimeout(() => {
        setImportProgress(null);
      }, 5000);
    } catch (error) {
      const msg = error instanceof Error ? error.message : "Erreur lors de l'import";
      const tTotal = ((Date.now() - t0) / 1000).toFixed(1);
      toast.error(`Échec après ${tTotal}s : ${msg}`);
      setImportProgress(`❌ Échec après ${tTotal}s : ${msg}`);
    } finally {
      setIsImporting(false);
    }
  }

  // ── Réinitialisation des données BI ────────────────────────────────────────
  async function handleResetBI() {
    if (!window.confirm("Réinitialiser toutes les données BI (ventes, achats, clients, produits) ? Cette action est irréversible.")) return;
    setIsResetting(true);
    try {
      const res = await biFetch("/api/v1/bi/reset", { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erreur réinitialisation");
      toast.success(`Données réinitialisées — ${data.deleted.sales} ventes, ${data.deleted.clients} clients supprimés.`);
      await fetchTabMetrics("all");
    } catch (error) {
      const msg = error instanceof Error ? error.message : "Erreur";
      toast.error(msg);
    } finally {
      setIsResetting(false);
    }
  }

  // ── Données pour les charts ────────────────────────────────────────────────
  const caTrendData = trendCA;

  const now = new Date();
  const MOIS_LONGS = ["Janvier", "Février", "Mars", "Avril", "Mai", "Juin", "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"];
  const caPeriodYears = [now.getFullYear(), now.getFullYear() - 1];
  const caPeriodMonths = Array.from({ length: 3 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    return { key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`, label: MOIS_LONGS[d.getMonth()] };
  });

  // Seuls les produits dont le coût d'achat est renseigné ont une marge significative.
  const marginChartData =
    profitabilityData?.productMargins
      ?.filter((p: any) => p.margin !== null && p.margin !== undefined)
      .map((p: any) => ({
        name: p.productName ?? p.productCode,
        marge: p.margin,
        margePercent: p.marginPercent ?? 0,
        ca: p.ca ?? 0,
      })) ?? [];

  const forecastChartData =
    forecastData?.caForecast?.projections?.map((p: any) => {
      const val = p.projectedCA ?? p.value ?? 0;
      return {
        date: p.date ?? "",
        projectedCA: val,
        lowerBound: p.lowerBound ?? val,
        upperBound: p.upperBound ?? val,
      };
    }) ?? [];

  const rawCategories =
    profitabilityData?.categoryProfitability ??
    profitabilityData?.profitabilityByCategory ??
    [];

  const categoryChartData = rawCategories.map((c: any) => ({
    category: c.category || "Général",
    ca: c.ca ?? 0,
    margePercent: c.margePercent ?? 0,
  }));

  // ── Téléchargement du Classeur Complet Tout-en-un ──────────────────────────
  async function handleDownloadMasterWorkbook() {
    try {
      const XLSX = await import("xlsx");
      const {
        TEST_VENTES_BI_1MOIS,
        TEST_ACHATS_BI_1MOIS,
        TEST_PRODUITS_1MOIS,
        TEST_CLIENTS_1MOIS,
        TEST_ECRITURES_1MOIS,
        FICHE_SOCIETE,
      } = await import("@/lib/fiscal/test-dataset");

      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(TEST_VENTES_BI_1MOIS), "Ventes");
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(TEST_ACHATS_BI_1MOIS), "Achats");
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(TEST_PRODUITS_1MOIS), "Produits");
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(TEST_CLIENTS_1MOIS), "Clients");
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(TEST_ECRITURES_1MOIS), "Ecritures_Comptables");
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(FICHE_SOCIETE), "Fiche_Societe");
      XLSX.writeFile(wb, "FiscLens_Modele_Activite.xlsx");
      toast.success("Modèle de classeur Excel téléchargé avec succès !");
    } catch (err: any) {
      console.error("Erreur téléchargement classeur:", err);
      toast.error("Erreur lors de la génération du fichier Excel");
    }
  }

  // ── Rendu ──────────────────────────────────────────────────────────────────
  return (
    <div className="space-y-6 pb-12">
      {/* ─── En-tête ─── */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between border-b pb-5">
        <div>
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-lg bg-success/10 text-success">
              <BarChart3 className="h-6 w-6" />
            </div>
            <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-foreground">
              Workspace BI & Data Analyse
            </h1>
            <Badge
              variant="outline"
              className="ml-2 border-success text-success bg-success/10 text-[11px] flex items-center gap-1 font-mono"
            >
              <Database className="h-3 w-3 text-success" /> Moteur SQL Backend
            </Badge>
          </div>
          <p className="text-sm md:text-base text-muted-foreground mt-1">
            Analysez vos données opérationnelles, générez des prévisions et prenez des décisions éclairées
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            onClick={() => setActiveTab("rapport-integre")}
            className="bg-sidebar hover:bg-sidebar/90 text-white flex items-center gap-1.5 text-xs font-semibold shadow-sm cursor-pointer"
          >
            <FileText className="h-3.5 w-3.5" />
            <span>Rapport 360° Dirigeant</span>
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => fetchTabMetrics(activeTab)}
            disabled={isLoading}
            className="flex items-center gap-1.5 text-xs"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? "animate-spin" : ""}`} />
            Actualiser
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls"
            className="hidden"
            onChange={(e) => {
              if (e.target.files?.[0]) {
                handleUnifiedFileImport(e.target.files[0]);
                e.target.value = "";
              }
            }}
          />
          <Button
            size="sm"
            onClick={() => fileInputRef.current?.click()}
            disabled={isImporting}
            className="bg-sidebar hover:bg-sidebar/90 text-white flex items-center gap-1.5 text-xs font-semibold cursor-pointer shadow-xs"
          >
            {isImporting ? (
              <RefreshCw className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Upload className="h-3.5 w-3.5" />
            )}
            {isImporting ? "Importation en cours..." : "Importer Excel"}
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={handleResetBI}
            disabled={isResetting || isImporting}
            className="flex items-center gap-1.5 text-xs font-semibold border-destructive/30 text-destructive hover:bg-destructive/10 cursor-pointer"
            title="Supprimer toutes les données BI et repartir de zéro"
          >
            {isResetting ? (
              <RefreshCw className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Trash2 className="h-3.5 w-3.5" />
            )}
            {isResetting ? "Réinitialisation..." : "Réinitialiser"}
          </Button>
        </div>
      </div>

      {/* ─── Onglets ─── */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full space-y-6">
        <TabsList className="grid w-full grid-cols-2 sm:grid-cols-3 lg:grid-cols-9 h-auto p-1 bg-muted/60 rounded-xl">
          <TabsTrigger value="rapport-integre" className="flex items-center gap-2 py-2.5 text-xs font-semibold text-success dark:text-emerald-400">
            <FileText className="h-4 w-4" /><span>Rapport 360°</span>
          </TabsTrigger>
          <TabsTrigger value="dossier-bancaire" className="flex items-center gap-2 py-2.5 text-xs font-medium">
            <Landmark className="h-4 w-4" /><span>Dossier bancaire</span>
          </TabsTrigger>
          <TabsTrigger value="overview" className="flex items-center gap-2 py-2.5 text-xs font-medium">
            <BarChart3 className="h-4 w-4" /><span>Vue d&apos;ensemble</span>
          </TabsTrigger>
          <TabsTrigger value="profitability" className="flex items-center gap-2 py-2.5 text-xs font-medium">
            <Target className="h-4 w-4" /><span>Rentabilité</span>
          </TabsTrigger>
          <TabsTrigger value="forecast" className="flex items-center gap-2 py-2.5 text-xs font-medium">
            <TrendingUp className="h-4 w-4" /><span>Prévisions</span>
          </TabsTrigger>
          <TabsTrigger value="zones" className="flex items-center gap-2 py-2.5 text-xs font-medium">
            <MapPin className="h-4 w-4" /><span>Zones Géo</span>
          </TabsTrigger>
          <TabsTrigger value="clients" className="flex items-center gap-2 py-2.5 text-xs font-medium">
            <Users className="h-4 w-4" /><span>Clients</span>
          </TabsTrigger>
          <TabsTrigger
            value="ai"
            className="flex items-center gap-2 py-2.5 text-xs font-medium text-success dark:text-emerald-400"
          >
            <Sparkles className="h-4 w-4" /><span>Analyse IA</span>
          </TabsTrigger>
          <TabsTrigger value="import" className="flex items-center gap-2 py-2.5 text-xs font-medium">
            <FileSpreadsheet className="h-4 w-4" /><span>Données</span>
          </TabsTrigger>
        </TabsList>

        {/* ─── 1. VUE D'ENSEMBLE ─── */}
        <TabsContent value="overview" className="space-y-6">
          {/* Bannière Intégrité SQL & Réconciliation */}
          {overviewData?.sqlIntegrity && (
            <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl border border-success/30 bg-success/10 text-xs shadow-xs">
              <div className="flex flex-wrap items-center gap-2 text-success font-medium">
                <span className="flex items-center gap-1 text-success font-semibold">
                  <Database className="h-4 w-4 text-success" />
                  Données du module Ventes :
                </span>
                <span className="font-mono font-bold text-success">
                  {overviewData.sqlIntegrity.salesCount.toLocaleString()} lignes de ventes
                </span>
                <span className="text-success">•</span>
                <span className="font-mono text-success">
                  {overviewData.sqlIntegrity.productsCount} articles
                </span>
                <span className="text-success">•</span>
                <span className="font-mono text-success">
                  {overviewData.sqlIntegrity.clientsCount} clients
                </span>
              </div>
              <div className="text-[11px] text-success/80">
                Ventes et achats saisis ou importés — distincts des écritures comptables
              </div>
            </div>
          )}

          {/* KPI Cards */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card className="border shadow-sm">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-xs font-medium text-muted-foreground uppercase">
                  Chiffre d&apos;Affaires
                </CardTitle>
                <DollarSign className="h-4 w-4 text-success" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold font-mono text-foreground">
                  {formatCFA(overviewData?.ca)}
                </div>
                <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
                  Total HT des ventes enregistrées
                </p>
              </CardContent>
            </Card>

            <Card className="border shadow-sm">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-xs font-medium text-muted-foreground uppercase">
                  Marge Brute
                </CardTitle>
                <Target className="h-4 w-4 text-info" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold font-mono text-foreground">
                  {formatCFAouTiret(overviewData?.margeBrute)}
                </div>
                {overviewData?.margePercent !== null && overviewData?.margePercent !== undefined && (
                  <Badge variant="secondary" className="bg-info/10 text-info text-[10px] font-mono mt-1">
                    {overviewData.margePercent.toLocaleString("fr-FR")} % du CA
                  </Badge>
                )}
                <p className="text-xs text-muted-foreground mt-1">
                  {overviewData?.sourceMarge === "COUT_ARTICLES_VENDUS"
                    ? "CA − coût d'achat des articles vendus"
                    : overviewData?.sourceMarge === "ACHATS_ENREGISTRES"
                    ? "CA − achats enregistrés (hors variation de stock)"
                    : "Non calculable : coûts d'achat des articles non renseignés"}
                </p>
              </CardContent>
            </Card>

            <Card className="border shadow-sm">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-xs font-medium text-muted-foreground uppercase">
                  Clients Actifs
                </CardTitle>
                <Users className="h-4 w-4 text-purple-600 dark:text-purple-300" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold font-mono text-foreground">
                  {overviewData?.clientsActifs ?? 0}
                </div>
                <p className="text-xs text-muted-foreground mt-1">Clients distincts ayant au moins une vente</p>
              </CardContent>
            </Card>

            <Card className="border shadow-sm">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-xs font-medium text-muted-foreground uppercase">
                  Trésorerie
                </CardTitle>
                <ShieldCheck className="h-4 w-4 text-warning" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold font-mono text-foreground">
                  {formatCFAouTiret(overviewData?.trésorerie)}
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  {overviewData?.trésorerie === null
                    ? "Aucune écriture de banque ou de caisse validée"
                    : "Solde des comptes 51 à 58 (écritures validées)"}
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Chart CA Trend */}
          <Card>
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle className="text-base font-semibold flex items-center gap-2">
                  <TrendingUp className="h-4 w-4 text-success" />
                  Évolution du CA & Achats
                </CardTitle>
                <CardDescription>Basé sur vos ventes et achats réels enregistrés</CardDescription>
              </div>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <select
                  value={caPeriod}
                  onChange={(e) => setCaPeriod(e.target.value)}
                  className="p-2 rounded-md border border-input bg-card text-foreground text-xs"
                >
                  <option value="7d">7 derniers jours</option>
                  <option value="28d">28 derniers jours</option>
                  <option value="90d">90 derniers jours</option>
                  <option value="365d">365 derniers jours</option>
                  <option value="all">Depuis toujours</option>
                  {caPeriodYears.map((y) => (
                    <option key={`year:${y}`} value={`year:${y}`}>{y}</option>
                  ))}
                  {caPeriodMonths.map((m) => (
                    <option key={`month:${m.key}`} value={`month:${m.key}`}>{m.label}</option>
                  ))}
                  <option value="custom">Période personnalisée</option>
                </select>
                {caPeriod === "custom" && (
                  <div className="flex items-center gap-2">
                    <input
                      type="date"
                      value={customFrom}
                      onChange={(e) => setCustomFrom(e.target.value)}
                      className="p-2 rounded-md border border-input bg-card text-foreground text-xs"
                    />
                    <span className="text-xs text-muted-foreground">→</span>
                    <input
                      type="date"
                      value={customTo}
                      onChange={(e) => setCustomTo(e.target.value)}
                      className="p-2 rounded-md border border-input bg-card text-foreground text-xs"
                    />
                  </div>
                )}
              </div>
            </CardHeader>
            <CardContent>
              <CaTrendChart data={caTrendData} height={240} />
            </CardContent>
          </Card>

          {/* Actions rapides */}
          <div className="grid gap-6 md:grid-cols-2">
            {/* Synthèse Flash IA */}
            {(() => {
              const isNegative =
                typeof overviewData?.margeBrute === "number" && overviewData.margeBrute < 0;

              const defaultSummary = isNegative
                ? `Marge brute négative (${overviewData?.margePercent ?? "N/A"} %) : les coûts d'achat enregistrés dépassent le chiffre d'affaires.`
                : "Analyse en cours de chargement ou indisponible.";

              return (
                <Card className={isNegative ? "border-warning/30 bg-warning/10" : ""}>
                  <CardHeader>
                    <CardTitle className="text-base font-semibold flex items-center gap-2">
                      <Sparkles className={`h-4 w-4 ${isNegative ? "text-warning" : "text-success"}`} /> Synthèse automatique
                    </CardTitle>
                    <CardDescription>Règles d&apos;analyse appliquées à vos ventes enregistrées</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div
                      className={`rounded-lg p-3.5 text-xs leading-relaxed border ${isNegative
                          ? "bg-warning/10 border-warning/30 text-warning font-medium"
                          : "bg-success/10 border-success/30 text-success"
                        }`}
                    >
                      {aiData?.summary ?? defaultSummary}
                    </div>
                  </CardContent>
                </Card>
              );
            })()}

            <Card>
              <CardHeader>
                <CardTitle className="text-base font-semibold flex items-center gap-2">
                  <Zap className="h-4 w-4 text-warning" /> Actions Rapides
                </CardTitle>
                <CardDescription>Optimisations recommandées par le système</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2.5">
                <button
                  onClick={() => setActiveTab("profitability")}
                  className="w-full text-left p-2.5 rounded-lg border hover:bg-muted/50 transition flex items-center justify-between text-xs"
                >
                  <span className="font-medium">Explorer la rentabilité par produit</span>
                  <ArrowUpRight className="h-4 w-4 text-muted-foreground" />
                </button>
                <button
                  onClick={() => setActiveTab("forecast")}
                  className="w-full text-left p-2.5 rounded-lg border hover:bg-muted/50 transition flex items-center justify-between text-xs"
                >
                  <span className="font-medium">Tester une simulation de prix / volume</span>
                  <ArrowUpRight className="h-4 w-4 text-muted-foreground" />
                </button>
                <button
                  onClick={() => setActiveTab("ai")}
                  className="w-full text-left p-2.5 rounded-lg border border-success/30 bg-success/10 hover:bg-success/15 transition flex items-center justify-between text-xs text-success"
                >
                  <span className="font-semibold">Consulter l&apos;analyse détaillée</span>
                  <Sparkles className="h-4 w-4 text-success" />
                </button>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* ─── 2. RENTABILITÉ ─── */}
        <TabsContent value="profitability" className="space-y-6">
          <div className="grid gap-6 md:grid-cols-3">
            {/* Seuil de rentabilité */}
            {(() => {
              const be = profitabilityData?.breakEvenAnalysis;
              const taux: number | null = be?.contributionMarginPercent ?? null;
              const MESSAGES: Record<string, string> = {
                SANS_VENTES: "Aucune vente sur les 12 derniers mois.",
                COUT_INCONNU: "Coûts d'achat non renseignés (articles ou achats) : marge contributive non calculable.",
                CHARGES_FIXES_INCONNUES:
                  "Aucune charge de structure comptabilisée (comptes 62 à 68) sur les 12 derniers mois : seuil non calculable.",
                MARGE_NEGATIVE: "Marge contributive négative : chaque vente coûte plus qu'elle ne rapporte, le seuil n'est pas atteignable.",
              };
              return (
                <Card className="md:col-span-1">
                  <CardHeader>
                    <CardTitle className="text-base font-semibold">Seuil de rentabilité</CardTitle>
                    <CardDescription>Sur les 12 derniers mois</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4 text-xs">
                    <div className="p-3 bg-muted/40 rounded-lg space-y-2">
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">CA des ventes (12 mois) :</span>
                        <span className="font-mono font-semibold">{be ? formatCFA(be.caDouzeMois) : "—"}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Charges de structure (comptes 62–68) :</span>
                        <span className="font-mono font-semibold">{formatCFAouTiret(be?.chargesFixes)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Taux de marge contributive :</span>
                        <span className={`font-mono font-semibold ${taux !== null && taux < 0 ? "text-destructive" : ""}`}>
                          {taux === null ? "—" : `${taux.toLocaleString("fr-FR")} %`}
                        </span>
                      </div>
                      <div className="flex justify-between border-t pt-2 text-foreground font-bold">
                        <span>Seuil de rentabilité :</span>
                        <span className={`font-mono ${be?.atteint === false ? "text-destructive" : be?.atteint ? "text-success" : ""}`}>
                          {formatCFAouTiret(be?.breakEvenPoint)}
                        </span>
                      </div>
                    </div>
                    {be?.raison === "OK" ? (
                      <p className="text-[11px] text-muted-foreground leading-normal">
                        CA annuel nécessaire pour couvrir les charges de structure comptabilisées.{" "}
                        {be.atteint ? "Il est atteint sur les 12 derniers mois." : "Il n'est pas atteint sur les 12 derniers mois."}
                        {be.sourceCout === "ACHATS_ENREGISTRES" && " Coûts : achats enregistrés (hors variation de stock)."}
                      </p>
                    ) : be?.raison ? (
                      <p className={`text-[11px] leading-normal ${be.raison === "MARGE_NEGATIVE" ? "text-destructive font-medium" : "text-muted-foreground"}`}>
                        {MESSAGES[be.raison]}
                      </p>
                    ) : null}
                  </CardContent>
                </Card>
              );
            })()}

            {/* Marges par produit — BarChart */}
            <Card className="md:col-span-2">
              <CardHeader>
                <CardTitle className="text-base font-semibold">Produits par marge brute</CardTitle>
                <CardDescription>
                  CA − coût d&apos;achat des articles vendus
                  {profitabilityData?.produitsSansCout > 0 &&
                    ` — ${profitabilityData.produitsSansCout} produit(s) exclu(s) faute de coût d'achat renseigné`}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <MarginBarChart data={marginChartData} height={280} />
              </CardContent>
            </Card>
          </div>

          {/* Répartition catégories — PieChart */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base font-semibold">Répartition du CA par Catégorie</CardTitle>
              <CardDescription>Part de chaque famille de produit dans le chiffre d&apos;affaires</CardDescription>
            </CardHeader>
            <CardContent className="flex justify-center">
              <CategoryPieChart data={categoryChartData} height={260} />
            </CardContent>
          </Card>
        </TabsContent>

        {/* ─── 3. PRÉVISIONS & SIMULATION ─── */}
        <TabsContent value="forecast" className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-3">
            {/* Chart prévisions */}
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle className="text-base font-semibold flex items-center gap-2">
                  <TrendingUp className="h-4 w-4 text-success" /> Projections CA 30 jours
                </CardTitle>
                <CardDescription>
                  Moyenne glissante des ventes des 28 derniers jours, fourchette à 95 % de la variabilité observée
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="p-4 rounded-xl border bg-muted/20">
                    <p className="text-xs text-muted-foreground uppercase font-medium">
                      CA Prévu (30 prochains jours)
                    </p>
                    <p className="text-2xl font-bold font-mono text-foreground mt-1">
                      {forecastData?.caForecast?.projections?.length
                        ? formatCFA(
                            forecastData.caForecast.projections.reduce(
                              (acc: number, p: any) => acc + (p.projectedCA ?? p.value ?? 0),
                              0
                            )
                          )
                        : "—"}
                    </p>
                    <p className="text-[11px] text-muted-foreground mt-1">
                      {forecastData?.caForecast?.insuffisant
                        ? `Historique insuffisant (${forecastData.caForecast.joursActifs ?? 0} jour(s) de ventes sur 90, 7 minimum)`
                        : forecastData?.caForecast?.mape !== null && forecastData?.caForecast?.mape !== undefined
                        ? `Erreur moyenne mesurée sur les 14 derniers jours : ${forecastData.caForecast.mape.toLocaleString("fr-FR")} %`
                        : "Erreur de prévision non mesurable"}
                    </p>
                  </div>
                  <div className="p-4 rounded-xl border bg-muted/20">
                    <p className="text-xs text-muted-foreground uppercase font-medium">
                      {forecastData?.treasuryForecast?.soldeInitial === null
                        ? "Variation de trésorerie (90 j)"
                        : "Trésorerie projetée (90 j)"}
                    </p>
                    <p className="text-2xl font-bold font-mono text-foreground mt-1">
                      {formatCFAouTiret(forecastData?.treasuryForecast?.projections?.slice(-1)[0]?.projectedBalance)}
                    </p>
                    <p className="text-[11px] text-muted-foreground mt-1">
                      {!forecastData?.treasuryForecast?.projections?.length
                        ? "Aucune vente ni achat sur les 90 derniers jours"
                        : forecastData.treasuryForecast.soldeInitial === null
                        ? "Flux ventes − achats TTC projetés ; aucun solde bancaire comptabilisé comme point de départ"
                        : `Départ : solde réel des comptes 5x (${formatCFA(forecastData.treasuryForecast.soldeInitial)}) + flux ventes − achats TTC`}
                    </p>
                  </div>
                </div>

                <ForecastChart
                  data={forecastChartData}
                  height={260}
                  mape={forecastData?.caForecast?.mape}
                />
              </CardContent>
            </Card>

            {/* Simulateur What-If */}
            <Card className="border-success/30">
              <CardHeader>
                <CardTitle className="text-base font-semibold flex items-center gap-2">
                  <Target className="h-4 w-4 text-success" /> Simulateur What-If
                </CardTitle>
                <CardDescription>
                  Impact d&apos;une variation de prix et de volume sur le CA et la marge de toutes les ventes enregistrées
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4 text-xs">
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <Label>Variation de Prix (%)</Label>
                    <span className="font-mono font-bold text-success">
                      {simPriceChange > 0 ? `+${simPriceChange}` : simPriceChange}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min="-20"
                    max="30"
                    value={simPriceChange}
                    onChange={(e) => setSimPriceChange(Number(e.target.value))}
                    className="w-full accent-emerald-700 cursor-pointer"
                  />
                </div>

                <div className="space-y-2">
                  <div className="flex justify-between">
                    <Label>Variation de Volume (%)</Label>
                    <span className="font-mono font-bold text-success">
                      {simVolumeChange > 0 ? `+${simVolumeChange}` : simVolumeChange}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min="-30"
                    max="50"
                    value={simVolumeChange}
                    onChange={(e) => setSimVolumeChange(Number(e.target.value))}
                    className="w-full accent-emerald-700 cursor-pointer"
                  />
                </div>

                {(() => {
                  const base = forecastData?.simulation as { ca: number; cout: number | null } | undefined;
                  if (!base || !(base.ca > 0)) {
                    return <p className="text-muted-foreground">Aucune vente enregistrée : simulation impossible.</p>;
                  }
                  const fv = 1 + simVolumeChange / 100;
                  const nouveauCA = base.ca * (1 + simPriceChange / 100) * fv;
                  const deltaCA = nouveauCA - base.ca;
                  const deltaMarge = base.cout === null ? null : nouveauCA - base.cout * fv - (base.ca - base.cout);
                  return (
                    <div className="p-3.5 bg-muted/40 rounded-xl border space-y-2">
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Variation du CA :</span>
                        <span className={`font-mono font-bold ${deltaCA >= 0 ? "text-success" : "text-destructive"}`}>
                          {deltaCA >= 0 ? "+" : ""}{formatCFA(deltaCA)}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Variation de la marge brute :</span>
                        <span className={`font-mono font-bold ${deltaMarge === null ? "" : deltaMarge >= 0 ? "text-success" : "text-destructive"}`}>
                          {deltaMarge === null ? "—" : `${deltaMarge >= 0 ? "+" : ""}${formatCFA(deltaMarge)}`}
                        </span>
                      </div>
                      <p className="text-[10px] text-muted-foreground">
                        Base : {formatCFA(base.ca)} de CA HT. Le coût d&apos;achat suit les volumes, pas les prix.
                        {deltaMarge === null && " Marge non calculable : coûts d'achat non renseignés."}
                      </p>
                    </div>
                  );
                })()}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* ─── 4. ZONES GÉOGRAPHIQUES ─── */}
        <TabsContent value="zones" className="space-y-6">
          <div className="grid gap-6 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-base font-semibold flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-success" /> Répartition par région
                </CardTitle>
                <CardDescription>
                  CA HT de toutes les ventes enregistrées, selon la zone indiquée sur la fiche client
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {salesData?.geo?.caTotal > 0 ? (
                    salesData.geo.zones.map((z: any) => {
                      const pct = Math.round(z.part);
                      const nonRenseignee = z.zone === "Non renseignée";
                      return (
                        <div key={z.zone} className="space-y-1 text-xs">
                          <div className="flex justify-between font-medium">
                            <span className={nonRenseignee ? "italic text-muted-foreground" : ""}>
                              {z.zone}
                              <span className="ml-1.5 font-normal text-muted-foreground">
                                · {z.clients} client{z.clients > 1 ? "s" : ""}
                              </span>
                            </span>
                            <span className="font-mono">
                              {formatCFA(z.ca)} ({pct}%)
                            </span>
                          </div>
                          <div className="w-full bg-muted rounded-full h-2 overflow-hidden">
                            <div
                              className={`${nonRenseignee ? "bg-muted-foreground/40" : "bg-success"} h-2 rounded-full transition-all duration-700`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <div className="p-6 text-center text-muted-foreground text-xs">
                      Aucune vente enregistrée. Importez vos ventes et la zone de chaque client
                      (colonne <code>zoneGeo</code> de <code>clients.xlsx</code>).
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base font-semibold flex items-center gap-2">
                  <Building2 className="h-4 w-4 text-info" /> Lecture de la répartition
                </CardTitle>
                <CardDescription>Constats calculés à partir de vos ventes, sans recommandation générique</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                {salesData?.geo?.constats?.length ? (
                  salesData.geo.constats.map((c: any, i: number) => (
                    <div
                      key={i}
                      className={`p-3 border rounded-lg flex gap-2 ${c.niveau === "attention" ? "bg-warning/10 border-warning/30" : "bg-muted/20"}`}
                    >
                      {c.niveau === "attention" ? (
                        <AlertTriangle className="h-3.5 w-3.5 text-warning shrink-0 mt-0.5" />
                      ) : (
                        <Info className="h-3.5 w-3.5 text-info shrink-0 mt-0.5" />
                      )}
                      <p className="text-[11px] leading-relaxed">{c.texte}</p>
                    </div>
                  ))
                ) : (
                  <div className="p-6 text-center text-muted-foreground">
                    Pas assez de données pour un constat.
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* ─── 5. ANALYSE AUTOMATIQUE ─── */}
        <TabsContent value="clients" className="space-y-6">
          <ClientsAnalyseView />
        </TabsContent>

        <TabsContent value="ai" className="space-y-6">
          <Card className="border-success/30 bg-gradient-to-br from-success/10 via-card to-success/10 shadow-sm">
            <CardHeader className="flex flex-row items-center justify-between pb-3 border-b">
              <div className="space-y-1">
                <CardTitle className="text-lg font-bold flex items-center gap-2 text-success">
                  <Sparkles className="h-5 w-5 text-success" />
                  Analyse automatique des ventes
                </CardTitle>
                <CardDescription>
                  Règles d&apos;analyse appliquées aux ventes et achats enregistrés
                  {aiData?.meta?.provider && (
                    <Badge variant="outline" className="text-[10px] ml-1">
                      <Brain className="h-3 w-3 mr-1" />
                      {aiData.meta.provider} · {aiData.meta.model}
                    </Badge>
                  )}
                  . Indice de santé indicatif, à interpréter avec votre comptable.
                </CardDescription>
              </div>

              {/* Jauge animée */}
              <HealthScoreGauge score={aiData?.healthScore ?? 0} size={130} />
            </CardHeader>

            <CardContent className="pt-5 space-y-6">
              {/* Diagnostic exécutif */}
              <div className="rounded-xl bg-card border border-success/30 p-4 shadow-sm">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-success mb-1.5 flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4 text-success" /> Synthèse
                </h3>
                <p className="text-xs text-foreground/90 leading-relaxed">
                  {aiData?.summary ?? "Chargement de l'analyse…"}
                </p>
              </div>

              {/* Alertes fiscales */}
              {aiData?.fiscalAlerts?.length > 0 && (
                <div className="rounded-xl bg-warning/10 border border-warning/30 p-4">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-warning mb-2 flex items-center gap-1.5">
                    <AlertTriangle className="h-4 w-4 text-warning" /> Points fiscaux à vérifier
                  </h3>
                  <ul className="space-y-1">
                    {aiData.fiscalAlerts.map((alert: string, i: number) => (
                      <li key={i} className="text-xs text-warning flex items-start gap-2">
                        <span className="text-warning mt-0.5">•</span> {alert}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Insights & Recommandations */}
              <div className="space-y-3">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Constats et pistes
                </h3>

                <div className="grid gap-3 md:grid-cols-2">
                  {aiData?.insights?.length ? (
                    aiData.insights.map((insight: any, i: number) => (
                      <div
                        key={i}
                        className={`p-3.5 rounded-xl border text-xs space-y-2 ${insightClasses(insight.type)}`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="flex items-center gap-1.5 font-semibold">
                            {insightIcon(insight.type)}
                            {insight.title}
                          </span>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {insight.priority && priorityBadge(insight.priority)}
                          </div>
                        </div>
                        <p className="text-[11px] leading-relaxed text-foreground/90">
                          {insight.description}
                        </p>
                        {insight.impact && (
                          <p className="text-[11px] font-semibold pt-1 border-t border-black/5 flex items-center gap-1">
                            <ArrowUpRight className="h-3 w-3" />
                            Impact : {insight.impact}
                          </p>
                        )}
                      </div>
                    ))
                  ) : (
                    <div className="col-span-2 p-8 text-center text-muted-foreground text-xs space-y-2">
                      <Brain className="h-8 w-8 mx-auto opacity-30" />
                      <p>
                        {isLoading
                          ? "Analyse en cours…"
                          : "Aucune donnée — importez vos fichiers de ventes pour générer l'analyse"}
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* Meta */}
              {aiData?.meta?.generatedAt && (
                <p className="text-[10px] text-muted-foreground text-right border-t pt-3">
                  Analyse générée le{" "}
                  {new Date(aiData.meta.generatedAt).toLocaleString("fr-FR")} · Modèle :{" "}
                  {aiData.meta.model}
                </p>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ─── 6. CHARGEMENT DES DONNÉES ─── */}
        <TabsContent value="import" className="space-y-6">
          {/* Import unique avec 1 seul bouton */}
          <Card className="p-6 bg-card border border-border shadow-sm space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b pb-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-info text-info-foreground shadow-xs">
                  <Upload size={22} />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-foreground">Importer votre classeur d&apos;activité Excel</h2>
                  <p className="text-xs text-muted-foreground">
                    Glissez votre fichier ici : analyse automatique multi-onglets (Ventes, Achats, Produits, Clients)
                  </p>
                </div>
              </div>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleDownloadMasterWorkbook}
                className="border-success text-success bg-success/10 hover:bg-success/15 flex items-center gap-1.5 text-xs font-semibold shrink-0"
              >
                <FileSpreadsheet className="h-4 w-4 text-success" />
                Télécharger le modèle Excel complet (.xlsx)
              </Button>
            </div>

            {/* Zone de téléversement unique */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setIsDragging(true);
              }}
              onDragLeave={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setIsDragging(false);
              }}
              onDrop={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setIsDragging(false);
                if (e.dataTransfer.files?.[0]) {
                  handleUnifiedFileImport(e.dataTransfer.files[0]);
                }
              }}
              onClick={() => {
                if (!isImporting) fileInputRef.current?.click();
              }}
              className={`cursor-pointer border-2 border-dashed rounded-2xl p-8 text-center transition flex flex-col items-center justify-center space-y-4 ${isDragging
                  ? "border-success bg-success/15 scale-[1.01]"
                  : "border-success/30 dark:border-emerald-800 bg-success/10 hover:bg-success/10"
                }`}
            >
              <div className="p-3 bg-success/15 rounded-full text-success">
                <FileSpreadsheet className="h-8 w-8" />
              </div>

              <div className="space-y-1 max-w-md">
                <p className="text-sm font-semibold text-foreground">
                  Sélectionnez ou déposez votre classeur Excel (.xlsx ou .xls)
                </p>
                <p className="text-xs text-muted-foreground">
                  Le système prend en charge un classeur contenant un ou plusieurs onglets (Ventes, Achats, Produits, Clients).
                </p>
              </div>

              <div className="pt-2">
                <Button
                  type="button"
                  disabled={isImporting}
                  className="bg-sidebar hover:bg-sidebar/90 text-white px-5 py-2.5 rounded-xl text-xs font-semibold shadow-sm transition flex items-center gap-2"
                >
                  {isImporting ? (
                    <RefreshCw className="h-4 w-4 animate-spin" />
                  ) : (
                    <Upload className="h-4 w-4" />
                  )}
                  {isImporting ? "Importation en cours..." : "Choisir un fichier Excel à importer"}
                </Button>
              </div>
            </div>

            {importProgress && (
              <div className="p-4 bg-info/10 rounded-xl border border-info/30 shadow-xs flex items-center gap-3">
                <RefreshCw className="h-5 w-5 animate-spin text-info shrink-0" />
                <p className="text-xs font-medium text-info">{importProgress}</p>
              </div>
            )}
          </Card>
        </TabsContent>

        {/* ─── 7. RAPPORT 360° DIRIGEANT & CONFORMITÉ ─── */}
        <TabsContent value="dossier-bancaire" className="space-y-6">
          <DossierBancaireView />
        </TabsContent>

        <TabsContent value="rapport-integre" className="space-y-6">
          <RapportIntegreView />
        </TabsContent>
      </Tabs>
    </div>
  );
}
