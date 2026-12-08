"use client";

import { authFetch } from "@/lib/api-client";
import React, { useState, useEffect, useCallback, useMemo } from "react";
import { useAuth } from "@/lib/auth-context";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Printer,
  RefreshCw,
  FileText,
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  DollarSign,
  Scale,
  Calendar,
  Info,
  ArrowRight,
  Briefcase,
} from "lucide-react";
import { toast } from "sonner";
import { syntheseRapport360, type DashboardStatsLite, type AnomalieLite } from "@/lib/bi/rapport-360";

// ── Mise en forme ─────────────────────────────────────────────────────────────
const formatFCFA = (val: number | undefined | null) => {
  if (val === undefined || val === null || isNaN(val)) return "—";
  return `${Math.round(val).toLocaleString("fr-FR")} FCFA`;
};

const formatShortFCFA = (val: number | undefined | null) => {
  if (val === undefined || val === null || isNaN(val)) return "—";
  if (Math.abs(val) >= 1_000_000_000) return `${(val / 1_000_000_000).toFixed(2)} Mds FCFA`;
  if (Math.abs(val) >= 1_000_000) return `${(val / 1_000_000).toFixed(2)} M FCFA`;
  return `${Math.round(val).toLocaleString("fr-FR")} FCFA`;
};

const formatDate = (iso: string) => {
  const d = new Date(`${iso}T00:00:00`);
  return isNaN(d.getTime()) ? iso : d.toLocaleDateString("fr-FR", { day: "2-digit", month: "long", year: "numeric" });
};

const LIBELLE_REGIME: Record<string, string> = {
  REEL_NORMAL: "Réel normal",
  RSI: "Réel simplifié (RSI)",
  TPU: "Taxe professionnelle unique (TPU)",
};

const LIBELLE_GRAVITE: Record<string, string> = { HAUTE: "Haute", MOYENNE: "Moyenne", BASSE: "Basse" };

export function RapportIntegreView() {
  const { user, currentTenantId } = useAuth();
  const activeTenant = user?.tenants?.find((t) => t.id === currentTenantId) || user?.tenants?.[0];
  const companyName = activeTenant?.name || "Dossier sans nom";
  const [loading, setLoading] = useState(true);
  const [exercice, setExercice] = useState<number | null>(null);

  const [comptaData, setComptaData] = useState<(DashboardStatsLite & { exercicesDisponibles?: number[]; regime?: string }) | null>(null);
  const [fiscalData, setFiscalData] = useState<any>(null);
  const [anomaliesData, setAnomaliesData] = useState<AnomalieLite[]>([]);
  const [anomaliesDisponibles, setAnomaliesDisponibles] = useState(false);
  const [ventes, setVentes] = useState<{ ca: number; clientsActifs: number } | null>(null);

  const loadAllData = useCallback(async (ex: number | null) => {
    setLoading(true);
    try {
      const q = ex ? `?exercice=${ex}` : "";
      const [comptaRes, fiscalRes, anomaliesRes, biRes] = await Promise.allSettled([
        authFetch(`/api/v1/accounting/dashboard-stats${q}`).then((r) => (r.ok ? r.json() : null)),
        authFetch(`/api/v1/fiscal/revue-csp${q}`).then((r) => (r.ok ? r.json() : null)),
        authFetch("/api/v1/controle/anomalies").then((r) => (r.ok ? r.json() : null)),
        authFetch("/api/v1/bi/dashboard/overview").then((r) => (r.ok ? r.json() : null)),
      ]);

      // dashboard-stats renvoie ses champs à la racine (pas d'enveloppe « data »).
      const compta = comptaRes.status === "fulfilled" ? comptaRes.value : null;
      setComptaData(compta && typeof compta === "object" && "chiffreAffaires" in compta ? compta : null);
      if (compta?.exercice && !ex) setExercice(Number(compta.exercice));

      setFiscalData(fiscalRes.status === "fulfilled" ? fiscalRes.value?.data ?? null : null);

      const anom = anomaliesRes.status === "fulfilled" ? anomaliesRes.value : null;
      setAnomaliesDisponibles(Array.isArray(anom?.anomalies));
      setAnomaliesData(Array.isArray(anom?.anomalies) ? anom.anomalies : []);

      const bi = biRes.status === "fulfilled" ? biRes.value?.data : null;
      setVentes(bi ? { ca: Number(bi.ca) || 0, clientsActifs: Number(bi.clientsActifs) || 0 } : null);

      const echecs = [comptaRes, fiscalRes, anomaliesRes].filter((r) => r.status === "rejected" || !r.value).length;
      if (echecs > 0) toast.error("Certaines sections du rapport n'ont pas pu être chargées.");
    } catch (err) {
      console.error("Erreur lors de la compilation du rapport 360:", err);
      toast.error("Impossible de charger le rapport.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAllData(null);
  }, [loadAllData]);

  const s = useMemo(() => syntheseRapport360(comptaData, anomaliesData), [comptaData, anomaliesData]);

  const scoreCSP: number | null = fiscalData?.evaluation?.scoreGlobal ?? fiscalData?.lastSaved?.score ?? null;
  const gradeCSP: string = fiscalData?.evaluation?.grade ?? fiscalData?.lastSaved?.grade ?? "—";
  const couvertureCSP: number | null = fiscalData?.evaluation?.couverture?.pourcentage ?? null;

  const regime = comptaData?.regime ?? activeTenant?.regime;
  const echeance = s.prochaineEcheance;
  const ventesDisponibles = ventes !== null && (ventes.clientsActifs > 0 || ventes.ca > 0);

  return (
    <div className="w-full max-w-5xl mx-auto py-4 px-2 sm:px-6 space-y-8 font-sans">
      {/* ── Barre d'actions (masquée à l'impression) ── */}
      <div className="print:hidden flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-4 rounded-xl bg-muted/60 border border-border">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-lg bg-primary/20 text-primary flex items-center justify-center font-bold">
            <FileText className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-base font-bold text-foreground">Rapport 360° — Synthèse dirigeant</h1>
            <p className="text-xs text-muted-foreground">
              Calculé à partir des écritures validées, des contrôles automatiques et du calendrier fiscal
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          {comptaData?.exercicesDisponibles && comptaData.exercicesDisponibles.length > 0 && (
            <select
              aria-label="Exercice"
              value={exercice ?? ""}
              onChange={(e) => {
                const ex = Number(e.target.value);
                setExercice(ex);
                loadAllData(ex);
              }}
              className="h-8 rounded-md border border-border bg-background px-2 text-xs"
            >
              {comptaData.exercicesDisponibles.map((y) => (
                <option key={y} value={y}>
                  Exercice {y}
                </option>
              ))}
            </select>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={() => loadAllData(exercice)}
            disabled={loading}
            className="flex-1 sm:flex-none text-xs flex items-center gap-1.5"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>Actualiser</span>
          </Button>
          <Button
            size="sm"
            onClick={() => window.print()}
            className="flex-1 sm:flex-none bg-[#0B3D2E] hover:bg-[#0B3D2E]/90 text-white text-xs font-semibold flex items-center gap-1.5 shadow-sm"
          >
            <Printer className="h-4 w-4" />
            <span>Imprimer / Exporter PDF</span>
          </Button>
        </div>
      </div>

      {/* ══ DOCUMENT DU RAPPORT (zone imprimable A4) ══ */}
      <div className="bg-card text-card-foreground p-6 sm:p-10 rounded-2xl border border-border shadow-md print:border-none print:shadow-none print:p-0 space-y-8 print:space-y-6">
        {/* En-tête */}
        <div className="border-b-2 border-[#0B3D2E]/20 pb-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded bg-[#0B3D2E] text-white text-[10px] font-bold tracking-wider uppercase">
                Document de travail
              </span>
              <span className="text-xs text-muted-foreground font-mono">Référentiel SYSCOHADA révisé</span>
            </div>
            <h2 className="text-2xl font-extrabold tracking-tight text-foreground">
              Diagnostic de gestion &amp; conformité 360°
            </h2>
            <p className="text-xs text-muted-foreground">
              Document interne destiné à la direction — sans valeur officielle
            </p>
          </div>

          <div className="text-right font-mono text-xs text-muted-foreground">
            <div className="font-semibold text-foreground text-sm">{companyName}</div>
            {regime && <div>Régime : {LIBELLE_REGIME[regime] ?? regime}</div>}
            {comptaData?.exercice && (
              <div>
                Exercice {comptaData.exercice}
                {comptaData.dateArrete && ` — arrêté au ${formatDate(comptaData.dateArrete)}`}
              </div>
            )}
            <div>
              Édité le {new Date().toLocaleDateString("fr-FR")} à{" "}
              {new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}
            </div>
          </div>
        </div>

        {!loading && comptaData === null && (
          <div className="p-3.5 rounded-xl border border-destructive/30 bg-destructive/10 text-xs text-destructive flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>Les données comptables n&apos;ont pas pu être chargées : les montants ci-dessous ne sont pas disponibles.</span>
          </div>
        )}

        {/* ── 1. Synthèse ── */}
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <span className="flex h-6 w-6 rounded-full bg-[#0B3D2E] text-white text-xs font-bold items-center justify-center">1</span>
            <h3 className="text-lg font-bold text-foreground">La synthèse en 60 secondes</h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Card className="border-success/30 bg-success/10 dark:bg-emerald-950/20">
              <CardContent className="p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-success dark:text-emerald-300">Auto-diagnostic fiscal</span>
                  <Badge className="bg-success text-success-foreground text-[10px]">Grade {gradeCSP}</Badge>
                </div>
                <div className="text-3xl font-extrabold text-success dark:text-emerald-400 font-mono">
                  {scoreCSP === null ? "—" : `${scoreCSP} / 100`}
                </div>
                <p className="text-xs text-success dark:text-emerald-300/80 leading-snug">
                  {scoreCSP === null
                    ? "Diagnostic indisponible."
                    : scoreCSP >= 80
                    ? "Bon niveau sur les contrôles automatisés évalués."
                    : "Vigilance : des points sont à régulariser ou à justifier."}
                  {couvertureCSP !== null && ` Couverture : ${couvertureCSP} % des contrôles.`}
                </p>
              </CardContent>
            </Card>

            <Card className="border-info/30 bg-info/10 dark:bg-blue-950/20">
              <CardContent className="p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-info dark:text-blue-300">Résultat net comptable</span>
                  {s.aDesEcritures && (
                    <Badge className={s.resultatNet >= 0 ? "bg-info text-info-foreground text-[10px]" : "bg-destructive text-destructive-foreground text-[10px]"}>
                      {s.resultatNet >= 0 ? "Bénéficiaire" : "Déficitaire"}
                    </Badge>
                  )}
                </div>
                <div className="text-2xl font-extrabold text-info dark:text-blue-300 font-mono">
                  {comptaData ? formatShortFCFA(s.resultatNet) : "—"}
                </div>
                <p className="text-xs text-info dark:text-blue-300/80 leading-snug">
                  {s.tauxMargeNette === null ? (
                    "Taux de marge non calculable (chiffre d'affaires nul)."
                  ) : (
                    <>Marge nette : <strong className="font-bold">{s.tauxMargeNette.toLocaleString("fr-FR")} %</strong> du chiffre d&apos;affaires.</>
                  )}
                </p>
              </CardContent>
            </Card>

            <Card className="border-warning/30 bg-warning/10 dark:bg-amber-950/20">
              <CardContent className="p-4 space-y-2">
                <span className="text-xs font-semibold text-warning dark:text-amber-300">Trésorerie (comptes 5x)</span>
                <div className="text-2xl font-extrabold text-warning dark:text-amber-300 font-mono">
                  {comptaData ? formatShortFCFA(s.tresorerie) : "—"}
                </div>
                <p className="text-xs text-warning dark:text-amber-300/80 leading-snug">
                  {s.moisAutonomie === null ? (
                    "Autonomie non calculable (trésorerie ou charges nulles)."
                  ) : (
                    <>
                      Couvre environ <strong className="font-bold">{s.moisAutonomie.toLocaleString("fr-FR")} mois</strong> de charges, au rythme
                      moyen des {s.moisEcoules.toLocaleString("fr-FR")} mois écoulés.
                    </>
                  )}
                </p>
              </CardContent>
            </Card>
          </div>

          <div className="p-4 rounded-xl bg-muted/70 border border-border space-y-2">
            <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
              <Info className="h-3.5 w-3.5 text-primary" />
              <span>Constats</span>
            </div>
            <ul className="text-xs text-foreground space-y-1.5 list-disc list-inside">
              {(comptaData ? s.constats : ["Données comptables indisponibles."]).map((c, i) => (
                <li key={i}>{c}</li>
              ))}
            </ul>
          </div>
        </div>

        {/* ── 2. Comptabilité ── */}
        <div className="space-y-4 pt-4 border-t border-border">
          <div className="flex items-center gap-2">
            <span className="flex h-6 w-6 rounded-full bg-[#0B3D2E] text-white text-xs font-bold items-center justify-center">2</span>
            <div>
              <h3 className="text-lg font-bold text-foreground">Comptabilité : d&apos;où vient l&apos;argent et où va-t-il ?</h3>
              <p className="text-xs text-muted-foreground">Compte de résultat simplifié et positions de bilan, issus des écritures validées</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="p-4 rounded-xl border border-border bg-card space-y-3">
              <h4 className="text-sm font-bold text-foreground flex items-center gap-1.5">
                <Scale className="h-4 w-4 text-success" />
                <span>Du chiffre d&apos;affaires au résultat</span>
              </h4>
              <div className="space-y-2 text-xs">
                {[
                  ["Produits (comptes 7)", s.ca, false],
                  ["Achats consommés", s.achatsDirects, true],
                  ["Charges de structure (services, personnel, impôts…)", s.chargesStructure, true],
                  ["Dotations aux amortissements", s.amortissements, true],
                  ["Charges financières", s.chargesFinancieres, true],
                ].map(([label, val, neg]) => (
                  <div key={label as string} className="flex justify-between items-center py-1 border-b border-border/50">
                    <span className="text-muted-foreground">{label as string}</span>
                    <span className={`font-mono ${neg ? "text-destructive dark:text-red-400" : "font-bold text-foreground"}`}>
                      {comptaData ? `${neg && (val as number) !== 0 ? "- " : ""}${formatFCFA(val as number)}` : "—"}
                    </span>
                  </div>
                ))}
                <div className="flex justify-between items-center py-2 bg-muted/60 px-2 rounded-lg font-bold">
                  <span className="text-foreground">Résultat net</span>
                  <span className={`font-mono text-sm ${s.resultatNet >= 0 ? "text-success" : "text-destructive"}`}>
                    {comptaData ? formatFCFA(s.resultatNet) : "—"}
                  </span>
                </div>
              </div>
              {s.tauxMargeNette !== null && (
                <p className="text-[11px] text-muted-foreground">
                  Pour 100 FCFA de produits, il reste {s.tauxMargeNette.toLocaleString("fr-FR")} FCFA de résultat.
                </p>
              )}
            </div>

            <div className="p-4 rounded-xl border border-border bg-card space-y-3">
              <h4 className="text-sm font-bold text-foreground flex items-center gap-1.5">
                <DollarSign className="h-4 w-4 text-warning" />
                <span>Trésorerie &amp; engagements</span>
              </h4>
              <div className="space-y-2 text-xs">
                <div className="flex justify-between items-center py-1 border-b border-border/50">
                  <span className="text-muted-foreground">Banque + caisse (comptes 5x)</span>
                  <span className="font-mono font-bold text-foreground">{comptaData ? formatFCFA(s.tresorerie) : "—"}</span>
                </div>
                <div className="flex justify-between items-center py-1 border-b border-border/50">
                  <span className="text-muted-foreground">Créances clients (411)</span>
                  <span className="font-mono font-bold text-info">{comptaData ? formatFCFA(s.encoursClients) : "—"}</span>
                </div>
                <div className="flex justify-between items-center py-1 border-b border-border/50">
                  <span className="text-muted-foreground">Dettes fournisseurs (401)</span>
                  <span className="font-mono font-bold text-warning">{comptaData ? formatFCFA(s.encoursFournisseurs) : "—"}</span>
                </div>
                <div className="flex justify-between items-center py-2 bg-muted/60 px-2 rounded-lg font-bold">
                  <span className="text-foreground">Créances − dettes</span>
                  <span className={`font-mono text-sm ${s.encoursClients >= s.encoursFournisseurs ? "text-success" : "text-warning"}`}>
                    {comptaData ? formatFCFA(s.encoursClients - s.encoursFournisseurs) : "—"}
                  </span>
                </div>
              </div>
              <p className="text-[11px] text-muted-foreground">Soldes cumulés à la date d&apos;arrêté.</p>
            </div>
          </div>
        </div>

        {/* ── 3. Fiscalité ── */}
        <div className="space-y-4 pt-4 border-t border-border">
          <div className="flex items-center gap-2">
            <span className="flex h-6 w-6 rounded-full bg-[#0B3D2E] text-white text-xs font-bold items-center justify-center">3</span>
            <div>
              <h3 className="text-lg font-bold text-foreground">Fiscalité : position TVA, échéances et points de contrôle</h3>
              <p className="text-xs text-muted-foreground">Calculs indicatifs à faire valider avant toute déclaration</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-4 rounded-xl border border-border bg-card space-y-2">
              <span className="text-xs font-semibold text-muted-foreground">Position TVA de l&apos;exercice</span>
              <div className="text-xl font-bold font-mono text-foreground">
                {!comptaData ? (
                  "—"
                ) : s.tvaADeclarer > 0 ? (
                  <span className="text-warning">{formatFCFA(s.tvaADeclarer)} à reverser</span>
                ) : s.creditTva > 0 ? (
                  <span className="text-success">{formatFCFA(s.creditTva)} de crédit</span>
                ) : (
                  <span>0 FCFA</span>
                )}
              </div>
              <p className="text-[11px] text-muted-foreground">
                Collectée : {formatShortFCFA(s.tvaCollectee)} | Déductible : {formatShortFCFA(s.tvaDeductible)}
              </p>
            </div>

            <div className="p-4 rounded-xl border border-border bg-card space-y-2">
              <span className="text-xs font-semibold text-muted-foreground">Prochaine échéance</span>
              {echeance ? (
                <>
                  <div className="text-lg font-bold text-foreground flex items-center gap-1.5">
                    <Calendar className="h-4 w-4 text-primary" />
                    <span>{formatDate(echeance.dueDate)}</span>
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    {echeance.label}
                    {echeance.statut === "DEPASSEE"
                      ? " — date dépassée"
                      : echeance.joursRestants >= 0
                      ? ` — dans ${echeance.joursRestants} jour(s)`
                      : ""}
                  </p>
                </>
              ) : (
                <p className="text-sm text-muted-foreground">Aucune échéance calculée.</p>
              )}
              {s.echeancesDepassees > 0 && (
                <p className="text-[11px] text-destructive">{s.echeancesDepassees} échéance(s) dépassée(s) non marquée(s) comme transmise(s).</p>
              )}
            </div>

            <div className="p-4 rounded-xl border border-border bg-card space-y-2">
              <span className="text-xs font-semibold text-muted-foreground">Contrôles automatiques</span>
              {!anomaliesDisponibles ? (
                <p className="text-sm text-muted-foreground">Résultats indisponibles.</p>
              ) : (
                <div className={`text-lg font-bold flex items-center gap-1.5 ${s.anomaliesHautes > 0 ? "text-destructive" : s.anomaliesOuvertes.length > 0 ? "text-warning" : "text-success"}`}>
                  <ShieldCheck className="h-4 w-4" />
                  <span>
                    {s.anomaliesOuvertes.length === 0
                      ? "Aucun point ouvert"
                      : `${s.anomaliesOuvertes.length} point(s) ouvert(s), dont ${s.anomaliesHautes} haute(s)`}
                  </span>
                </div>
              )}
              <p className="text-[11px] text-muted-foreground">Issus du module Contrôle (pièces, comptes d&apos;attente, règles comptables).</p>
            </div>
          </div>

          {anomaliesDisponibles &&
            (s.anomaliesOuvertes.length > 0 ? (
              <div className="p-4 rounded-xl border border-warning/30 bg-warning/10 dark:bg-amber-950/20 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4 text-warning" />
                    <span className="text-xs font-bold text-warning dark:text-amber-200 uppercase tracking-wider">Points à examiner</span>
                  </div>
                  <Badge variant="outline" className="text-[10px] border-warning/60 text-warning">
                    {Math.min(5, s.anomaliesOuvertes.length)} sur {s.anomaliesOuvertes.length}
                  </Badge>
                </div>
                <div className="space-y-2">
                  {s.anomaliesOuvertes.slice(0, 5).map((a, idx) => (
                    <div key={idx} className="p-2.5 rounded-lg bg-background border border-border text-xs space-y-0.5">
                      <div className="font-semibold text-foreground flex items-center gap-2">
                        <span>{a.libelle || "Anomalie"}</span>
                        {a.gravite && (
                          <span className="text-[10px] px-1.5 rounded bg-warning/15 text-warning dark:bg-amber-900/50 dark:text-amber-200">
                            {LIBELLE_GRAVITE[a.gravite] ?? a.gravite}
                          </span>
                        )}
                      </div>
                      {a.explication && <p className="text-muted-foreground text-[11px]">{a.explication}</p>}
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="p-3.5 rounded-xl border border-success/30 bg-success/10 dark:bg-emerald-950/20 text-xs text-success dark:text-emerald-200 flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>Aucun point ouvert relevé par les contrôles automatiques. Cela ne remplace pas une revue par un professionnel.</span>
              </div>
            ))}
        </div>

        {/* ── 4. Activité & actions ── */}
        <div className="space-y-4 pt-4 border-t border-border">
          <div className="flex items-center gap-2">
            <span className="flex h-6 w-6 rounded-full bg-[#0B3D2E] text-white text-xs font-bold items-center justify-center">4</span>
            <div>
              <h3 className="text-lg font-bold text-foreground">Activité commerciale &amp; actions prioritaires</h3>
              <p className="text-xs text-muted-foreground">Ventes saisies dans le module Ventes et points d&apos;action déduits des chiffres ci-dessus</p>
            </div>
          </div>

          {ventesDisponibles ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Card>
                <CardContent className="p-4 space-y-1.5">
                  <span className="text-xs text-muted-foreground font-medium">CA du module Ventes</span>
                  <div className="text-xl font-bold font-mono text-foreground">{formatShortFCFA(ventes!.ca)}</div>
                  <p className="text-[11px] text-muted-foreground">Toutes ventes enregistrées, hors écritures comptables.</p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4 space-y-1.5">
                  <span className="text-xs text-muted-foreground font-medium">Clients ayant acheté</span>
                  <div className="text-xl font-bold font-mono text-foreground">{ventes!.clientsActifs.toLocaleString("fr-FR")}</div>
                  <p className="text-[11px] text-muted-foreground">Clients distincts dans le module Ventes.</p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4 space-y-1.5">
                  <span className="text-xs text-muted-foreground font-medium">CA moyen par client</span>
                  <div className="text-xl font-bold font-mono text-foreground">
                    {ventes!.clientsActifs > 0 ? formatShortFCFA(ventes!.ca / ventes!.clientsActifs) : "—"}
                  </div>
                  <p className="text-[11px] text-muted-foreground">CA du module Ventes ÷ clients distincts.</p>
                </CardContent>
              </Card>
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">Aucune vente saisie dans le module Ventes : indicateurs commerciaux non disponibles.</p>
          )}

          <div className="p-4 rounded-xl bg-muted/60 border border-border space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-foreground flex items-center gap-1.5">
              <Briefcase className="h-4 w-4 text-primary" />
              <span>Points d&apos;action</span>
            </h4>
            <ul className="space-y-1.5 text-xs">
              {s.actions.map((a, i) => (
                <li key={i} className="flex items-start gap-1.5 text-foreground">
                  <ArrowRight className="h-3 w-3 mt-0.5 shrink-0 text-primary" />
                  <span>{a}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* ── Visas ── */}
        <div className="pt-8 border-t-2 border-border/80 flex flex-col sm:flex-row items-center justify-between gap-6 text-xs font-mono">
          <div className="space-y-1 text-center sm:text-left">
            <div className="text-muted-foreground uppercase text-[10px]">Visa de la direction</div>
            <div className="font-bold text-foreground text-sm">{user?.name || "Nom et fonction"}</div>
            <div className="h-12 border-b border-dashed border-border w-48 mt-2"></div>
          </div>
          <div className="space-y-1 text-center sm:text-right">
            <div className="text-muted-foreground uppercase text-[10px]">Visa de l&apos;expert-comptable (le cas échéant)</div>
            <div className="text-muted-foreground">Nom, cabinet et date</div>
            <div className="h-12 border-b border-dashed border-border w-48 mt-2 sm:ml-auto"></div>
          </div>
        </div>

        <p className="text-[10px] text-muted-foreground leading-snug">
          Document de travail généré par FiscLens à partir des écritures validées du dossier. Il n&apos;a aucune valeur officielle et ne
          remplace ni les états financiers SYSCOHADA, ni les déclarations déposées auprès de l&apos;OTR, ni l&apos;avis d&apos;un professionnel.
        </p>
      </div>
    </div>
  );
}
