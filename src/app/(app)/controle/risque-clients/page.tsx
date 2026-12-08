"use client";

import { authFetch } from "@/lib/api-client";
import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatAmount } from "@/lib/utils";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { UserX, ShieldCheck, RefreshCw, Info } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

type ClientRisk = {
  id: string;
  code: string;
  nom: string;
  comptes: string[];
  zone: string;
  nbEcritures: number;
  encours: number | null;
  encoursRaison: string | null;
  encoursAutorise: number | null;
  encoursAutoriseRaison: string | null;
  delaiMoyenReglementJours: number | null;
  delaiMoyenReglementRaison: string | null;
  ancienneteSoldeJours: number | null;
  ancienneteSoldeRaison: string | null;
  score: "FAIBLE" | "ELEVE" | "CRITIQUE" | null;
  scoreRaison: string | null;
  derniereVente: string | null;
};

type RisqueClientsData = {
  dateReference: string;
  nbLignes411: number;
  encoursTotal: number | null;
  encoursTotalRaison: string | null;
  encoursEchu: number | null;
  encoursEchuRaison: string | null;
  dsoJours: number | null;
  dsoRaison: string | null;
  nonRattache: { lignes: number; solde: number };
  ambigu: { lignes: number; solde: number };
  clients: ClientRisk[];
};

/** Valeur affichée, ou « — » avec la raison (infobulle + texte court). */
function Valeur({
  valeur,
  raison,
  format,
  compact = false,
}: {
  valeur: number | null | undefined;
  raison: string | null | undefined;
  format: (v: number) => string;
  compact?: boolean;
}) {
  if (valeur !== null && valeur !== undefined) return <>{format(valeur)}</>;
  return (
    <span title={raison ?? undefined} className="inline-flex flex-col items-end">
      <span>—</span>
      {!compact && raison && (
        <span className="text-[10px] font-normal font-sans text-muted-foreground leading-tight max-w-[22rem] text-right">
          {raison}
        </span>
      )}
    </span>
  );
}

const fcfa = (v: number) => `${formatAmount(v)} FCFA`;
const jours = (v: number) => `${v} j`;

export default function RisqueClientsPage() {
  const [data, setData] = useState<RisqueClientsData | null>(null);
  const [loading, setLoading] = useState(true);

  async function loadData() {
    setLoading(true);
    try {
      const res = await authFetch("/api/v1/controle/risque-clients");
      if (!res.ok) throw new Error("Erreur");
      const json = await res.json();
      setData(json);
    } catch {
      toast.error("Impossible de charger les données de risque client");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <UserX className="h-5 w-5 text-primary" /> Analyse du Risque Clients &amp; Délais de règlement (411)
          </h2>
          <p className="text-sm text-muted-foreground">
            Encours et délais calculés uniquement à partir des écritures 411 validées ou clôturées
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={loadData} disabled={loading}>
          <RefreshCw className={cn("h-4 w-4 mr-1.5", loading && "animate-spin")} />
          Actualiser
        </Button>
      </div>

      <div className="grid sm:grid-cols-3 gap-4">
        <Card className="border-info/30 bg-info/10">
          <CardHeader className="pb-2">
            <CardDescription className="text-xs uppercase font-semibold text-info">Solde Clients (411)</CardDescription>
            <CardTitle className="text-xl font-mono text-info">
              {data ? <Valeur valeur={data.encoursTotal} raison={data.encoursTotalRaison} format={fcfa} /> : "—"}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card className="border-destructive/30 bg-destructive/10">
          <CardHeader className="pb-2">
            <CardDescription className="text-xs uppercase font-semibold text-destructive">Encours Échu / En retard</CardDescription>
            <CardTitle className="text-xl font-mono text-destructive">
              {data ? <Valeur valeur={data.encoursEchu} raison={data.encoursEchuRaison} format={fcfa} /> : "—"}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="text-xs uppercase font-semibold">Délai Moyen de Paiement (DSO)</CardDescription>
            <CardTitle className="text-xl font-mono">
              {data ? <Valeur valeur={data.dsoJours} raison={data.dsoRaison} format={(v) => `${v} jours`} /> : "—"}
            </CardTitle>
            <p className="text-[10px] text-muted-foreground">
              Solde 411 ÷ débits 411 des 12 derniers mois × 365
            </p>
          </CardHeader>
        </Card>
      </div>

      {data && (data.nonRattache.lignes > 0 || data.ambigu.lignes > 0) && (
        <div className="rounded-md border border-warning/40 bg-warning/10 p-3 text-xs flex gap-2">
          <Info className="h-4 w-4 text-warning shrink-0 mt-0.5" />
          <div className="space-y-1">
            {data.nonRattache.lignes > 0 && (
              <p>
                {data.nonRattache.lignes} ligne(s) 411 (solde {fcfa(data.nonRattache.solde)}) ne désignent aucun client
                référencé : utilisez un compte auxiliaire 411&lt;code client&gt; ou le nom du client dans le libellé.
              </p>
            )}
            {data.ambigu.lignes > 0 && (
              <p>
                {data.ambigu.lignes} ligne(s) 411 (solde {fcfa(data.ambigu.solde)}) correspondent à plusieurs clients et
                ne sont attribuées à aucun.
              </p>
            )}
          </div>
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Portefeuille Clients &amp; Niveau d&apos;exposition</CardTitle>
          <CardDescription>
            Délai de règlement : écart réel entre facture et encaissement (lettrage FIFO), et non retard par rapport à
            une échéance, les conditions de paiement n&apos;étant pas enregistrées.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="p-8 text-center text-sm text-muted-foreground flex items-center justify-center gap-2">
              <RefreshCw className="h-4 w-4 animate-spin text-primary" />
              Calcul des encours clients en cours...
            </div>
          ) : !data || data.clients.length === 0 ? (
            <div className="rounded-md border border-dashed border-border bg-muted/20 m-6 p-6 text-center">
              <ShieldCheck className="h-8 w-8 text-muted-foreground mx-auto mb-2" />
              <p className="font-semibold text-sm">
                Solde global 411 :{" "}
                {data ? <Valeur valeur={data.encoursTotal} raison={data.encoursTotalRaison} format={fcfa} compact /> : "—"}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Importez ou référencez vos clients dans le module BI pour activer le suivi individuel.
              </p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Client</TableHead>
                  <TableHead>Compte(s)</TableHead>
                  <TableHead>Zone</TableHead>
                  <TableHead className="text-right">Encours (FCFA)</TableHead>
                  <TableHead className="text-right">Plafond</TableHead>
                  <TableHead className="text-right">Délai moyen de règlement</TableHead>
                  <TableHead className="text-right">Ancienneté du solde</TableHead>
                  <TableHead>Niveau de risque</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.clients.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell className="font-medium text-xs">
                      {c.nom}
                      <div className="text-[10px] text-muted-foreground font-mono">{c.code}</div>
                    </TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground">
                      {c.comptes.length > 0 ? c.comptes.join(", ") : "—"}
                    </TableCell>
                    <TableCell className="text-xs">{c.zone}</TableCell>
                    <TableCell className="text-right font-mono text-xs font-semibold">
                      <Valeur valeur={c.encours} raison={c.encoursRaison} format={formatAmount} />
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs text-muted-foreground">
                      <Valeur valeur={c.encoursAutorise} raison={c.encoursAutoriseRaison} format={formatAmount} />
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs">
                      <Valeur
                        valeur={c.delaiMoyenReglementJours}
                        raison={c.delaiMoyenReglementRaison}
                        format={jours}
                        compact={c.encours === null}
                      />
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs">
                      <Valeur
                        valeur={c.ancienneteSoldeJours}
                        raison={c.ancienneteSoldeRaison}
                        format={jours}
                        compact={c.encours === null}
                      />
                    </TableCell>
                    <TableCell>
                      {c.score ? (
                        <Badge
                          variant={c.score === "CRITIQUE" ? "destructive" : "outline"}
                          className={cn(
                            "text-[10px]",
                            c.score === "ELEVE" && "border-warning/60 bg-warning/10 text-warning",
                            c.score === "FAIBLE" && "border-success/60 bg-success/10 text-success"
                          )}
                        >
                          {c.score}
                        </Badge>
                      ) : (
                        <span className="text-xs text-muted-foreground" title={c.scoreRaison ?? undefined}>
                          —
                        </span>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
