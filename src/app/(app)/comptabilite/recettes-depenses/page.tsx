"use client";

/**
 * Système minimal de trésorerie (SMT) : livre des recettes et des dépenses.
 * Chaque saisie devient une écriture équilibrée (caisse ou banque contre la nature),
 * enregistrée par l'API des écritures : balance, grand livre et états restent justes.
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatAmount, formatDate, cn } from "@/lib/utils";
import { api, ApiException } from "@/lib/api-client";
import { toast } from "sonner";
import { AlertTriangle, ArrowDownCircle, ArrowUpCircle, Info, RefreshCw, Wallet } from "lucide-react";
import {
  NATURES_SMT,
  LIBELLES_CATEGORIE_SMT,
  construireEcritureSmt,
  MouvementSmtError,
  type EligibiliteSmt,
  type MoyenSmt,
  type SensSmt,
  type SyntheseTresorerie,
  type SystemeComptable,
} from "@/lib/systeme-comptable";

type Reponse = SyntheseTresorerie & {
  exercice: string;
  exercicesDisponibles: number[];
  systemeComptable: SystemeComptable;
  eligibilite: EligibiliteSmt;
};

const aujourdhui = () => new Date().toISOString().slice(0, 10);

export default function RecettesDepensesPage() {
  const [exercice, setExercice] = useState<string>("");
  const [data, setData] = useState<Reponse | null>(null);
  const [chargement, setChargement] = useState(true);
  const [envoi, setEnvoi] = useState(false);

  const [sens, setSens] = useState<SensSmt>("RECETTE");
  const natures = useMemo(() => NATURES_SMT.filter((n) => n.sens === sens), [sens]);
  const [nature, setNature] = useState<string>(NATURES_SMT[0].code);
  const [moyen, setMoyen] = useState<MoyenSmt>("CAISSE");
  const [montant, setMontant] = useState("");
  const [date, setDate] = useState(aujourdhui());
  const [piece, setPiece] = useState("");
  const [libelle, setLibelle] = useState("");

  useEffect(() => {
    if (!natures.some((n) => n.code === nature)) setNature(natures[0].code);
  }, [natures, nature]);

  const charger = useCallback(async (ex?: string) => {
    setChargement(true);
    try {
      const q = ex ? `?exercice=${encodeURIComponent(ex)}` : "";
      const r = await api.get<Reponse>(`/accounting/tresorerie-smt${q}`);
      setData(r);
      setExercice(r.exercice);
    } catch {
      toast.error("Impossible de charger le livre des recettes et des dépenses");
    } finally {
      setChargement(false);
    }
  }, []);

  useEffect(() => {
    charger();
  }, [charger]);

  const enregistrer = async (e: React.FormEvent) => {
    e.preventDefault();
    let ecriture;
    try {
      ecriture = construireEcritureSmt({ nature, moyen, montant: Number(montant.replace(/\s/g, "")), date, piece, libelle });
    } catch (err) {
      toast.error(err instanceof MouvementSmtError ? err.message : "Saisie invalide");
      return;
    }
    setEnvoi(true);
    try {
      await api.post("/accounting/ecritures", ecriture);
      toast.success(sens === "RECETTE" ? "Recette enregistrée" : "Dépense enregistrée");
      setMontant("");
      setPiece("");
      setLibelle("");
      await charger(date.slice(0, 4));
    } catch (err) {
      toast.error(err instanceof ApiException ? err.message : "Enregistrement impossible");
    } finally {
      setEnvoi(false);
    }
  };

  const elig = data?.eligibilite;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Recettes et dépenses</h1>
          <p className="text-sm text-muted-foreground">
            Système minimal de trésorerie (SYSCOHADA) : notez chaque entrée et chaque sortie d'argent.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            aria-label="Exercice"
            value={exercice}
            onChange={(e) => charger(e.target.value)}
            className="rounded-md border border-border bg-card px-3 py-2 text-sm"
          >
            {(data?.exercicesDisponibles ?? []).map((y) => (
              <option key={y} value={String(y)}>Exercice {y}</option>
            ))}
          </select>
          <Button variant="outline" size="sm" onClick={() => charger(exercice)} disabled={chargement}>
            <RefreshCw className={cn("h-4 w-4", chargement && "animate-spin")} />
          </Button>
        </div>
      </div>

      {data && data.systemeComptable !== "SMT" && (
        <div className="flex gap-2 rounded-md border border-border bg-muted/40 p-3 text-sm">
          <Info className="h-4 w-4 mt-0.5 shrink-0" />
          <span>
            Ce dossier tient le système {data.systemeComptable === "SYCEBNL" ? "SYCEBNL" : "normal"}. Ce livre reste
            consultable ; pour l'utiliser comme comptabilité principale, choisissez le système minimal dans la{" "}
            <Link href="/parametres/entreprise" className="underline">fiche entreprise</Link>.
          </span>
        </div>
      )}

      {elig && !elig.eligible && (
        <div role="alert" className="flex gap-2 rounded-md border border-warning/40 bg-warning/10 p-3 text-sm">
          <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0 text-warning" />
          <span>
            Chiffre d'affaires {data?.exercice} : {formatAmount(elig.chiffreAffaires)} F CFA, au-dessus du seuil du système
            minimal pour le secteur {LIBELLES_CATEGORIE_SMT[elig.categorie]} ({formatAmount(elig.seuil)} F CFA). Le dossier
            devrait passer au système normal : parlez-en à votre comptable.
          </span>
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-4">
        {[
          { t: "Solde au 1er janvier", v: data?.soldeOuverture ?? 0, i: Wallet },
          { t: "Recettes", v: data?.totalRecettes ?? 0, i: ArrowDownCircle },
          { t: "Dépenses", v: data?.totalDepenses ?? 0, i: ArrowUpCircle },
          { t: "Solde au 31 décembre", v: data?.soldeCloture ?? 0, i: Wallet },
        ].map(({ t, v, i: I }) => (
          <Card key={t}>
            <CardContent className="pt-5">
              <div className="flex items-center gap-2 text-xs text-muted-foreground"><I className="h-4 w-4" />{t}</div>
              <div className={cn("mt-1 text-xl font-bold tabular-nums", v < 0 && "text-destructive")}>{formatAmount(v)} F</div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <CardHeader>
            <CardTitle>Nouvelle saisie</CardTitle>
            <CardDescription>Un reçu ou une facture = une ligne.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={enregistrer} className="space-y-3 text-sm">
              <div className="grid grid-cols-2 gap-2">
                {(["RECETTE", "DEPENSE"] as SensSmt[]).map((s) => (
                  <Button key={s} type="button" variant={sens === s ? "default" : "outline"} onClick={() => setSens(s)}>
                    {s === "RECETTE" ? "Recette" : "Dépense"}
                  </Button>
                ))}
              </div>
              <label className="block">
                <span className="text-xs text-muted-foreground">Nature</span>
                <select value={nature} onChange={(e) => setNature(e.target.value)} className="mt-1 w-full rounded-md border border-border bg-card px-3 py-2">
                  {natures.map((n) => <option key={n.code} value={n.code}>{n.libelle}</option>)}
                </select>
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label className="block">
                  <span className="text-xs text-muted-foreground">Montant (F CFA)</span>
                  <input inputMode="numeric" required value={montant} onChange={(e) => setMontant(e.target.value)} className="mt-1 w-full rounded-md border border-border bg-card px-3 py-2" />
                </label>
                <label className="block">
                  <span className="text-xs text-muted-foreground">Payé par</span>
                  <select value={moyen} onChange={(e) => setMoyen(e.target.value as MoyenSmt)} className="mt-1 w-full rounded-md border border-border bg-card px-3 py-2">
                    <option value="CAISSE">Caisse (espèces)</option>
                    <option value="BANQUE">Banque</option>
                    <option value="TMONEY">T-Money</option>
                  </select>
                </label>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <label className="block">
                  <span className="text-xs text-muted-foreground">Date</span>
                  <input type="date" required value={date} onChange={(e) => setDate(e.target.value)} className="mt-1 w-full rounded-md border border-border bg-card px-3 py-2" />
                </label>
                <label className="block">
                  <span className="text-xs text-muted-foreground">N° de reçu</span>
                  <input required value={piece} onChange={(e) => setPiece(e.target.value)} className="mt-1 w-full rounded-md border border-border bg-card px-3 py-2" />
                </label>
              </div>
              <label className="block">
                <span className="text-xs text-muted-foreground">Description (facultatif)</span>
                <input value={libelle} onChange={(e) => setLibelle(e.target.value)} className="mt-1 w-full rounded-md border border-border bg-card px-3 py-2" />
              </label>
              <Button type="submit" className="w-full" disabled={envoi}>
                {envoi ? "Enregistrement…" : "Enregistrer"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Totaux par nature</CardTitle>
            <CardDescription>
              Résultat de trésorerie (recettes moins dépenses d'activité, sans apports, emprunts ni matériel) :{" "}
              <strong className={cn("tabular-nums", (data?.resultatTresorerie ?? 0) < 0 && "text-destructive")}>
                {formatAmount(data?.resultatTresorerie ?? 0)} F CFA
              </strong>
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow><TableHead>Nature</TableHead><TableHead className="text-right">Recettes</TableHead><TableHead className="text-right">Dépenses</TableHead></TableRow>
              </TableHeader>
              <TableBody>
                {(data?.parCategorie ?? []).map((c) => (
                  <TableRow key={c.categorie}>
                    <TableCell>{c.categorie}</TableCell>
                    <TableCell className="text-right tabular-nums">{c.recette ? formatAmount(c.recette) : "—"}</TableCell>
                    <TableCell className="text-right tabular-nums">{c.depense ? formatAmount(c.depense) : "—"}</TableCell>
                  </TableRow>
                ))}
                {data && data.parCategorie.length === 0 && (
                  <TableRow><TableCell colSpan={3} className="text-center text-muted-foreground">Aucune recette ni dépense sur cet exercice.</TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Livre des recettes et des dépenses {data?.exercice}</CardTitle>
          <CardDescription>Toutes les entrées et sorties de caisse et de banque validées, y compris celles saisies ailleurs.</CardDescription>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead><TableHead>Reçu</TableHead><TableHead>Description</TableHead><TableHead>Nature</TableHead>
                <TableHead>Moyen</TableHead><TableHead className="text-right">Recette</TableHead><TableHead className="text-right">Dépense</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(data?.lignes ?? []).map((l, i) => (
                <TableRow key={`${l.id}-${i}`}>
                  <TableCell className="whitespace-nowrap">{formatDate(l.date)}</TableCell>
                  <TableCell>{l.piece}</TableCell>
                  <TableCell>{l.libelle}</TableCell>
                  <TableCell><Badge variant="outline">{l.categorie}</Badge></TableCell>
                  <TableCell>{l.moyen === "CAISSE" ? "Caisse" : l.moyen === "BANQUE" ? "Banque" : l.moyen === "TMONEY" ? "T-Money" : "Autre"}</TableCell>
                  <TableCell className="text-right tabular-nums">{l.recette ? formatAmount(l.recette) : ""}</TableCell>
                  <TableCell className="text-right tabular-nums">{l.depense ? formatAmount(l.depense) : ""}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
