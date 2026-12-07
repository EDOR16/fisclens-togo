"use client";

/**
 * Rapprochement bancaire : import d'un relevé CSV et appariement automatique avec
 * les mouvements comptabilisés du compte de banque (52x).
 * Le résultat est calculé dans le navigateur et n'est pas enregistré.
 */

import { useEffect, useMemo, useRef, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { formatAmount, formatDate, cn } from "@/lib/utils";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { RefreshCw, Upload, Info, FileDown } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api-client";
import {
  lireReleveCsv,
  rapprocher,
  choisirCandidat,
  type OperationReleve,
  type MouvementCompta,
  type ResultatRapprochement,
  type StatutRapprochement,
} from "@/lib/rapprochement";

type GrandLivreApi = {
  accountCode: string;
  accountName: string;
  availableAccounts: string[];
  lines: Array<{ id: string; date: string; piece: string; libelle: string; debit: number; credit: number }>;
};

const STATUTS: Record<StatutRapprochement, { label: string; cls: string }> = {
  RAPPROCHE: { label: "Rapproché", cls: "bg-success/15 text-success border-success/30" },
  AMBIGU: { label: "À choisir", cls: "bg-warning/15 text-warning border-warning/30" },
  RELEVE_SEUL: { label: "Absent en compta", cls: "bg-destructive/15 text-destructive border-destructive/30" },
  COMPTA_SEUL: { label: "Absent du relevé", cls: "bg-muted text-muted-foreground" },
};

const MODELE_CSV = "date;libelle;montant\n02/01/2026;Versement client SARL ABC;1180000\n05/01/2026;Loyer janvier;-250000\n";

export default function RapprochementPage() {
  const fileRef = useRef<HTMLInputElement>(null);
  const [comptes, setComptes] = useState<string[]>([]);
  const [compte, setCompte] = useState<string>("");
  const [mouvements, setMouvements] = useState<MouvementCompta[]>([]);
  const [nomCompte, setNomCompte] = useState("");
  const [chargement, setChargement] = useState(true);
  const [releve, setReleve] = useState<OperationReleve[]>([]);
  const [nomFichier, setNomFichier] = useState("");
  const [tolerance, setTolerance] = useState(5);
  const [resultat, setResultat] = useState<ResultatRapprochement | null>(null);
  const [filtre, setFiltre] = useState<StatutRapprochement | "TOUS">("TOUS");

  // Comptes de banque mouvementés
  useEffect(() => {
    (async () => {
      try {
        const r = await api.get<GrandLivreApi>("/accounting/grand-livre");
        const banques = r.availableAccounts.filter((c) => c.startsWith("52"));
        setComptes(banques);
        setCompte(banques[0] ?? "");
        if (banques.length === 0) setChargement(false);
      } catch {
        toast.error("Impossible de charger les comptes de banque.");
        setChargement(false);
      }
    })();
  }, []);

  // Mouvements comptabilisés du compte choisi
  useEffect(() => {
    if (!compte) return;
    (async () => {
      setChargement(true);
      try {
        const r = await api.get<GrandLivreApi>(`/accounting/grand-livre?accountCode=${encodeURIComponent(compte)}`);
        setNomCompte(r.accountName);
        setMouvements(
          r.lines.map((l) => ({ id: l.id, date: l.date, piece: l.piece, libelle: l.libelle, montant: l.debit - l.credit }))
        );
      } catch {
        toast.error(`Impossible de charger les mouvements du compte ${compte}.`);
      } finally {
        setChargement(false);
      }
    })();
  }, [compte]);

  // Recalcul automatique dès que relevé, compte ou tolérance changent
  useEffect(() => {
    setResultat(releve.length ? rapprocher(releve, mouvements, tolerance) : null);
  }, [releve, mouvements, tolerance]);

  async function importer(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    if (f.size > 5 * 1024 * 1024) {
      toast.error("Relevé trop volumineux (5 Mo maximum).");
      return;
    }
    const lecture = lireReleveCsv(await f.text());
    if (lecture.operations.length === 0) {
      toast.error(lecture.erreurs[0] ?? "Aucune opération lisible dans le fichier.");
      return;
    }
    setReleve(lecture.operations);
    setNomFichier(f.name);
    if (lecture.erreurs.length) toast.warning(`${lecture.operations.length} opération(s) importée(s), ${lecture.erreurs.length} ligne(s) ignorée(s).`);
    else toast.success(`${lecture.operations.length} opération(s) importée(s).`);
  }

  function telechargerModele() {
    const url = URL.createObjectURL(new Blob(["﻿" + MODELE_CSV], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "modele-releve-bancaire.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  const lignes = useMemo(
    () => (resultat?.lignes ?? []).map((l, i) => ({ l, i })).filter(({ l }) => filtre === "TOUS" || l.statut === filtre),
    [resultat, filtre]
  );
  const compte_ = (s: StatutRapprochement) => resultat?.lignes.filter((l) => l.statut === s).length ?? 0;
  const periode = releve.length
    ? `${formatDate([...releve].sort((a, b) => a.date.localeCompare(b.date))[0].date)} → ${formatDate(
        [...releve].sort((a, b) => b.date.localeCompare(a.date))[0].date
      )}`
    : "";

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <RefreshCw className="h-5 w-5 text-primary" /> Rapprochement bancaire
          </h2>
          <p className="text-sm text-muted-foreground">
            Concordance entre votre relevé bancaire (CSV) et les écritures validées du compte de banque
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Compte de banque"
            value={compte}
            onChange={(e) => setCompte(e.target.value)}
            disabled={comptes.length === 0}
            className="h-9 text-sm rounded-md border px-2 bg-background font-mono"
          >
            {comptes.length === 0 && <option value="">Aucun compte 52x</option>}
            {comptes.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <input ref={fileRef} type="file" accept=".csv,text/csv" className="hidden" onChange={importer} />
          <Button variant="outline" size="sm" onClick={telechargerModele}>
            <FileDown className="h-4 w-4 mr-1" /> Modèle CSV
          </Button>
          <Button size="sm" onClick={() => fileRef.current?.click()} disabled={!compte || chargement}>
            <Upload className="h-4 w-4 mr-1" /> Importer relevé CSV
          </Button>
        </div>
      </div>

      <div className="flex items-start gap-2 rounded-lg border bg-muted/20 p-3 text-xs text-muted-foreground">
        <Info className="h-4 w-4 shrink-0 mt-0.5" />
        <p>
          Format attendu : une ligne d&apos;en-tête avec <strong>date</strong>, <strong>libellé</strong> et soit{" "}
          <strong>montant</strong> (positif = entrée, négatif = sortie), soit <strong>débit</strong> et{" "}
          <strong>crédit</strong>. Séparateur « ; » ou « , ». Les opérations sont appariées à montant identique, à ±
          {tolerance} jours. Le rapprochement est calculé dans votre navigateur et <strong>n&apos;est pas enregistré</strong>{" "}
          : réimportez le relevé pour le refaire.
        </p>
      </div>

      <div className="grid sm:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="text-xs uppercase font-semibold">Mouvements du relevé</CardDescription>
            <CardTitle className="text-xl font-mono text-primary">{formatAmount(resultat?.totalReleve ?? 0)} FCFA</CardTitle>
            <p className="text-xs text-muted-foreground">{nomFichier ? `${nomFichier} · ${periode}` : "Aucun relevé importé"}</p>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="text-xs uppercase font-semibold">
              Mouvements comptables {compte && `(${compte})`}
            </CardDescription>
            <CardTitle className="text-xl font-mono">{formatAmount(resultat?.totalCompta ?? 0)} FCFA</CardTitle>
            <p className="text-xs text-muted-foreground truncate">
              {chargement ? "Chargement…" : resultat ? "Sur la période du relevé" : nomCompte || "—"}
            </p>
          </CardHeader>
        </Card>
        <Card className={cn(resultat && resultat.ecart !== 0 ? "border-warning/40 bg-warning/10" : "border-success/30 bg-success/10")}>
          <CardHeader className="pb-2">
            <CardDescription className="text-xs uppercase font-semibold">Écart à justifier</CardDescription>
            <CardTitle className={cn("text-xl font-mono", resultat && resultat.ecart !== 0 ? "text-warning" : "text-success")}>
              {formatAmount(resultat?.ecart ?? 0)} FCFA
            </CardTitle>
            <p className="text-xs text-muted-foreground">
              {resultat ? `${resultat.nbRapprochees} opération(s) rapprochée(s) sur ${releve.length}` : "—"}
            </p>
          </CardHeader>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 space-y-0">
          <div>
            <CardTitle className="text-base">Opérations à rapprocher</CardTitle>
            <CardDescription>
              {resultat
                ? "Les lignes « absentes en compta » sont à saisir ; « absentes du relevé » sont à vérifier (chèques non encaissés, erreurs)."
                : "Importez un relevé pour lancer l'appariement automatique."}
            </CardDescription>
          </div>
          {resultat && (
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              {(["TOUS", "RAPPROCHE", "AMBIGU", "RELEVE_SEUL", "COMPTA_SEUL"] as const).map((s) => (
                <button
                  key={s}
                  onClick={() => setFiltre(s)}
                  className={cn(
                    "px-2 py-1 rounded border font-mono",
                    filtre === s ? "bg-foreground text-background" : "bg-background hover:bg-muted"
                  )}
                >
                  {s === "TOUS" ? `Tous (${resultat.lignes.length})` : `${STATUTS[s].label} (${compte_(s)})`}
                </button>
              ))}
              <label className="ml-2 flex items-center gap-1 text-muted-foreground">
                Tolérance
                <select
                  value={tolerance}
                  onChange={(e) => setTolerance(Number(e.target.value))}
                  className="h-7 rounded border bg-background px-1 font-mono"
                >
                  {[0, 2, 5, 10, 15].map((t) => (
                    <option key={t} value={t}>
                      ±{t} j
                    </option>
                  ))}
                </select>
              </label>
            </div>
          )}
        </CardHeader>
        <CardContent className={cn(!resultat && "p-6")}>
          {!resultat ? (
            <div className="rounded-md border border-dashed border-border bg-muted/20 p-6 text-center">
              <p className="font-hand text-3xl">
                {comptes.length === 0 && !chargement ? "Aucun compte de banque mouvementé." : "Aucun relevé importé."}
              </p>
              <p className="mt-3 text-sm text-muted-foreground">
                {comptes.length === 0 && !chargement
                  ? "Saisissez et validez des écritures sur un compte 52x (banque) pour pouvoir les rapprocher."
                  : "Exportez le relevé depuis votre banque au format CSV, puis cliquez sur « Importer relevé CSV »."}
              </p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Statut</TableHead>
                  <TableHead>Relevé</TableHead>
                  <TableHead className="text-right">Montant</TableHead>
                  <TableHead>Écriture comptable</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {lignes.map(({ l, i }) => {
                  const montant = l.releve?.montant ?? l.compta?.montant ?? 0;
                  return (
                    <TableRow key={i}>
                      <TableCell>
                        <Badge variant="outline" className={cn("text-[10px]", STATUTS[l.statut].cls)}>
                          {STATUTS[l.statut].label}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs">
                        {l.releve ? (
                          <>
                            <span className="font-mono">{formatDate(l.releve.date)}</span> · {l.releve.libelle || "—"}
                          </>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell className={cn("text-right font-mono text-xs", montant < 0 ? "text-destructive" : "text-success")}>
                        {formatAmount(montant)}
                      </TableCell>
                      <TableCell className="text-xs">
                        {l.compta ? (
                          <>
                            <span className="font-mono">{formatDate(l.compta.date)}</span> · {l.compta.piece} · {l.compta.libelle}
                            {l.ecartJours ? <span className="text-muted-foreground"> (±{l.ecartJours} j)</span> : null}
                          </>
                        ) : l.statut === "AMBIGU" ? (
                          <select
                            aria-label="Choisir l'écriture"
                            defaultValue=""
                            onChange={(e) => e.target.value && setResultat((r) => (r ? choisirCandidat(r, i, e.target.value) : r))}
                            className="h-7 max-w-[320px] rounded border bg-background px-1 text-xs"
                          >
                            <option value="">Choisir parmi {l.candidats?.length} écritures…</option>
                            {l.candidats?.map((c) => (
                              <option key={c.id} value={c.id}>
                                {formatDate(c.date)} · {c.piece} · {c.libelle}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
