"use client";

import { authFetch } from "@/lib/api-client";
import { useState, useRef } from "react";
import { toast } from "sonner";
import {
  Camera,
  Upload,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  FileText,
  Building2,
  Receipt,
  Check,
  Loader2,
  TrendingUp,
  Edit3,
  ShoppingBag,
  Zap,
  Laptop,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableFooter } from "@/components/ui/table";
import { formatAmount } from "@/lib/utils";
import { cn } from "@/lib/utils";
import {
  blocages,
  COMPTES_ACHAT,
  ExtractedArticle,
  ExtractedInvoice,
  FACTURE_VIDE,
  generateSyscohadaProposal,
  InvoiceAnalysisResult,
  TOGO_SAMPLE_INVOICES,
  SyscohadaProposedLine,
  validateTogoNif,
} from "@/lib/server/ocr-invoice";
import type { ModePaiement, NatureAchat } from "@/lib/factures/lecture-facture";
import { extraireTexte } from "@/lib/factures/extraire-texte";

interface OcrInvoiceScannerProps {
  onTransferToManual?: (data: {
    journal: string;
    date: string;
    piece: string;
    lines: Array<{ accountCode: string; libelle: string; debit: number; credit: number }>;
  }) => void;
  onEntrySaved?: () => void;
}

const CHAMP = "h-8 w-full rounded-md border border-input bg-card px-2 text-xs text-foreground";
const REGLEMENTS: Record<ModePaiement, string> = { CREDIT: "À crédit", ESPECES: "Espèces", BANQUE: "Banque", MOBILE: "T-Money, Flooz" };

/** Montant modifiable en FCFA entiers. */
function ChampMontant({ libelle, valeur, onChange }: { libelle: string; valeur: number; onChange: (n: number) => void }) {
  return (
    <label className="space-y-1">
      <span className="block text-[10px] uppercase text-muted-foreground">{libelle}</span>
      <input
        inputMode="numeric"
        value={valeur ? formatAmount(valeur) : ""}
        placeholder="À saisir"
        onChange={(e) => onChange(Number(e.target.value.replace(/\D/g, "").slice(0, 13)))}
        className={cn(CHAMP, "text-right font-mono font-semibold")}
      />
    </label>
  );
}

export function OcrInvoiceScanner({ onTransferToManual, onEntrySaved }: OcrInvoiceScannerProps) {
  const [isScanning, setIsScanning] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [scanStep, setScanStep] = useState<string>("");
  const [analysis, setAnalysis] = useState<InvoiceAnalysisResult | null>(null);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [documentName, setDocumentName] = useState<string | null>(null);
  const [texteColle, setTexteColle] = useState("");
  const [syncWithBi, setSyncWithBi] = useState<boolean>(true);

  // Édition des lignes de la proposition
  const [editableLines, setEditableLines] = useState<SyscohadaProposedLine[]>([]);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  // ─── Analyse d'un échantillon ou d'une image ─────────────────────────────
  const afficher = (result: InvoiceAnalysisResult) => {
    setAnalysis(result);
    setEditableLines(result.proposal.lines);
  };

  const triggerAnalysis = async (params: { sampleKey?: string; text?: string }): Promise<boolean> => {
    setIsScanning(true);
    setScanStep("Recherche des mentions et contrôle des montants...");
    try {
      const res = await authFetch("/api/v1/accounting/ocr-facture", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "ANALYZE", ...params }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || "Erreur lors de la lecture de la facture");
      afficher(data.result);
      const manque = blocages(data.result.invoice).length;
      if (manque) toast.warning("Facture lue en partie", { description: `${manque} point(s) à compléter avant l'enregistrement.` });
      else toast.success("Facture lue", { description: "Vérifiez les données avant d'enregistrer." });
      return true;
    } catch (err: any) {
      toast.error("Facture non lue", { description: err.message });
      return false;
    } finally {
      setIsScanning(false);
      setScanStep("");
    }
  };

  /** Pièce illisible : formulaire vide, la pièce reste jointe. */
  const saisirAMain = () =>
    afficher({ invoice: FACTURE_VIDE, proposal: generateSyscohadaProposal(FACTURE_VIDE), alertes: [], mentions: [], modelUsed: "Saisie à la main" });

  // Lecture du fichier dans le navigateur : seul le texte part au serveur FiscLens
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setIsScanning(true);
    setScanStep("Lecture du document sur votre appareil...");
    try {
      const url = await new Promise<string>((ok, ko) => {
        const reader = new FileReader();
        reader.onload = () => ok(reader.result as string);
        reader.onerror = () => ko(new Error("Fichier illisible"));
        reader.readAsDataURL(file);
      });
      setPreviewImage(url);
      setDocumentName(file.name);
      const text = await extraireTexte(file, setScanStep);
      if (!(await triggerAnalysis({ text }))) saisirAMain();
    } catch (err: any) {
      toast.error("Document non lu", { description: err.message });
      saisirAMain();
    } finally {
      setIsScanning(false);
      setScanStep("");
    }
  };

  /** Toute correction recalcule l'écriture proposée. */
  const corriger = (modif: Partial<ExtractedInvoice>) => {
    if (!analysis) return;
    const invoice = { ...analysis.invoice, ...modif };
    invoice.journal = invoice.type === "ACHAT" ? "ACHATS" : "VENTES";
    invoice.isNifValid = validateTogoNif(invoice.nif);
    if ("montantHT" in modif || "montantTVA" in modif) invoice.tauxTVA = invoice.montantHT > 0 ? Math.round((invoice.montantTVA / invoice.montantHT) * 1000) / 10 : 0;
    afficher({ ...analysis, invoice, proposal: generateSyscohadaProposal(invoice) });
  };
  const changerSens = (type: ExtractedInvoice["type"]) => {
    const autre = analysis?.parties && (type === "ACHAT" ? analysis.parties.emetteur : analysis.parties.client);
    corriger(autre ? { type, tiers: autre.nom ?? "", nif: autre.nif ?? undefined } : { type });
  };
  const corrigerArticle = (rang: number, modif: Partial<ExtractedArticle>) =>
    corriger({
      articles: analysis!.invoice.articles.map((a, i) => {
        if (i !== rang) return a;
        const n = { ...a, ...modif };
        return { ...n, totalHT: Math.round(n.quantity * n.puHT) };
      }),
    });

  // Sélection d'un échantillon démo togolais
  const handleSelectSample = (sampleKey: keyof typeof TOGO_SAMPLE_INVOICES) => {
    setPreviewImage(null);
    triggerAnalysis({ sampleKey });
  };

  // Recalcul de l'équilibre
  const totalDebit = editableLines.reduce((s, l) => s + (Number(l.debit) || 0), 0);
  const totalCredit = editableLines.reduce((s, l) => s + (Number(l.credit) || 0), 0);
  const isBalanced = totalDebit > 0 && totalDebit === totalCredit;
  const manques = analysis ? blocages(analysis.invoice) : [];
  const balanceDiff = Math.abs(totalDebit - totalCredit);

  // ─── Enregistrement en base de données ───────────────────────────────────
  const handleSave = async (status: "BROUILLON" | "VALIDE") => {
    if (!analysis) return;
    if (manques.length) {
      toast.error("Facture incomplète", { description: manques.join(" · ") });
      return;
    }
    if (!isBalanced) {
      toast.error("Impossible d'enregistrer une écriture déséquilibrée", {
        description: `Écart de ${balanceDiff.toLocaleString()} FCFA entre Débit et Crédit.`,
      });
      return;
    }

    setIsSaving(true);
    try {
      const res = await authFetch("/api/v1/accounting/ocr-facture", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "CONFIRM_SAVE",
          journal: analysis.proposal.journal,
          date: analysis.proposal.date,
          piece: analysis.proposal.piece,
          libelle: analysis.proposal.libelle,
          lines: editableLines,
          documentUrl: previewImage || undefined,
          documentName: previewImage ? documentName || `Facture_${analysis.proposal.piece}` : undefined,
          status,
          syncWithBI: syncWithBi,
          invoiceMeta: {
            type: analysis.invoice.type,
            tiers: analysis.invoice.tiers,
            nif: analysis.invoice.nif,
            zoneGeo: analysis.invoice.zoneGeo,
            tauxTVA: analysis.invoice.tauxTVA,
            articles: analysis.invoice.articles.filter((a) => a.designation.trim() && a.quantity > 0),
          },
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || "Erreur lors de l'enregistrement");
      }

      toast.success(
        status === "BROUILLON"
          ? "Facture enregistrée en BROUILLON (À réviser par le comptable)"
          : "Facture validée et écriture imputée !",
        {
          description: data.message,
        }
      );

      if (onEntrySaved) {
        onEntrySaved();
      }
    } catch (err: any) {
      toast.error("Erreur d'enregistrement", { description: err.message });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* ─── BANNIÈRE D'INTRODUCTION / WORKFLOW COLLABORATIF ─────────────── */}
      <div className="relative overflow-hidden rounded-xl border border-success/60 bg-gradient-to-r from-success/10 via-success/5 to-transparent p-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-success text-success-foreground shadow-sm">
                <Sparkles className="h-4 w-4" />
              </span>
              <h3 className="text-base font-bold text-[#0B3D2E] dark:text-[#E6DEC8]">
                Lecture de factures et écriture SYSCOHADA
              </h3>
              <Badge variant="secondary" className="bg-success/15 text-success dark:bg-emerald-950 dark:text-emerald-300 font-mono text-[10px]">
                Sans IA payante
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground max-w-2xl">
              Déposez une facture : FiscLens y cherche le fournisseur, le NIF, la date, la TVA, les montants et les articles,
              puis prépare l&apos;écriture et les données d&apos;analyse. Vous vérifiez et corrigez avant d&apos;enregistrer.
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              La lecture se fait par des règles de calcul. Vos factures ne sont envoyées à aucun service d&apos;IA.
            </p>
          </div>

          {/* Boutons d'échantillons en 1 clic */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
              Exemples fictifs :
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleSelectSample("SAMPLE_ACHAT_GROSSISTE")}
              disabled={isScanning}
              className="text-xs h-8 border-success hover:bg-success/10 dark:hover:bg-emerald-950/30"
            >
              <ShoppingBag className="h-3.5 w-3.5 mr-1 text-success" />
              Achat Grossiste Lomé
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleSelectSample("SAMPLE_CEET_CASHPOWER")}
              disabled={isScanning}
              className="text-xs h-8 border-warning hover:bg-warning/10 dark:hover:bg-amber-950/30"
            >
              <Zap className="h-3.5 w-3.5 mr-1 text-warning" />
              Cash Power CEET
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleSelectSample("SAMPLE_VENTE_CLIENT")}
              disabled={isScanning}
              className="text-xs h-8 border-info hover:bg-info/10 dark:hover:bg-blue-950/30"
            >
              <Laptop className="h-3.5 w-3.5 mr-1 text-info" />
              Vente Client Agoè
            </Button>
          </div>
        </div>
      </div>

      {/* ─── ZONE DE DROP / CAPTURE CAMERA ───────────────────────────────── */}
      <Card className="border-dashed border-2">
        <CardContent className="p-6">
          <div className="flex flex-col items-center justify-center text-center space-y-4">
            <div className="flex items-center justify-center h-14 w-14 rounded-full bg-success/15 text-success dark:bg-emerald-950 dark:text-emerald-400">
              {isScanning ? (
                <Loader2 className="h-7 w-7 animate-spin" />
              ) : (
                <Receipt className="h-7 w-7" />
              )}
            </div>

            {isScanning ? (
              <div className="space-y-2 max-w-sm">
                <p className="text-sm font-semibold text-success dark:text-emerald-400 animate-pulse">
                  {scanStep || "Analyse en cours..."}
                </p>
                <div className="h-1.5 w-full bg-muted rounded-full overflow-hidden">
                  <div className="h-full bg-success animate-[pulse_1s_infinite] w-3/4 rounded-full" />
                </div>
              </div>
            ) : (
              <div>
                <p className="text-sm font-medium">
                  Choisissez la photo ou le PDF de la facture
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  Formats supportés : JPEG, PNG, WebP, PDF (Factures d&apos;achats, ventes, quittances d&apos;électricité, etc.)
                </p>
              </div>
            )}

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,application/pdf"
              onChange={handleFileChange}
              className="hidden"
              id="ocrFileInput"
              disabled={isScanning}
            />
            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleFileChange}
              className="hidden"
              id="ocrCameraInput"
              disabled={isScanning}
            />

            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => cameraInputRef.current?.click()}
                disabled={isScanning}
              >
                <Camera className="h-4 w-4 mr-1.5 text-success" />
                Prendre une photo (Smartphone)
              </Button>
              <Button
                type="button"
                variant="default"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
                disabled={isScanning}
                className="bg-success hover:bg-sidebar text-success-foreground"
              >
                <Upload className="h-4 w-4 mr-1.5" />
                Parcourir les fichiers
              </Button>
            </div>

            <details className="w-full max-w-xl pt-2 text-left">
              <summary className="cursor-pointer text-xs font-medium text-muted-foreground">Ou coller le texte d&apos;une facture</summary>
              <textarea
                value={texteColle}
                onChange={(e) => setTexteColle(e.target.value)}
                rows={6}
                aria-label="Texte de la facture"
                className="mt-2 w-full rounded-md border border-input bg-card p-2 font-mono text-xs text-foreground"
              />
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="mt-2"
                disabled={isScanning || !texteColle.trim()}
                onClick={() => { setPreviewImage(null); void triggerAnalysis({ text: texteColle }); }}
              >
                Lire ce texte
              </Button>
            </details>
          </div>
        </CardContent>
      </Card>

      {/* ─── RÉSULTATS D'EXTRACTION (DOUBLE COLONNE) ──────────────────────── */}
      {analysis && (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* COLONNE GAUCHE (5 cols) : FACTURE EXTRAITE & ARTICLES */}
          <div className="min-w-0 lg:col-span-5 space-y-4">
            <Card className="border-t-4 border-t-success">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex rounded-md border border-input p-0.5" role="group" aria-label="Sens de la facture">
                    {(["ACHAT", "VENTE"] as const).map((t) => (
                      <button
                        key={t}
                        type="button"
                        aria-pressed={analysis.invoice.type === t}
                        onClick={() => changerSens(t)}
                        className={cn("rounded px-3 py-1 text-xs font-semibold", analysis.invoice.type === t ? "bg-success text-success-foreground" : "text-muted-foreground")}
                      >
                        {t === "ACHAT" ? "Achat" : "Vente"}
                      </button>
                    ))}
                  </div>
                  <Badge variant="secondary" className="text-[10px]">{analysis.modelUsed}</Badge>
                </div>
                <CardTitle className="mt-2 flex items-center gap-2 text-base">
                  <Building2 className="h-4 w-4 text-muted-foreground" />
                  Données de la facture
                </CardTitle>
                <CardDescription className="text-xs">Comparez avec la pièce et corrigez si besoin : l&apos;écriture suit.</CardDescription>
              </CardHeader>

              <CardContent className="space-y-4 text-xs">
                {(manques.length > 0 || analysis.alertes.some((a) => a.niveau === "ATTENTION")) && (
                  <ul className="space-y-1.5" aria-live="polite">
                    {manques.map((m) => (
                      <li key={m} className="flex gap-2 rounded-md border border-destructive/30 bg-destructive/10 p-2 text-destructive">
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {m}
                      </li>
                    ))}
                    {analysis.alertes.filter((a) => a.niveau === "ATTENTION").map((a) => (
                      <li key={a.message} className="flex gap-2 rounded-md border border-warning/30 bg-warning/10 p-2 text-foreground">
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warning" /> {a.message}
                      </li>
                    ))}
                  </ul>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <label className="col-span-2 space-y-1">
                    <span className="block text-muted-foreground">{analysis.invoice.type === "ACHAT" ? "Fournisseur" : "Client"}</span>
                    <input className={CHAMP} value={analysis.invoice.tiers} placeholder="À saisir" onChange={(e) => corriger({ tiers: e.target.value })} />
                  </label>
                  <label className="space-y-1">
                    <span className="block text-muted-foreground">Numéro de facture</span>
                    <input className={cn(CHAMP, "font-mono")} value={analysis.invoice.numeroPiece} placeholder="À saisir" onChange={(e) => corriger({ numeroPiece: e.target.value })} />
                  </label>
                  <label className="space-y-1">
                    <span className="block text-muted-foreground">Date</span>
                    <input type="date" className={CHAMP} value={analysis.invoice.date} onChange={(e) => corriger({ date: e.target.value })} />
                  </label>
                  <label className="space-y-1">
                    <span className="block text-muted-foreground">NIF {analysis.invoice.type === "ACHAT" ? "du fournisseur" : "du client"}</span>
                    <input className={cn(CHAMP, "font-mono")} value={analysis.invoice.nif ?? ""} placeholder="Non lu" onChange={(e) => corriger({ nif: e.target.value || undefined })} />
                  </label>
                  <label className="space-y-1">
                    <span className="block text-muted-foreground">Règlement</span>
                    <select className={CHAMP} value={analysis.invoice.modePaiement} onChange={(e) => corriger({ modePaiement: e.target.value as ModePaiement })}>
                      {Object.entries(REGLEMENTS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                    </select>
                  </label>
                  {analysis.invoice.type === "ACHAT" && (
                    <label className="col-span-2 space-y-1">
                      <span className="block text-muted-foreground">Nature de l&apos;achat</span>
                      <select className={CHAMP} value={analysis.invoice.natureAchat} onChange={(e) => corriger({ natureAchat: e.target.value as NatureAchat })}>
                        {Object.entries(COMPTES_ACHAT).map(([k, v]) => <option key={k} value={k}>{v.compte} · {v.libelle}</option>)}
                      </select>
                    </label>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-2 rounded-lg border bg-muted/20 p-3">
                  <ChampMontant libelle="Hors taxe" valeur={analysis.invoice.montantHT} onChange={(n) => corriger({ montantHT: n })} />
                  <ChampMontant libelle={`TVA (${analysis.invoice.tauxTVA.toLocaleString("fr-FR")} %)`} valeur={analysis.invoice.montantTVA} onChange={(n) => corriger({ montantTVA: n })} />
                  <ChampMontant libelle="Total TTC" valeur={analysis.invoice.montantTTC} onChange={(n) => corriger({ montantTTC: n })} />
                </div>

                {/* Articles, qui alimentent le Workspace BI */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 font-semibold">
                      <TrendingUp className="h-3.5 w-3.5 text-success" />
                      Articles pour l&apos;analyse ({analysis.invoice.articles.length})
                    </span>
                    <Button type="button" variant="ghost" size="sm" className="h-7 text-xs" onClick={() => corriger({ articles: [...analysis.invoice.articles, { designation: "", quantity: 1, puHT: 0, totalHT: 0 }] })}>
                      Ajouter
                    </Button>
                  </div>
                  {analysis.invoice.articles.length === 0 && <p className="text-muted-foreground">Aucun article lu : l&apos;écriture reste possible, mais l&apos;analyse par article ne sera pas alimentée.</p>}
                  {analysis.invoice.articles.map((art, i) => (
                    <div key={i} className="grid grid-cols-[1fr_3.5rem_5.5rem_1.75rem] items-center gap-1.5">
                      <input aria-label="Désignation" className={CHAMP} value={art.designation} onChange={(e) => corrigerArticle(i, { designation: e.target.value })} />
                      <input aria-label="Quantité" type="number" min={1} className={cn(CHAMP, "text-right font-mono")} value={art.quantity} onChange={(e) => corrigerArticle(i, { quantity: Math.max(0, Math.round(Number(e.target.value))) })} />
                      <input aria-label="Prix unitaire hors taxe" inputMode="numeric" className={cn(CHAMP, "text-right font-mono")} value={art.puHT ? formatAmount(art.puHT) : ""} onChange={(e) => corrigerArticle(i, { puHT: Number(e.target.value.replace(/\D/g, "").slice(0, 13)) })} />
                      <button type="button" aria-label="Retirer l'article" className="h-8 text-muted-foreground hover:text-destructive" onClick={() => corriger({ articles: analysis.invoice.articles.filter((_, k) => k !== i) })}>×</button>
                    </div>
                  ))}
                </div>

                {analysis.mentions.length > 0 && (
                  <details className="rounded-lg border p-3">
                    <summary className="cursor-pointer font-semibold">
                      Mentions de la facture normalisée : {analysis.mentions.filter((m) => m.etat === "PRESENTE").length} lues sur {analysis.mentions.length}
                    </summary>
                    <ul className="mt-2 space-y-1">
                      {analysis.mentions.map((m) => (
                        <li key={m.code} className="flex items-center justify-between gap-2">
                          <span>{m.libelle}</span>
                          <span className={cn("shrink-0 font-semibold", m.etat === "PRESENTE" ? "text-success" : "text-warning")}>
                            {m.etat === "PRESENTE" ? "Lue" : m.etat === "ABSENTE" ? "Non lue" : "À vérifier sur la pièce"}
                          </span>
                        </li>
                      ))}
                    </ul>
                    <p className="mt-2 text-[11px] text-muted-foreground">Liste de l&apos;article 64 du livre des procédures fiscales du Togo. « Non lue » ne veut pas dire absente : vérifiez la pièce.</p>
                  </details>
                )}
              </CardContent>
            </Card>
          </div>

          {/* COLONNE DROITE (7 cols) : PROPOSITION ÉCRITURE SYSCOHADA & ACTIONS */}
          <div className="min-w-0 lg:col-span-7 space-y-4">
            <Card className="min-w-0 border-t-4 border-t-primary">
              <CardHeader className="pb-3 flex flex-row flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <CardTitle className="text-base">Proposition d&apos;écriture SYSCOHADA</CardTitle>
                    <Badge variant="outline" className="font-mono text-xs">
                      Journal : {analysis.proposal.journal}
                    </Badge>
                  </div>
                  <CardDescription className="text-xs mt-1">
                    Préparée d&apos;après les données de gauche, à valider par votre comptable.
                  </CardDescription>
                </div>

                {/* Badge d'équilibre */}
                <div
                  className={cn(
                    "px-3 py-1.5 rounded-full text-xs font-bold flex items-center gap-1.5 shadow-sm",
                    isBalanced
                      ? "bg-success/15 text-success dark:bg-green-950 dark:text-green-300"
                      : "bg-destructive/15 text-destructive dark:bg-red-950 dark:text-red-300"
                  )}
                >
                  {isBalanced ? (
                    <>
                      <CheckCircle2 className="h-4 w-4" />
                      Équilibrée (0 F d&apos;écart)
                    </>
                  ) : (
                    <>
                      <AlertTriangle className="h-4 w-4" />
                      Écart : {formatAmount(balanceDiff)} FCFA
                    </>
                  )}
                </div>
              </CardHeader>

              <CardContent className="space-y-4">
                {/* Tableau des écritures modifiables */}
                <div className="rounded-lg border overflow-hidden">
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-muted/40">
                        <TableHead className="w-24 font-mono text-xs">Compte</TableHead>
                        <TableHead className="text-xs">Libellé d&apos;écriture</TableHead>
                        <TableHead className="w-28 text-right font-mono text-xs">Débit (FCFA)</TableHead>
                        <TableHead className="w-28 text-right font-mono text-xs">Crédit (FCFA)</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {editableLines.map((line, lIdx) => (
                        <TableRow key={lIdx}>
                          <TableCell className="font-mono text-xs font-bold text-primary">
                            {line.accountCode}
                          </TableCell>
                          <TableCell className="text-xs">{line.libelle}</TableCell>
                          <TableCell className="text-right font-mono text-xs font-semibold text-destructive dark:text-red-400 tabular-nums">
                            {line.debit > 0 ? formatAmount(line.debit) : "—"}
                          </TableCell>
                          <TableCell className="text-right font-mono text-xs font-semibold text-success dark:text-emerald-400 tabular-nums">
                            {line.credit > 0 ? formatAmount(line.credit) : "—"}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                    <TableFooter>
                      <TableRow className="font-bold text-xs bg-muted/60">
                        <TableCell colSpan={2}>Totaux généraux de la pièce</TableCell>
                        <TableCell className="text-right font-mono text-destructive dark:text-red-400 tabular-nums">
                          {formatAmount(totalDebit)}
                        </TableCell>
                        <TableCell className="text-right font-mono text-success dark:text-emerald-400 tabular-nums">
                          {formatAmount(totalCredit)}
                        </TableCell>
                      </TableRow>
                    </TableFooter>
                  </Table>
                </div>

                {/* Option Synchronisation Workspace BI */}
                <div className="flex items-center space-x-2.5 rounded-lg border bg-muted/20 p-3">
                  <input
                    type="checkbox"
                    id="syncWithBi"
                    checked={syncWithBi}
                    onChange={(e) => setSyncWithBi(e.target.checked)}
                    className="h-4 w-4 rounded border-border text-success focus:ring-success/60 cursor-pointer"
                  />
                  <label htmlFor="syncWithBi" className="text-xs text-muted-foreground cursor-pointer">
                    <span className="font-semibold text-foreground">Synchroniser directement avec le Workspace BI :</span>{" "}
                    Enregistrer les articles, volumes et marges pour mettre à jour les statistiques sans ressaisie Excel.
                  </label>
                </div>

                {/* Boutons d'actions métier */}
                <div className="flex flex-wrap items-center gap-3 pt-2">
                  {onTransferToManual && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        onTransferToManual({
                          journal: analysis.proposal.journal,
                          date: analysis.proposal.date,
                          piece: analysis.proposal.piece,
                          lines: editableLines,
                        })
                      }
                      className="text-xs"
                    >
                      <Edit3 className="h-3.5 w-3.5 mr-1.5" />
                      Modifier dans la saisie manuelle
                    </Button>
                  )}

                  <div className="flex flex-wrap items-center gap-2">
                    {/* Bouton Brouillon : pour commerçant / boutiquier */}
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      disabled={isSaving || !isBalanced || manques.length > 0}
                      onClick={() => handleSave("BROUILLON")}
                      className="text-xs"
                    >
                      {isSaving ? <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" /> : <FileText className="h-3.5 w-3.5 mr-1.5" />}
                      Enregistrer en brouillon
                    </Button>

                    {/* Bouton Valider : certifier l'écriture */}
                    <Button
                      type="button"
                      variant="default"
                      size="sm"
                      disabled={isSaving || !isBalanced || manques.length > 0}
                      onClick={() => handleSave("VALIDE")}
                      className="bg-success hover:bg-sidebar text-success-foreground text-xs font-semibold"
                    >
                      {isSaving ? (
                        <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                      ) : (
                        <Check className="h-3.5 w-3.5 mr-1.5" />
                      )}
                      Valider & Imputer
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
