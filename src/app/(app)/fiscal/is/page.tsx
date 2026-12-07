"use client";

import { authFetch } from "@/lib/api-client";
import { useState, useEffect } from "react";
import { toast } from "sonner";
import {
  Card, CardContent, CardHeader, CardTitle, CardDescription,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { formatAmount } from "@/lib/utils";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { Building, Download, Calendar, Info, Calculator, RefreshCw, CheckCircle2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { calculateTogoIS } from "@/lib/fiscal/togo-rules";
import { useAuth } from "@/lib/auth-context";

type TabType = "simulation" | "acomptes";

type IsApiData = {
  tenant: { name: string; nif: string; regime: string };
  exercice: string;
  exercicePrecedentDisponible: boolean;
  calculation: {
    chiffreAffairesHt: number;
    totalProduits?: number;
    totalCharges?: number;
    resultatComptable: number;
    resultatFiscal: number;
    isTheorique: number;
    mfpTheorique: number;
    impotExigible: number;
    impotRetenu: "IS" | "MFP";
    acompte1: number;
    acompte2: number;
    acompte3: number;
    acompte4: number;
  };
};

export default function IsPage() {
  const [tab, setTab] = useState<TabType>("simulation");
  const { user, currentTenantId } = useAuth();
  const nomDossier = user?.tenants.find((t) => t.id === currentTenantId)?.name ?? "Dossier";
  const [exercice, setExercice] = useState(new Date().getFullYear().toString());

  // Données chargées depuis la comptabilité
  const [apiData, setApiData] = useState<IsApiData | null>(null);
  const [loadingApi, setLoadingApi] = useState(false);
  const [hasApiData, setHasApiData] = useState(false);

  // Inputs simulateur (pré-remplis depuis l'API, modifiables)
  const [ca, setCa] = useState(0);
  const [produits, setProduits] = useState(0);
  const [charges, setCharges] = useState(0);
  const [reintegrations, setReintegrations] = useState(0);
  const [deductions, setDeductions] = useState(0);
  const [impotN1, setImpotN1] = useState(0);

  async function loadFromApi() {
    setLoadingApi(true);
    try {
      const res = await authFetch(`/api/v1/fiscal/is?exercice=${exercice}`);
      if (!res.ok) throw new Error("Erreur API");
      const data: IsApiData = await res.json();
      setApiData(data);
      setHasApiData(true);
      // Pré-remplir depuis la comptabilité
      const c = data.calculation;
      setCa(c.chiffreAffairesHt || 0);
      if (c.totalProduits !== undefined && c.totalCharges !== undefined) {
        setProduits(c.totalProduits);
        setCharges(c.totalCharges);
      } else {
        // Fallback états financiers
        try {
          const efRes = await authFetch(`/api/v1/accounting/etats-financiers?exercice=${exercice}`);
          if (efRes.ok) {
            const ef = await efRes.json();
            if (ef.compteResultat) {
              setProduits(ef.compteResultat.totalProduits || 0);
              setCharges(ef.compteResultat.totalCharges || 0);
            }
          }
        } catch {
          // Silencieux
        }
      }
      toast.success(`Données comptables ${exercice} chargées — ${data.tenant.name}`);
    } catch (err) {
      toast.error("Impossible de charger les données comptables");
    } finally {
      setLoadingApi(false);
    }
  }

  useEffect(() => {
    loadFromApi();
  }, []);

  const result = calculateTogoIS({
    chiffreAffairesHt: ca,
    totalProduits: produits,
    totalCharges: charges,
    reintegrationsFiscales: reintegrations,
    deductionsFiscales: deductions,
    impotExercicePrecedent: impotN1 > 0 ? impotN1 : undefined,
  });

  const totalAcomptes = impotN1;

  async function exporterPdf() {
    try {
      const { exportIsDeclarationPdf } = await import("@/lib/export/pdf-generator");
      exportIsDeclarationPdf(apiData?.tenant.name || nomDossier, exercice, result);
      toast.success("Liquidation IS / MFP téléchargée.");
    } catch {
      toast.error("La génération du PDF a échoué.");
    }
  }
  const soldeAprilN1 = Math.max(0, result.impotExigible - totalAcomptes);

  return (
    <div className="space-y-6">
      {/* En-tête */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-lg font-semibold flex items-center gap-2">
              <Building className="h-5 w-5 text-primary" /> Impôt sur les Sociétés (IS 27%) &amp; MFP
            </h2>
            <Badge variant="outline" className="border-primary/40 text-primary text-xs">
              CGI Togo art. 113 &amp; 120 — Règle Max(IS, MFP)
            </Badge>
            {hasApiData && (
              <Badge className="bg-success text-success-foreground text-xs gap-1 hover:bg-success">
                <CheckCircle2 className="h-3 w-3" /> Données comptables réelles
              </Badge>
            )}
          </div>
          <p className="text-sm text-muted-foreground mt-0.5">
            Résultat fiscal calculé depuis vos écritures SYSCOHADA (Classes 6 & 7)
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-2">
            <Label htmlFor="exercice-is" className="text-sm shrink-0">Exercice :</Label>
            <Input
              id="exercice-is"
              type="number"
              value={exercice}
              onChange={(e) => setExercice(e.target.value)}
              className="w-24 font-mono text-sm"
              min={2020}
              max={2030}
            />
          </div>
          <Button variant="outline" size="sm" onClick={loadFromApi} disabled={loadingApi}>
            <RefreshCw className={cn("h-4 w-4 mr-1", loadingApi && "animate-spin")} />
            Actualiser
          </Button>
          <Button size="sm" onClick={exporterPdf}>
            <Download className="h-4 w-4" /> Liquidation IS / MFP (PDF)
          </Button>
        </div>
      </div>

      {/* Bandeau info connexion */}
      {hasApiData && (
        <div className="rounded-lg bg-success/10 border border-success/30 p-3 flex items-start gap-3 text-sm text-success">
          <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-success" />
          <div>
            <p className="font-semibold">Base de calcul issue de vos écritures comptables SYSCOHADA — Exercice {exercice}</p>
            <p className="text-xs mt-0.5">
              CA HT : comptes 70x. Produits : Classe 7. Charges : Classe 6.
              Modifiez les réintégrations et déductions fiscales dans le simulateur ci-dessous.
            </p>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="flex border-b space-x-6">
        {([
          { key: "simulation", label: "Simulateur IS / MFP" },
          { key: "acomptes", label: "Calendrier des acomptes" },
        ] as { key: TabType; label: string }[]).map(({ key, label }) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={cn(
              "pb-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap",
              tab === key ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {/* ─── Onglet Simulation ─── */}
      {tab === "simulation" && (
        <div className="grid lg:grid-cols-2 gap-6">
          {/* Inputs */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Calculator className="h-4 w-4 text-primary" /> Données de l&apos;exercice {exercice}
              </CardTitle>
              <CardDescription>
                {hasApiData
                  ? "Pré-remplis depuis vos écritures SYSCOHADA. Ajustez les corrections extra-comptables."
                  : "Saisir les données comptables pour obtenir le résultat fiscal"}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="ca">Chiffre d&apos;affaires HT (comptes 70x) — FCFA</Label>
                <Input id="ca" type="number" step="100000" min={0} value={ca}
                  onChange={(e) => setCa(Math.max(0, Number(e.target.value)))} className="font-mono" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="produits">Total produits Classe 7 (FCFA)</Label>
                  <Input id="produits" type="number" step="100000" min={0} value={produits}
                    onChange={(e) => setProduits(Math.max(0, Number(e.target.value)))} className="font-mono" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="charges">Total charges Classe 6 (FCFA)</Label>
                  <Input id="charges" type="number" step="100000" min={0} value={charges}
                    onChange={(e) => setCharges(Math.max(0, Number(e.target.value)))} className="font-mono" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="reintegrations">Réintégrations fiscales (charges non déductibles)</Label>
                  <Input id="reintegrations" type="number" step="10000" min={0} value={reintegrations}
                    onChange={(e) => setReintegrations(Math.max(0, Number(e.target.value)))} className="font-mono" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="deductions">Déductions fiscales (produits non imposables)</Label>
                  <Input id="deductions" type="number" step="10000" min={0} value={deductions}
                    onChange={(e) => setDeductions(Math.max(0, Number(e.target.value)))} className="font-mono" />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="impot-n1">Impôt exercice N-1 (base calcul acomptes)</Label>
                <Input id="impot-n1" type="number" step="10000" min={0} value={impotN1}
                  onChange={(e) => setImpotN1(Math.max(0, Number(e.target.value)))} className="font-mono" />
                {apiData?.exercicePrecedentDisponible && (
                  <p className="text-xs text-success font-medium">✓ Exercice N-1 disponible dans la comptabilité</p>
                )}
              </div>

              <div className="rounded-lg bg-info/10 border border-info/30 p-3 text-xs text-info space-y-1">
                <p className="font-semibold flex items-center gap-1"><Info className="h-3.5 w-3.5" /> Règles CGI Togo appliquées</p>
                <p>• IS = Résultat fiscal × <strong>27%</strong></p>
                <p>• MFP = 1% du CA HT avec plancher de <strong>20 000 FCFA</strong> (art. 120)</p>
                <p>• Impôt dû = <strong>Max(IS, MFP)</strong></p>
                <p>• Résultat fiscal = Résultat comptable + Réintégrations − Déductions</p>
              </div>
            </CardContent>
          </Card>

          {/* Résultats */}
          <div className="space-y-4">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                  Passage au résultat fiscal
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-0">
                <div className="flex justify-between text-sm py-1.5 border-b">
                  <span className="text-muted-foreground">Résultat comptable (Produits − Charges)</span>
                  <span className={cn("font-mono font-medium", result.resultatComptable >= 0 ? "text-success" : "text-destructive")}>
                    {result.resultatComptable >= 0 ? "" : "−"}{formatAmount(Math.abs(result.resultatComptable))}
                  </span>
                </div>
                {reintegrations > 0 && (
                  <div className="flex justify-between text-sm py-1.5 border-b">
                    <span className="text-muted-foreground">+ Réintégrations fiscales</span>
                    <span className="font-mono text-destructive">+{formatAmount(reintegrations)}</span>
                  </div>
                )}
                {deductions > 0 && (
                  <div className="flex justify-between text-sm py-1.5 border-b">
                    <span className="text-muted-foreground">− Déductions fiscales</span>
                    <span className="font-mono text-success">−{formatAmount(deductions)}</span>
                  </div>
                )}
                <div className="flex justify-between text-sm py-2 font-semibold">
                  <span>= Résultat fiscal imposable</span>
                  <span className={cn("font-mono", result.resultatFiscal > 0 ? "text-foreground" : "text-warning")}>
                    {formatAmount(result.resultatFiscal)} FCFA
                    {result.resultatFiscal === 0 && " (Déficit — MFP s'applique)"}
                  </span>
                </div>
              </CardContent>
            </Card>

            {/* ── Bandeau pédagogique : cas déficit (IS = 0, MFP retenu) ── */}
            {result.impotRetenu === "MFP" && result.resultatFiscal <= 0 && (
              <div className="rounded-lg border border-warning/30 bg-warning/10 p-4 text-sm text-warning space-y-2">
                <p className="font-semibold flex items-center gap-2">
                  <Info className="h-4 w-4 shrink-0 text-warning" />
                  Pourquoi IS = 0 FCFA alors que le CA est de {formatAmount(ca)} FCFA ?
                </p>
                <div className="space-y-1 text-xs leading-relaxed">
                  <p>
                    <strong>L&apos;IS (27%) s&apos;applique au bénéfice fiscal, pas au chiffre d&apos;affaires.</strong>{" "}
                    Votre entreprise enregistre un <strong>déficit de {formatAmount(Math.abs(result.resultatComptable))} FCFA</strong>{" "}
                    (charges {formatAmount(charges)} FCFA &gt; produits {formatAmount(produits)} FCFA).
                  </p>
                  <p>
                    En l&apos;absence de bénéfice imposable, <strong>IS = Bénéfice × 27% = 0 × 27% = 0 FCFA</strong>{" "}
                    (CGI Togo art. 113).
                  </p>
                  <p>
                    Cependant, la loi impose un <strong>impôt minimum</strong> : le Minimum Forfaitaire de Perception (MFP),
                    calculé sur le chiffre d&apos;affaires HT à 1% — soit <strong>{formatAmount(result.mfpTheorique)} FCFA</strong>{" "}
                    (CGI art. 120). C&apos;est cet impôt qui est retenu et doit être versé à l&apos;OTR.
                  </p>
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-4">
              <Card className={result.impotRetenu === "IS" ? "border-primary bg-primary/5" : ""}>
                <CardHeader className="pb-2">
                  <div className="flex justify-between items-center">
                    <CardDescription className="text-xs font-semibold uppercase">IS au taux de 27%</CardDescription>
                    {result.impotRetenu === "IS" && <Badge variant="outline" className="border-success/60 text-success text-xs">Retenu</Badge>}
                  </div>
                  <CardTitle className="text-xl font-mono text-primary">{formatAmount(result.isTheorique)} FCFA</CardTitle>
                </CardHeader>
                <CardContent className="text-xs text-muted-foreground">
                  Base : {formatAmount(result.resultatFiscal)} FCFA × 27%
                </CardContent>
              </Card>

              <Card className={result.impotRetenu === "MFP" ? "border-warning/60 bg-warning/10" : ""}>
                <CardHeader className="pb-2">
                  <div className="flex justify-between items-center">
                    <CardDescription className="text-xs font-semibold uppercase">MFP (Min. Forfaitaire 1%)</CardDescription>
                    {result.impotRetenu === "MFP" && <Badge variant="outline" className="border-warning/60 text-warning text-xs">Retenu</Badge>}
                  </div>
                  <CardTitle className="text-xl font-mono text-warning">{formatAmount(result.mfpTheorique)} FCFA</CardTitle>
                </CardHeader>
                <CardContent className="text-xs text-muted-foreground">
                  1% × {formatAmount(ca)} (plancher 20 000 FCFA)
                </CardContent>
              </Card>
            </div>

            <Card className="border-2 border-primary">
              <CardHeader className="pb-2">
                <CardDescription className="text-xs font-semibold uppercase text-primary">
                  Impôt Dû Définitif — Max(IS, MFP)
                </CardDescription>
                <CardTitle className="text-2xl font-mono text-success">
                  {formatAmount(result.impotExigible)} FCFA
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                Retenu : <strong>{result.impotRetenu === "IS" ? "IS 27%" : "MFP 1% du CA (plancher)"}</strong>
                {" — "}exigible à l&apos;OTR — À déposer avant le 30 avril {Number(exercice) + 1}
              </CardContent>
            </Card>
          </div>

          {/* Tableau synthèse */}
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle className="text-base">Synthèse du résultat fiscal et de l&apos;impôt — Exercice {exercice}</CardTitle>
              <CardDescription>
                Conforme au modèle de Liasse Fiscale OTR — CGI Togo art. 113, 120, 121
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Rubrique</TableHead>
                    <TableHead className="text-right">Montant (FCFA)</TableHead>
                    <TableHead>Référence légale</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  <TableRow><TableCell className="font-medium">Chiffre d&apos;affaires HT</TableCell><TableCell className="text-right font-mono">{formatAmount(ca)}</TableCell><TableCell className="text-xs text-muted-foreground">Base MFP art. 120</TableCell></TableRow>
                  <TableRow><TableCell className="font-medium">Total Produits (Classe 7)</TableCell><TableCell className="text-right font-mono">{formatAmount(produits)}</TableCell><TableCell className="text-xs text-muted-foreground">SYSCOHADA</TableCell></TableRow>
                  <TableRow><TableCell className="font-medium">Total Charges (Classe 6)</TableCell><TableCell className="text-right font-mono">{formatAmount(charges)}</TableCell><TableCell className="text-xs text-muted-foreground">SYSCOHADA</TableCell></TableRow>
                  <TableRow><TableCell className="font-medium">Résultat comptable</TableCell><TableCell className={cn("text-right font-mono", result.resultatComptable < 0 ? "text-destructive" : "")}>{result.resultatComptable >= 0 ? formatAmount(result.resultatComptable) : `−${formatAmount(Math.abs(result.resultatComptable))}`}</TableCell><TableCell className="text-xs text-muted-foreground">Produits − Charges</TableCell></TableRow>
                  <TableRow className="bg-muted/20"><TableCell className="font-semibold">Résultat fiscal imposable</TableCell><TableCell className="text-right font-mono font-semibold">{formatAmount(result.resultatFiscal)}</TableCell><TableCell className="text-xs text-muted-foreground">Art. 113 CGI</TableCell></TableRow>
                  <TableRow><TableCell>IS théorique (27%)</TableCell><TableCell className="text-right font-mono">{formatAmount(result.isTheorique)}</TableCell><TableCell className="text-xs text-muted-foreground">Art. 113 — 27%</TableCell></TableRow>
                  <TableRow><TableCell>MFP théorique (1% du CA)</TableCell><TableCell className="text-right font-mono">{formatAmount(result.mfpTheorique)}</TableCell><TableCell className="text-xs text-muted-foreground">Art. 120 — 1% plancher 20 000</TableCell></TableRow>
                  <TableRow className="bg-primary/10 font-bold"><TableCell>Impôt dû définitif ({result.impotRetenu})</TableCell><TableCell className="text-right font-mono text-success">{formatAmount(result.impotExigible)}</TableCell><TableCell className="text-xs text-primary">Max(IS, MFP)</TableCell></TableRow>
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </div>
      )}

      {/* ─── Onglet Acomptes ─── */}
      {tab === "acomptes" && (
        <div className="space-y-4">
          <div className="rounded-lg bg-info/10 border border-info/30 p-4 text-sm text-info">
            <p className="font-semibold mb-1">Régime des acomptes provisionnels — CGI Togo art. 114</p>
            <p>
              L&apos;IS est réglé par <strong>4 acomptes égaux</strong> de 25% chacun de l&apos;impôt de l&apos;exercice précédent (N-1),
              suivis d&apos;une régularisation lors du dépôt de la liasse fiscale (avant le 30 avril N+1).
            </p>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Calendar className="h-4 w-4 text-primary" /> Calendrier de paiement des acomptes (Exercice {exercice})
              </CardTitle>
              <CardDescription>
                Base de calcul : Impôt N-1 = {formatAmount(impotN1)} FCFA → Acompte unitaire (25%) = {formatAmount(result.acompte1)} FCFA
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Échéance</TableHead>
                    <TableHead>Date limite légale</TableHead>
                    <TableHead>Fraction</TableHead>
                    <TableHead className="text-right">Montant (FCFA)</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {[
                    { label: "1er Acompte IS", date: `31 Mars ${exercice}`, fraction: "25% de l'impôt N-1", montant: result.acompte1 },
                    { label: "2ème Acompte IS", date: `30 Juin ${exercice}`, fraction: "25% de l'impôt N-1", montant: result.acompte2 },
                    { label: "3ème Acompte IS", date: `30 Septembre ${exercice}`, fraction: "25% de l'impôt N-1", montant: result.acompte3 },
                    { label: "4ème Acompte IS", date: `31 Décembre ${exercice}`, fraction: "25% de l'impôt N-1", montant: result.acompte4 },
                  ].map((row) => (
                    <TableRow key={row.label}>
                      <TableCell className="font-semibold">{row.label}</TableCell>
                      <TableCell className="text-sm">{row.date}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">{row.fraction}</TableCell>
                      <TableCell className="text-right font-mono text-sm">{formatAmount(row.montant)}</TableCell>
                    </TableRow>
                  ))}
                  <TableRow className="bg-muted/30 font-semibold">
                    <TableCell colSpan={3}>Total acomptes versés</TableCell>
                    <TableCell className="text-right font-mono">{formatAmount(result.acompte1 * 4)}</TableCell>
                  </TableRow>
                  <TableRow className="bg-primary/10 font-bold">
                    <TableCell>Solde de liquidation (Liasse fiscale)</TableCell>
                    <TableCell className="text-sm">30 Avril {Number(exercice) + 1}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">IS N − Total acomptes</TableCell>
                    <TableCell className="text-right font-mono text-success">{formatAmount(soldeAprilN1)}</TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
