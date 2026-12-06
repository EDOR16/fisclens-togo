"use client";

/**
 * Auto-diagnostic de conformité fiscale — FiscLens Togo
 * Outil interne de pré-revue (sans valeur officielle, non délivré par l'OTR)
 * avec espace d'annexion des pièces justificatives.
 */

import { authFetch } from "@/lib/api-client";
import React, { useState, useEffect, useRef } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import {
  ShieldCheck,
  FileCheck,
  Upload,
  FileText,
  AlertTriangle,
  CheckCircle2,
  AlertCircle,
  Download,
  Trash2,
  ExternalLink,
  Printer,
  Sparkles,
  RefreshCw,
  Building2,
  Scale,
  DollarSign,
  Receipt,
  FileSpreadsheet,
  Layers,
  ArrowRight,
} from "lucide-react";
import { formatAmount } from "@/lib/utils";

type Attachment = {
  id: string;
  fileName: string;
  fileType: string;
  mimeType: string;
  fileSize: number;
  fileHash: string;
  notes?: string;
  uploadedAt: string;
};

type Statut = "CONFORME" | "ATTENTION" | "NON_CONFORME" | "NON_EVALUE";

const STATUT_LIBELLE: Record<Statut, string> = {
  CONFORME: "Conforme",
  ATTENTION: "Attention",
  NON_CONFORME: "Non conforme",
  NON_EVALUE: "Non évalué",
};

const statutChip = (s: Statut) =>
  s === "CONFORME"
    ? "bg-success/15 text-success"
    : s === "ATTENTION"
    ? "bg-warning/15 text-warning"
    : s === "NON_CONFORME"
    ? "bg-destructive/15 text-destructive"
    : "bg-muted text-muted-foreground";

const statutBarre = (s: Statut) =>
  s === "CONFORME" ? "bg-success" : s === "ATTENTION" ? "bg-warning" : s === "NON_CONFORME" ? "bg-destructive" : "bg-muted";

const ANNEE = new Date().getFullYear();
const EXERCICES = [ANNEE, ANNEE - 1, ANNEE - 2, ANNEE - 3].map(String);

type CheckItem = {
  id: string;
  codeRef: string;
  titre: string;
  description: string;
  statut: Statut;
  scoreObtenu: number;
  scoreMax: number;
  impactFcfa?: number;
  recommandation: string;
};

type Pilier = {
  id: string;
  titre: string;
  score: number;
  scoreMax: number;
  statut: Statut;
  controlesEvalues: number;
  controles: CheckItem[];
};

type EvaluationData = {
  tenantName: string;
  tenantNif: string;
  tenantRccm: string;
  centreFiscal: string;
  regime: string;
  exercice: string;
  scoreGlobal: number;
  grade: "A" | "B" | "C";
  statutGlobal: "CONFORME" | "A_REGULARISER" | "CRITIQUE";
  hashCertificat: string;
  couverture: {
    controlesEvalues: number;
    controlesTotal: number;
    pointsEvalues: number;
    pointsTotal: number;
    pourcentage: number;
  };
  piliers: Pilier[];
  alertesBloquantes: string[];
  pointsForts: string[];
  recommandationsPrioritaires: string[];
  totalEcrituresAuditees: number;
  chiffreAffairesTotal: number;
  generatedAt: string;
};

export default function RevueCspPage() {
  const [activeTab, setActiveTab] = useState("dashboard");
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [evaluation, setEvaluation] = useState<EvaluationData | null>(null);
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [lastSaved, setLastSaved] = useState<any>(null);
  const [exercice, setExercice] = useState(String(ANNEE));

  // Upload state
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedFileType, setSelectedFileType] = useState("DSF");
  const [uploadNotes, setUploadNotes] = useState("");

  const loadCspData = async (ex: string = exercice) => {
    setIsLoading(true);
    try {
      const res = await authFetch(`/api/v1/fiscal/revue-csp?exercice=${encodeURIComponent(ex)}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Échec du chargement");

      setEvaluation(json.data.evaluation);
      setAttachments(json.data.attachments || []);
      setLastSaved(json.data.lastSaved);
    } catch (err: any) {
      toast.error(err.message || "Erreur de chargement de l'auto-diagnostic");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadCspData(exercice);
  }, [exercice]);

  // Enregistrement d'un instantané du diagnostic
  const handleSaveEvaluation = async () => {
    setIsSaving(true);
    try {
      const res = await authFetch("/api/v1/fiscal/revue-csp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "save_evaluation", exercice }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Échec de l'enregistrement");

      toast.success("Instantané du diagnostic enregistré.");
      await loadCspData();
    } catch (err: any) {
      toast.error(err.message || "Erreur lors de l'enregistrement");
    } finally {
      setIsSaving(false);
    }
  };

  // Annexion d'une pièce justificative
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 10 * 1024 * 1024) {
      toast.error("Le fichier dépasse la taille maximale autorisée (10 Mo).");
      return;
    }

    setIsUploading(true);
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = (error) => reject(error);
        reader.readAsDataURL(file);
      });

      const res = await authFetch("/api/v1/fiscal/revue-csp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "upload_attachment",
          fileName: file.name,
          fileType: selectedFileType,
          mimeType: file.type || "application/octet-stream",
          fileSize: file.size,
          fileData: base64,
          notes: uploadNotes,
        }),
      });

      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Échec du téléversement");

      toast.success(json.message || "Pièce annexée avec succès !");
      setUploadNotes("");
      if (fileInputRef.current) fileInputRef.current.value = "";
      await loadCspData();
    } catch (err: any) {
      toast.error(err.message || "Erreur lors de l'annexion");
    } finally {
      setIsUploading(false);
    }
  };

  // Suppression d'une annexe
  const handleDeleteAttachment = async (id: string, name: string) => {
    if (!confirm(`Supprimer la pièce "${name}" de l'annexe fiscale ?`)) return;

    try {
      const res = await authFetch(`/api/v1/fiscal/revue-csp?id=${id}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Échec de la suppression");

      toast.success("Pièce justificative retirée de l'annexe.");
      setAttachments((prev) => prev.filter((a) => a.id !== id));
    } catch (err: any) {
      toast.error(err.message || "Erreur de suppression");
    }
  };

  const handlePrintCertificate = () => {
    window.print();
  };

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] space-y-3">
        <RefreshCw className="h-8 w-8 animate-spin text-success" />
        <p className="text-sm font-medium text-muted-foreground">
          Calcul de l&apos;auto-diagnostic de l&apos;exercice {exercice}…
        </p>
      </div>
    );
  }

  const score = evaluation?.scoreGlobal ?? 0;
  const gradeColor =
    evaluation?.grade === "A"
      ? "text-success bg-success/10 border-success/30"
      : evaluation?.grade === "B"
      ? "text-warning bg-warning/10 border-warning/30"
      : "text-destructive bg-destructive/10 border-destructive/30";

  return (
    <div className="space-y-6 pb-16">
      {/* ─── En-tête ─── */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between border-b pb-5">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <div className="p-2 rounded-xl bg-success/10 text-success border border-success/30">
              <ShieldCheck className="h-6 w-6 text-success" />
            </div>
            <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-foreground">
              Auto-diagnostic de conformité fiscale
            </h1>
            <Badge variant="outline" className="text-[11px] font-semibold">
              Outil interne · sans valeur officielle
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground mt-1">
            Pré-revue automatisée de votre comptabilité SYSCOHADA avant dépôt, avec annexion de vos justificatifs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Exercice"
            value={exercice}
            onChange={(e) => setExercice(e.target.value)}
            className="h-8 text-xs rounded-md border px-2 bg-background font-mono"
          >
            {EXERCICES.map((y) => (
              <option key={y} value={y}>
                Exercice {y}
              </option>
            ))}
          </select>
          <Button
            variant="outline"
            size="sm"
            onClick={() => loadCspData()}
            className="text-xs flex items-center gap-1.5"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Actualiser
          </Button>
          <Button
            variant="default"
            size="sm"
            onClick={handleSaveEvaluation}
            disabled={isSaving}
            className="bg-success hover:bg-sidebar text-success-foreground text-xs font-semibold flex items-center gap-1.5 shadow-sm"
          >
            <Sparkles className="h-3.5 w-3.5" />
            {isSaving ? "Enregistrement..." : "Enregistrer un instantané"}
          </Button>
        </div>
      </div>

      {/* ─── Avertissement ─── */}
      <div className="flex items-start gap-2 rounded-lg border border-warning/30 bg-warning/10 p-3 text-xs text-foreground">
        <AlertTriangle className="h-4 w-4 text-warning shrink-0 mt-0.5" />
        <p>
          <strong>Document interne, sans valeur officielle.</strong> Ce diagnostic n&apos;est ni délivré ni reconnu par
          l&apos;Office Togolais des Recettes (OTR). Il ne remplace ni la revue d&apos;un expert-comptable ni une
          attestation de l&apos;administration. Seuls les contrôles marqués « évalués » entrent dans le score.
        </p>
      </div>

      {/* ─── Navigation par Onglets ─── */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <TabsList className="grid grid-cols-2 md:grid-cols-4 w-full max-w-3xl bg-muted/60 p-1">
          <TabsTrigger value="dashboard" className="text-xs font-medium flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5" /> Diagnostic
          </TabsTrigger>
          <TabsTrigger value="attachments" className="text-xs font-medium flex items-center gap-1.5">
            <FileText className="h-3.5 w-3.5" /> Annexes ({attachments.length})
          </TabsTrigger>
          <TabsTrigger value="controls" className="text-xs font-medium flex items-center gap-1.5">
            <Scale className="h-3.5 w-3.5" /> Détail des contrôles
          </TabsTrigger>
          <TabsTrigger value="certificate" className="text-xs font-medium flex items-center gap-1.5">
            <FileCheck className="h-3.5 w-3.5" /> Rapport imprimable
          </TabsTrigger>
        </TabsList>

        {/* ═══ ONGLET 1 : SYNTHÈSE ═══ */}
        <TabsContent value="dashboard" className="space-y-6">
          <div className="grid gap-6 md:grid-cols-12 items-stretch">
            {/* Carte Score */}
            <Card className="md:col-span-4 border-2 border-success/30">
              <CardHeader className="pb-2">
                <CardTitle className="text-xs font-mono uppercase tracking-widest text-success">
                  Score de conformité
                </CardTitle>
                <CardDescription>Calculé sur les seuls contrôles évalués · exercice {evaluation?.exercice}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4 pt-2">
                <div className="flex items-baseline justify-between">
                  <div className="flex items-baseline gap-1">
                    <span className="text-5xl font-black font-mono text-success">{score}</span>
                    <span className="text-lg font-bold text-muted-foreground">/100</span>
                  </div>
                  <div className={`px-3 py-1.5 rounded-xl border text-sm font-bold font-mono ${gradeColor}`}>
                    Grade {evaluation?.grade}
                  </div>
                </div>

                <div className="w-full bg-muted rounded-full h-3 overflow-hidden">
                  <div
                    className={`h-3 rounded-full transition-all duration-1000 ${
                      score >= 85 ? "bg-success" : score >= 60 ? "bg-warning" : "bg-destructive"
                    }`}
                    style={{ width: `${score}%` }}
                  />
                </div>

                <div className="p-3 rounded-lg border border-dashed text-xs space-y-1">
                  <p className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground">Couverture</p>
                  <p className="font-mono font-bold text-foreground">
                    {evaluation?.couverture?.controlesEvalues}/{evaluation?.couverture?.controlesTotal} contrôles évalués
                  </p>
                  <div className="w-full bg-muted rounded-full h-1.5 overflow-hidden">
                    <div
                      className="h-1.5 rounded-full bg-foreground/50"
                      style={{ width: `${evaluation?.couverture?.pourcentage ?? 0}%` }}
                    />
                  </div>
                  <p className="font-mono text-muted-foreground">
                    {evaluation?.couverture?.pourcentage} % des points du référentiel
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    Les contrôles non évalués (données absentes ou non vérifiables automatiquement) sont exclus du
                    score : ils restent à revoir manuellement.
                  </p>
                </div>

                <div className="p-3 bg-card rounded-lg border text-xs text-muted-foreground space-y-1 font-mono">
                  <div className="flex justify-between">
                    <span>Dossier :</span>
                    <span className="font-bold text-foreground">{evaluation?.tenantName}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>NIF :</span>
                    <span className="font-bold text-foreground">{evaluation?.tenantNif}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Écritures analysées :</span>
                    <span className="font-bold text-foreground">{evaluation?.totalEcrituresAuditees}</span>
                  </div>
                  {lastSaved && (
                    <div className="flex justify-between">
                      <span>Dernier instantané :</span>
                      <span className="font-bold text-foreground">
                        {new Date(lastSaved.generatedAt).toLocaleDateString("fr-FR")} · {lastSaved.score}/100
                      </span>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Piliers Résumé */}
            <Card className="md:col-span-8">
              <CardHeader className="pb-3">
                <CardTitle className="text-base font-semibold flex items-center gap-2">
                  <Scale className="h-4 w-4 text-success" /> Synthèse par thème
                </CardTitle>
                <CardDescription>
                  Contrôles inspirés du SYSCOHADA, du CGI Togo et du LPF — taux et seuils à faire valider par votre
                  expert-comptable
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid gap-3 sm:grid-cols-2">
                  {evaluation?.piliers.map((p) => {
                    const pct = p.scoreMax > 0 ? Math.round((p.score / p.scoreMax) * 100) : 0;
                    return (
                      <div
                        key={p.id}
                        className="p-3 rounded-xl border bg-muted/20 hover:bg-muted/40 transition space-y-1.5 cursor-pointer"
                        onClick={() => setActiveTab("controls")}
                      >
                        <div className="flex justify-between items-center text-xs font-semibold">
                          <span className="truncate pr-2">{p.titre}</span>
                          <span className={`font-mono text-[11px] px-1.5 py-0.5 rounded ${statutChip(p.statut)}`}>
                            {p.statut === "NON_EVALUE" ? "Non évalué" : `${p.score}/${p.scoreMax} pts`}
                          </span>
                        </div>
                        <div className="w-full bg-muted rounded-full h-1.5 overflow-hidden">
                          <div className={`h-1.5 rounded-full ${statutBarre(p.statut)}`} style={{ width: `${pct}%` }} />
                        </div>
                        <p className="text-[10px] text-muted-foreground font-mono">
                          {p.controlesEvalues}/{p.controles.length} contrôle(s) évalué(s)
                        </p>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Alertes Bloquantes & Recommandations */}
          <div className="grid gap-6 md:grid-cols-2">
            <Card className="border-warning/30 bg-warning/10">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-bold text-warning flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 text-warning" /> Points d&apos;Attention &amp; Risques
                  Identifiés
                </CardTitle>
                <CardDescription>Points à régulariser ou à justifier avant dépôt</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2 text-xs">
                {evaluation?.alertesBloquantes?.length ? (
                  evaluation.alertesBloquantes.map((a, i) => (
                    <div
                      key={i}
                      className="p-2.5 rounded-lg bg-warning/15 border border-warning/30 text-warning flex items-start gap-2"
                    >
                      <AlertCircle className="h-4 w-4 text-warning shrink-0 mt-0.5" />
                      <span>{a}</span>
                    </div>
                  ))
                ) : (
                  <div className="p-4 rounded-lg bg-success/10 border border-success/30 text-success flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-success shrink-0" />
                    <span>Aucune non-conformité détectée sur les contrôles évalués.</span>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card className="border-success/30 bg-success/10">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-bold text-success flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-success" /> Contrôles conformes
                </CardTitle>
                <CardDescription>Contrôles évalués sans anomalie</CardDescription>
              </CardHeader>
              <CardContent className="space-y-1.5 text-xs">
                {evaluation?.pointsForts?.slice(0, 5).map((pf, i) => (
                  <div key={i} className="flex items-center gap-2 text-success font-medium">
                    <CheckCircle2 className="h-3.5 w-3.5 text-success shrink-0" />
                    <span>{pf}</span>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* ═════════════════════════════════════════════════════════════════════ */}
        {/* ONGLET 2 : ESPACE D'ANNEXES DU CONTRIBUABLE                          */}
        {/* ═════════════════════════════════════════════════════════════════════ */}
        <TabsContent value="attachments" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <Upload className="h-4 w-4 text-success" /> Annexion de pièces justificatives
              </CardTitle>
              <CardDescription>
                Annexez vos liasses DSF, balances, relevés ou quittances. Une empreinte SHA-256 est enregistrée pour
                chaque document (contrôle d&apos;intégrité).
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 md:grid-cols-3">
                <div>
                  <Label className="text-xs">Type de document</Label>
                  <select
                    value={selectedFileType}
                    onChange={(e) => setSelectedFileType(e.target.value)}
                    className="mt-1 w-full text-xs rounded-lg border p-2 bg-background"
                  >
                    <option value="DSF">Liasse DSF / États Financiers OTR</option>
                    <option value="BALANCE">Balance Générale des Comptes</option>
                    <option value="GRAND_LIVRE">Grand Livre Général</option>
                    <option value="AMORTISSEMENT">Tableau des Amortissements</option>
                    <option value="BANQUE">Relevé / Rapprochement Bancaire</option>
                    <option value="QUITTANCE">Quittance de Paiement OTR</option>
                    <option value="AUTRE">Autre Justificatif Fiscal</option>
                  </select>
                </div>
                <div className="md:col-span-2">
                  <Label className="text-xs">Notes / Référence du document (Optionnel)</Label>
                  <Input
                    placeholder="Ex: DSF Exercice 2025 signée par l'expert-comptable"
                    value={uploadNotes}
                    onChange={(e) => setUploadNotes(e.target.value)}
                    className="mt-1 text-xs"
                  />
                </div>
              </div>

              {/* Zone Drag & Drop */}
              <div
                onClick={() => fileInputRef.current?.click()}
                className="border-2 border-dashed border-success/30 bg-success/10 hover:bg-success/10 rounded-xl p-8 text-center cursor-pointer transition"
              >
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleFileUpload}
                  className="hidden"
                  accept=".pdf,.xlsx,.xls,.png,.jpg,.jpeg"
                />
                <Upload className="h-8 w-8 text-success mx-auto mb-2" />
                <p className="text-sm font-semibold text-success">
                  {isUploading ? "Téléversement..." : "Cliquez pour annexer un document"}
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  Formats acceptés : PDF, Excel (.xlsx, .xls), Images (max 10 Mo)
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Liste des Pièces Annexées */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base font-semibold flex items-center justify-between">
                <span>Pièces annexées ({attachments.length})</span>
                <Badge variant="outline" className="text-xs font-mono">
                  {attachments.length} pièce(s)
                </Badge>
              </CardTitle>
            </CardHeader>
            <CardContent>
              {attachments.length === 0 ? (
                <div className="text-center py-8 text-xs text-muted-foreground">
                  Aucune pièce justificative annexée pour l&apos;instant. Téléversez votre DSF ou votre balance
                  ci-dessus.
                </div>
              ) : (
                <div className="space-y-3">
                  {attachments.map((att) => (
                    <div
                      key={att.id}
                      className="p-3.5 rounded-xl border bg-muted/20 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs font-mono"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <FileText className="h-4 w-4 text-success" />
                          <span className="font-bold text-foreground">{att.fileName}</span>
                          <Badge variant="outline" className="text-[10px]">
                            {att.fileType}
                          </Badge>
                        </div>
                        {att.notes && <p className="text-muted-foreground text-[11px]">{att.notes}</p>}
                        <div className="text-[10px] text-muted-foreground flex gap-4 flex-wrap">
                          <span>Taille : {Math.round(att.fileSize / 1024)} Ko</span>
                          <span>Déposé le : {new Date(att.uploadedAt).toLocaleDateString("fr-FR")}</span>
                          <span className="truncate max-w-xs text-success">
                            SHA-256 : {att.fileHash.slice(0, 16)}...
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 self-end md:self-center">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDeleteAttachment(att.id, att.fileName)}
                          className="text-destructive hover:text-destructive hover:bg-destructive/10 h-8 px-2"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ═════════════════════════════════════════════════════════════════════ */}
        {/* ONGLET 3 : DÉTAIL DES CONTRÔLES */}
        {/* ═════════════════════════════════════════════════════════════════════ */}
        <TabsContent value="controls" className="space-y-6">
          <div className="space-y-6">
            {evaluation?.piliers.map((pil) => (
              <Card key={pil.id}>
                <CardHeader className="pb-3 border-b bg-muted/10">
                  <div className="flex justify-between items-center">
                    <CardTitle className="text-base font-bold text-foreground">{pil.titre}</CardTitle>
                    <Badge variant="outline" className={statutChip(pil.statut)}>
                      {pil.statut === "NON_EVALUE" ? "Non évalué" : `${pil.score} / ${pil.scoreMax} pts`}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="divide-y p-0">
                  {pil.controles.map((c) => (
                    <div key={c.id} className="p-4 space-y-2 text-xs">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                        <div className="flex items-center gap-2">
                          <Badge variant="outline" className="font-mono text-[10px] bg-card">
                            {c.codeRef}
                          </Badge>
                          <span className="font-bold text-foreground">{c.titre}</span>
                        </div>
                        <div className="flex items-center gap-2 font-mono">
                          {c.impactFcfa ? (
                            <span className="text-destructive font-bold">
                              Montant concerné : {c.impactFcfa.toLocaleString("fr-FR")} FCFA
                            </span>
                          ) : null}
                          <span className={`px-2 py-0.5 rounded font-semibold text-[11px] ${statutChip(c.statut)}`}>
                            {STATUT_LIBELLE[c.statut]}
                            {c.statut === "NON_EVALUE" ? ` (${c.scoreMax} pts exclus)` : ` (${c.scoreObtenu}/${c.scoreMax})`}
                          </span>
                        </div>
                      </div>
                      <p className="text-muted-foreground">{c.description}</p>
                      <div className="p-2.5 rounded-lg bg-muted/30 border border-muted-foreground/10 text-[11px] flex items-start gap-2">
                        <span className="font-bold text-success shrink-0">
                          {c.statut === "NON_EVALUE" ? "Pourquoi :" : "Préconisation :"}
                        </span>
                        <span>{c.recommandation}</span>
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        {/* ═══ ONGLET 4 : RAPPORT IMPRIMABLE (document interne) ═══ */}
        <TabsContent value="certificate" className="space-y-6">
          <div className="flex justify-end gap-2">
            <Button
              onClick={handlePrintCertificate}
              className="bg-success hover:bg-sidebar text-success-foreground text-xs font-semibold flex items-center gap-1.5"
            >
              <Printer className="h-4 w-4" /> Imprimer / Exporter PDF
            </Button>
          </div>

          <div className="p-8 sm:p-12 rounded-2xl border bg-card text-foreground shadow-paper max-w-4xl mx-auto font-sans space-y-8 print:border-none print:shadow-none print:p-0">
            {/* En-tête */}
            <div className="flex justify-between items-start border-b pb-6">
              <div className="space-y-1">
                <p className="font-black text-xl tracking-tight text-foreground">FiscLens Togo</p>
                <p className="text-[11px] text-muted-foreground font-mono">
                  Référentiel indicatif : CGI Togo · LPF · SYSCOHADA révisé
                </p>
              </div>
              <div className="text-right space-y-1">
                <div className="inline-block px-3 py-1 rounded border font-mono font-bold text-xs uppercase">
                  Document interne
                </div>
                <p className="text-[11px] font-mono text-muted-foreground">
                  Réf. {evaluation?.hashCertificat.slice(0, 10).toUpperCase()}
                </p>
              </div>
            </div>

            <div className="text-center space-y-2">
              <h2 className="text-2xl font-black uppercase tracking-wide">
                Rapport d&apos;auto-diagnostic de conformité fiscale
              </h2>
              <p className="text-xs text-muted-foreground">Exercice {evaluation?.exercice}</p>
            </div>

            <div className="rounded-xl border-2 border-warning/40 bg-warning/10 p-4 text-xs leading-relaxed">
              <strong>Avertissement.</strong> Ce rapport est produit automatiquement par le logiciel FiscLens à partir
              des écritures comptabilisées du dossier. Il s&apos;agit d&apos;un outil interne de pré-revue,{" "}
              <strong>sans valeur officielle</strong> : il n&apos;est ni délivré, ni validé, ni reconnu par
              l&apos;Office Togolais des Recettes (OTR) ou toute autre administration, et n&apos;engage pas la
              responsabilité d&apos;un professionnel. {evaluation?.couverture?.controlesTotal
                ? `${evaluation.couverture.controlesTotal - evaluation.couverture.controlesEvalues} contrôle(s) sur ${evaluation.couverture.controlesTotal} n'ont pas pu être évalués automatiquement.`
                : ""}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-4 rounded-xl border bg-muted font-mono text-xs">
              <div>
                <span className="text-muted-foreground block text-[10px] uppercase">Raison sociale</span>
                <span className="font-bold text-foreground">{evaluation?.tenantName}</span>
              </div>
              <div>
                <span className="text-muted-foreground block text-[10px] uppercase">NIF</span>
                <span className="font-bold text-foreground">{evaluation?.tenantNif}</span>
              </div>
              <div>
                <span className="text-muted-foreground block text-[10px] uppercase">RCCM</span>
                <span className="font-bold text-foreground">{evaluation?.tenantRccm}</span>
              </div>
              <div>
                <span className="text-muted-foreground block text-[10px] uppercase">Centre fiscal</span>
                <span className="font-bold text-foreground">{evaluation?.centreFiscal}</span>
              </div>
            </div>

            <div className="p-6 rounded-2xl border flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="space-y-1 text-center sm:text-left">
                <span className="text-xs font-bold uppercase tracking-wider">Résultat du diagnostic</span>
                <p className="text-sm text-muted-foreground">
                  Couverture : {evaluation?.couverture?.controlesEvalues}/{evaluation?.couverture?.controlesTotal}{" "}
                  contrôles évalués ({evaluation?.couverture?.pourcentage} % des points)
                </p>
              </div>
              <div className="flex items-baseline gap-2">
                <span className="text-4xl font-black font-mono">{score}/100</span>
                <Badge variant="outline" className="font-mono font-bold text-xs">
                  Grade {evaluation?.grade}
                </Badge>
              </div>
            </div>

            <div className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Synthèse par thème</h3>
              <div className="border rounded-xl divide-y text-xs font-mono">
                {evaluation?.piliers.map((p) => (
                  <div key={p.id} className="p-2.5 flex justify-between items-center">
                    <span>{p.titre}</span>
                    <span className="font-bold">
                      {p.statut === "NON_EVALUE"
                        ? "Non évalué"
                        : `${p.score} / ${p.scoreMax} pts (${STATUT_LIBELLE[p.statut]})`}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Pièces justificatives annexées ({attachments.length})
              </h3>
              <div className="border rounded-xl p-3 text-xs font-mono space-y-1 bg-muted">
                {attachments.length > 0 ? (
                  attachments.map((a, idx) => (
                    <div key={a.id} className="flex justify-between text-[11px] text-muted-foreground">
                      <span>
                        {idx + 1}. {a.fileName} ({a.fileType})
                      </span>
                      <span>SHA-256 : {a.fileHash.slice(0, 20)}...</span>
                    </div>
                  ))
                ) : (
                  <p className="text-muted-foreground text-[11px]">Aucune pièce annexée.</p>
                )}
              </div>
            </div>

            <div className="pt-6 border-t text-[10px] font-mono text-muted-foreground space-y-1">
              <p>Généré par le logiciel FiscLens Togo le {new Date(evaluation?.generatedAt || "").toLocaleString("fr-FR")}</p>
              <p className="truncate">Empreinte SHA-256 du diagnostic (contrôle d&apos;intégrité) : {evaluation?.hashCertificat}</p>
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
