"use client";

import { useEffect, useState } from "react";
import { authFetch } from "@/lib/api-client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatFcfaSmart } from "@/lib/format-money";
import { cn } from "@/lib/utils";
import { PieChart, UserMinus, RefreshCw, Info } from "lucide-react";
import { ConcentrationClientsChart } from "@/components/bi/charts/concentration-clients-chart";

type Niveau = "FAIBLE" | "MODEREE" | "FORTE";
type Statut = "ACTIF" | "A_RISQUE" | "PERDU" | "INDETERMINE";
type PartTop = { n: number; part: number | null; raison: string | null };

type Concentration = {
  periode: { debut: string; fin: string };
  caTotal: number;
  nbClientsActifs: number;
  parts: PartTop[];
  hhi: number | null;
  clientsEquivalents?: number | null;
  niveau: Niveau | null;
  raison: string | null;
  classement?: { clientId: string; ca: number; part: number; partCumulee: number }[];
};

type AttritionClient = {
  clientId: string;
  nbAchats: number;
  dernierAchat: string;
  joursDepuisDernierAchat: number;
  intervalleHabituel: number | null;
  ratio: number | null;
  statut: Statut;
  raison: string | null;
  ca12Mois: number;
};

type Donnees = {
  dateArret: string | null;
  raison: string | null;
  concentration: Concentration | null;
  concentrationPrecedente: Concentration | null;
  attrition: {
    dateReference: string;
    clients: AttritionClient[];
    parStatut: Record<Statut, { nb: number; ca12Mois: number }>;
  } | null;
  clients: Record<string, { code: string; nom: string }>;
};

const pct = (v: number) => `${v.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} %`;
const dateFr = (d: string) => d.split("-").reverse().join("/");

const LIBELLE_NIVEAU: Record<Niveau, string> = { FAIBLE: "Faible", MODEREE: "Modérée", FORTE: "Forte" };
const CLASSE_NIVEAU: Record<Niveau, string> = {
  FAIBLE: "border-success/60 bg-success/10 text-success",
  MODEREE: "border-warning/60 bg-warning/10 text-warning",
  FORTE: "border-destructive/60 bg-destructive/10 text-destructive",
};
const LIBELLE_STATUT: Record<Statut, string> = {
  PERDU: "Perdu",
  A_RISQUE: "À risque",
  INDETERMINE: "Indéterminé",
  ACTIF: "Actif",
};
const CLASSE_STATUT: Record<Statut, string> = {
  PERDU: "border-destructive/60 bg-destructive/10 text-destructive",
  A_RISQUE: "border-warning/60 bg-warning/10 text-warning",
  INDETERMINE: "border-border bg-muted/40 text-muted-foreground",
  ACTIF: "border-success/60 bg-success/10 text-success",
};

function Tiret({ raison }: { raison: string | null | undefined }) {
  return (
    <span title={raison ?? undefined} className="inline-flex flex-col">
      <span>—</span>
      {raison && <span className="text-[10px] font-normal font-sans text-muted-foreground leading-tight">{raison}</span>}
    </span>
  );
}

export function ClientsAnalyseView() {
  const [data, setData] = useState<Donnees | null>(null);
  const [loading, setLoading] = useState(true);
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => {
    let annule = false;
    (async () => {
      setLoading(true);
      try {
        const res = await authFetch("/api/v1/bi/dashboard/concentration-attrition");
        if (!res.ok) throw new Error();
        const json = (await res.json()) as Donnees;
        if (!annule) setData(json);
      } catch {
        if (!annule) setErreur("Impossible de charger l'analyse clients");
      } finally {
        if (!annule) setLoading(false);
      }
    })();
    return () => {
      annule = true;
    };
  }, []);

  if (loading) {
    return (
      <div className="p-8 text-center text-sm text-muted-foreground flex items-center justify-center gap-2">
        <RefreshCw className="h-4 w-4 animate-spin text-primary" /> Calcul de l&apos;analyse clients…
      </div>
    );
  }
  if (erreur) return <div className="p-8 text-center text-sm text-destructive">{erreur}</div>;
  if (!data || !data.dateArret || !data.concentration || !data.attrition) {
    return (
      <div className="p-8 text-center text-sm text-muted-foreground">
        {data?.raison ?? "Aucune donnée"} — importez vos ventes dans l&apos;onglet Données.
      </div>
    );
  }

  const c = data.concentration;
  const prec = data.concentrationPrecedente;
  const a = data.attrition;
  const nom = (id: string) => data.clients[id]?.nom ?? id;
  const ecartHHI = c.hhi !== null && prec?.hhi != null ? c.hhi - prec.hhi : null;

  return (
    <div className="space-y-6">
      <p className="text-xs text-muted-foreground flex items-center gap-1.5">
        <Info className="h-3.5 w-3.5" />
        Analyse arrêtée au {dateFr(data.dateArret)} (date de la dernière vente enregistrée), sur les ventes HT du
        Workspace BI.
      </p>

      {/* ── Concentration ── */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base font-semibold flex items-center gap-2">
            <PieChart className="h-4 w-4 text-info" /> Dépendance aux principaux clients
          </CardTitle>
          <CardDescription>
            12 mois glissants du {dateFr(c.periode.debut)} (exclu) au {dateFr(c.periode.fin)} ·{" "}
            {c.nbClientsActifs} client{c.nbClientsActifs > 1 ? "s" : ""} actif{c.nbClientsActifs > 1 ? "s" : ""} ·
            CA HT {formatFcfaSmart(c.caTotal)}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {c.parts.map((p) => {
              const pp = prec?.parts.find((x) => x.n === p.n);
              return (
                <div key={p.n} className="rounded-lg border p-3">
                  <p className="text-[11px] uppercase font-semibold text-muted-foreground">
                    {p.n === 1 ? "Premier client" : `${p.n} premiers clients`}
                  </p>
                  <p className="text-xl font-mono font-semibold mt-1">
                    {p.part !== null ? pct(p.part) : <Tiret raison={p.raison} />}
                  </p>
                  {p.part !== null && (
                    <p className="text-[10px] text-muted-foreground mt-0.5">
                      12 mois précédents : {pp?.part != null ? pct(pp.part) : "—"}
                      {pp?.part == null && pp?.raison ? ` (${pp.raison})` : ""}
                    </p>
                  )}
                </div>
              );
            })}
            <div className="rounded-lg border p-3">
              <p className="text-[11px] uppercase font-semibold text-muted-foreground">Indice HHI</p>
              <div className="text-xl font-mono font-semibold mt-1 flex items-center gap-2">
                {c.hhi !== null ? (
                  <>
                    {c.hhi.toLocaleString("fr-FR")}
                    {c.niveau && (
                      <Badge variant="outline" className={cn("text-[10px]", CLASSE_NIVEAU[c.niveau])}>
                        {LIBELLE_NIVEAU[c.niveau]}
                      </Badge>
                    )}
                  </>
                ) : (
                  <Tiret raison={c.raison} />
                )}
              </div>
              <p className="text-[10px] text-muted-foreground mt-0.5">
                {c.clientsEquivalents != null && <>≈ {c.clientsEquivalents.toLocaleString("fr-FR")} clients de même poids · </>}
                12 mois précédents : {prec?.hhi != null ? prec.hhi.toLocaleString("fr-FR") : "—"}
                {ecartHHI !== null && ecartHHI !== 0 && ` (${ecartHHI > 0 ? "+" : ""}${ecartHHI.toLocaleString("fr-FR")})`}
                {prec?.hhi == null && prec?.raison ? ` (${prec.raison})` : ""}
              </p>
            </div>
          </div>
          <p className="text-[10px] text-muted-foreground">
            HHI = somme des carrés des parts de CA (en %), de 0 à 10 000. Seuils usuels : moins de 1 500 faible, 1 500
            à 2 500 modérée, plus de 2 500 forte.
          </p>

          {c.classement && c.classement.length > 0 && (
            <div className="space-y-1">
              <p className="text-xs font-medium">
                Part de chaque client dans le CA{c.classement.length > 15 ? " (15 premiers)" : ""}
              </p>
              <p className="text-[10px] text-muted-foreground">
                Les numéros sont les rangs du tableau ci-dessous ; survolez une barre pour voir le client.
              </p>
              <ConcentrationClientsChart
                data={c.classement.slice(0, 15).map((l, i) => ({
                  rang: i + 1,
                  nom: nom(l.clientId),
                  ca: l.ca,
                  part: l.part,
                  partCumulee: l.partCumulee,
                }))}
              />
            </div>
          )}

          {c.classement && c.classement.length > 0 && (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-10">#</TableHead>
                  <TableHead>Client</TableHead>
                  <TableHead className="text-right">CA HT 12 mois</TableHead>
                  <TableHead className="text-right">Part</TableHead>
                  <TableHead className="text-right">Part cumulée</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {c.classement.map((l, i) => (
                  <TableRow key={l.clientId}>
                    <TableCell className="text-xs text-muted-foreground">{i + 1}</TableCell>
                    <TableCell className="text-xs font-medium">{nom(l.clientId)}</TableCell>
                    <TableCell className="text-right font-mono text-xs">{formatFcfaSmart(l.ca)}</TableCell>
                    <TableCell className="text-right font-mono text-xs">{pct(l.part)}</TableCell>
                    <TableCell className="text-right font-mono text-xs text-muted-foreground">{pct(l.partCumulee)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* ── Attrition ── */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base font-semibold flex items-center gap-2">
            <UserMinus className="h-4 w-4 text-warning" /> Clients en train de partir
          </CardTitle>
          <CardDescription>
            Silence depuis le dernier achat comparé au rythme habituel du client (médiane des écarts entre ses jours
            d&apos;achat). À risque : plus de 2 fois ce rythme. Perdu : plus de 3 fois. Il faut au moins 3 jours
            d&apos;achat pour mesurer un rythme.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {(["PERDU", "A_RISQUE", "ACTIF", "INDETERMINE"] as Statut[]).map((s) => (
              <div key={s} className={cn("rounded-lg border p-3", CLASSE_STATUT[s])}>
                <p className="text-[11px] uppercase font-semibold">{LIBELLE_STATUT[s]}</p>
                <p className="text-xl font-mono font-semibold mt-1">
                  {a.parStatut[s].nb} client{a.parStatut[s].nb > 1 ? "s" : ""}
                </p>
                <p className="text-[10px] opacity-80 mt-0.5">
                  CA HT des 12 derniers mois : {formatFcfaSmart(a.parStatut[s].ca12Mois)}
                </p>
              </div>
            ))}
          </div>

          {a.clients.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Client</TableHead>
                  <TableHead>Statut</TableHead>
                  <TableHead className="text-right">Jours d&apos;achat</TableHead>
                  <TableHead className="text-right">Dernier achat</TableHead>
                  <TableHead className="text-right">Silence</TableHead>
                  <TableHead className="text-right">Rythme habituel</TableHead>
                  <TableHead className="text-right">CA HT 12 mois</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {a.clients.map((l) => (
                  <TableRow key={l.clientId}>
                    <TableCell className="text-xs font-medium">{nom(l.clientId)}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className={cn("text-[10px]", CLASSE_STATUT[l.statut])}>
                        {LIBELLE_STATUT[l.statut]}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs">{l.nbAchats}</TableCell>
                    <TableCell className="text-right font-mono text-xs">{dateFr(l.dernierAchat)}</TableCell>
                    <TableCell className="text-right font-mono text-xs">
                      {l.joursDepuisDernierAchat} j
                      {l.ratio !== null && <span className="text-muted-foreground"> (×{l.ratio.toLocaleString("fr-FR")})</span>}
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs">
                      {l.intervalleHabituel !== null ? `${l.intervalleHabituel} j` : <Tiret raison={l.raison} />}
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs">{formatFcfaSmart(l.ca12Mois)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <p className="text-xs text-muted-foreground text-center p-4">Aucun client perdu, à risque ou indéterminé.</p>
          )}
          {a.clients.length >= 50 && (
            <p className="text-[10px] text-muted-foreground">Seuls les 50 premiers clients de la liste sont affichés.</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
