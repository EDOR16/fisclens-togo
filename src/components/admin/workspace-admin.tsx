"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { AlertTriangle, CalendarClock, LayoutDashboard, Loader2, PieChart, RefreshCw, Users } from "lucide-react";
import { api } from "@/lib/api-client";
import { PERIODES_MOIS } from "@/lib/admin/commercial";
import type { WorkspaceAbonnements } from "@/lib/admin/workspace-abonnements";
import { formatFcfaCompact, formatFcfaSmart } from "@/lib/format-money";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { BarresChart } from "@/components/bi/charts/barres-chart";
import { CaTrendChart } from "@/components/bi/charts/ca-trend-chart";
import { CategoryPieChart } from "@/components/bi/charts/category-pie-chart";

const VERT = "#16a34a";
const JAUNE = "#eab308";
const ONGLETS = [
  { cle: "ensemble", nom: "Vue d'ensemble", Icone: LayoutDashboard },
  { cle: "forfaits", nom: "Forfaits et durées", Icone: PieChart },
  { cle: "fidelite", nom: "Fidélité", Icone: Users },
  { cle: "renouveler", nom: "À renouveler", Icone: CalendarClock },
] as const;

const pluriel = (n: number, mot: string) => `${n} ${mot}${n > 1 ? "s" : ""}`;

function delai(h: number | null): string {
  if (h === null) return "Aucun";
  if (h < 1) return "Moins d'1 h";
  return h < 48 ? `${Math.round(h)} h` : `${Math.round(h / 24)} jours`;
}

function Chiffre({ libelle, valeur, note }: { libelle: string; valeur: string; note: ReactNode }) {
  return (
    <div className="rounded-xl border border-border/60 bg-card p-4 shadow-[0_10px_24px_-16px_rgb(0_0_0/0.35)]">
      <p className="text-xs text-muted-foreground">{libelle}</p>
      <p className="mt-1 text-xl font-semibold tabular-nums text-foreground">{valeur}</p>
      <p className="mt-0.5 text-xs text-muted-foreground">{note}</p>
    </div>
  );
}

function Bloc({ titre, aide, large, vide, children }: { titre: string; aide: string; large?: boolean; vide?: string | false; children: ReactNode }) {
  return (
    <Card className={cn("min-w-0", large && "lg:col-span-2")}>
      <CardHeader>
        <CardTitle className="text-base">{titre}</CardTitle>
        <CardDescription>{aide}</CardDescription>
      </CardHeader>
      <CardContent>
        {vide ? <p className="rounded-lg border border-dashed border-border px-4 py-10 text-center text-sm text-muted-foreground">{vide}</p> : children}
      </CardContent>
    </Card>
  );
}

const GRILLE = "grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4";

/** Affichage seul : reçoit l'analyse déjà lue. */
export function VueWorkspaceAdmin({ d }: { d: WorkspaceAbonnements }) {
  const [onglet, setOnglet] = useState<string>("ensemble");
  const rien = d.paiements === 0 && `Aucun paiement validé sur ces ${d.periodeMois} mois`;
  const f = d.fidelite;
  const v = d.variationPourcent;
  const statuts = [
    { nom: "Validés", ...d.statuts.valides, point: "bg-success" },
    { nom: "En attente", ...d.statuts.enAttente, point: "bg-warning" },
    { nom: "Refusés", ...d.statuts.refuses, point: "bg-destructive" },
  ];
  const nbRenouveler = d.aRenouveler.reduce((t, x) => t + x.nombre, 0);
  const dureeTop = d.parDuree.reduce((m, x) => (x.nombre > m.nombre ? x : m));

  return (
    <Tabs value={onglet} onValueChange={setOnglet} className="space-y-6">
      <TabsList className="grid h-auto w-full grid-cols-2 rounded-xl bg-muted/60 p-1 lg:grid-cols-4">
        {ONGLETS.map(({ cle, nom, Icone }) => (
          <TabsTrigger key={cle} value={cle} className="flex items-center gap-2 py-2.5 text-xs font-medium">
            <Icone className="h-4 w-4" /><span>{nom}</span>
          </TabsTrigger>
        ))}
      </TabsList>

      <TabsContent value="ensemble" className="space-y-6">
        <div className={GRILLE}>
          <Chiffre
            libelle="Abonnements encaissés"
            valeur={formatFcfaSmart(d.encaisse)}
            note={v === null ? "Pas de période précédente à comparer" : (
              <><span className={v >= 0 ? "text-success" : "text-destructive"}>{v >= 0 ? "+" : ""}{v.toFixed(1).replace(".", ",")} %</span> par rapport aux {d.periodeMois} mois d&apos;avant</>
            )}
          />
          <Chiffre libelle="Paiements validés" valeur={String(d.paiements)} note={`${d.moisVendus} mois d'abonnement vendus`} />
          <Chiffre libelle="Montant moyen d'un paiement" valeur={formatFcfaSmart(d.montantMoyen)} note="Paiements validés" />
          <Chiffre libelle="Délai moyen de validation" valeur={delai(d.delaiValidationHeures)} note="Entre la déclaration et votre validation" />
        </div>
        <div className="grid gap-6 lg:grid-cols-3">
          <Bloc large titre="Abonnements encaissés par mois" aide="Au mois de la validation du paiement" vide={rien}>
            <CaTrendChart data={d.tendance} libelle="Encaissé" height={260} />
          </Bloc>
          <Bloc titre="État des paiements" aide="Validés et refusés sur la période, et tous ceux en attente">
            <ul className="divide-y divide-border/60">
              {statuts.map((s) => (
                <li key={s.nom} className="flex items-center gap-3 py-3 text-sm">
                  <span aria-hidden="true" className={cn("h-2.5 w-2.5 shrink-0 rounded-full", s.point)} />
                  <span className="flex-1 text-foreground">{s.nom}<span className="block text-xs text-muted-foreground">{pluriel(s.nombre, "paiement")}</span></span>
                  <span className="font-medium tabular-nums text-foreground">{formatFcfaSmart(s.montant)}</span>
                </li>
              ))}
            </ul>
            <Button asChild variant="outline" size="sm" className="mt-3 w-full">
              <Link href={"/admin/abonnements" as any}>Ouvrir les paiements reçus</Link>
            </Button>
          </Bloc>
        </div>
      </TabsContent>

      <TabsContent value="forfaits" className="space-y-6">
        <div className="grid gap-6 lg:grid-cols-2">
          <Bloc titre="Encaissé par forfait" aide={`Sur les ${d.periodeMois} derniers mois`} vide={rien}>
            <CategoryPieChart data={d.parForfait} height={230} />
          </Bloc>
          <Bloc titre="Encaissé par pays" aide="Pays du client qui a payé" vide={rien}>
            <CategoryPieChart data={d.parPays} height={230} />
          </Bloc>
          <Bloc large titre="Durées choisies par les clients" aide="Montant encaissé selon la durée payée en une fois" vide={rien}>
            <BarresChart
              data={d.parDuree}
              axe="duree"
              series={[{ cle: "montant", nom: "Encaissé", couleur: VERT }]}
              format={formatFcfaSmart}
              formatAxe={formatFcfaCompact}
              details={d.parDuree.map((x) => ({ libelle: x.duree, valeur: pluriel(x.nombre, "paiement"), note: x === dureeTop ? "Durée la plus choisie" : undefined }))}
            />
          </Bloc>
        </div>
      </TabsContent>

      <TabsContent value="fidelite" className="space-y-6">
        <div className={GRILLE}>
          <Chiffre libelle="Clients qui ont payé" valeur={String(f.clientsPayants)} note="Depuis le début" />
          <Chiffre libelle="Abonnés à jour" valeur={String(f.abonnesAJour)} note="La période payée est en cours" />
          <Chiffre libelle="Abonnements expirés" valeur={String(f.abonnementsExpires)} note="Clients payants à relancer" />
          <Chiffre
            libelle="Clients qui ont renouvelé"
            valeur={String(f.ontRenouvele)}
            note={f.clientsPayants ? `${Math.round((f.ontRenouvele / f.clientsPayants) * 100)} % des clients payants` : "Aucun client payant"}
          />
        </div>
        <Bloc titre="Nouveaux abonnés et renouvellements" aide="Premier paiement d'un client, puis ses paiements suivants" vide={rien}>
          <BarresChart
            data={f.parMois}
            axe="mois"
            height={260}
            series={[{ cle: "nouveaux", nom: "Nouveaux abonnés", couleur: VERT }, { cle: "renouvellements", nom: "Renouvellements", couleur: JAUNE }]}
            details={[
              { libelle: "Nouveaux abonnés", valeur: String(f.parMois.reduce((t, m) => t + m.nouveaux, 0)), note: `sur ${d.periodeMois} mois` },
              { libelle: "Renouvellements", valeur: String(f.parMois.reduce((t, m) => t + m.renouvellements, 0)), note: `sur ${d.periodeMois} mois` },
            ]}
          />
        </Bloc>
      </TabsContent>

      <TabsContent value="renouveler" className="space-y-6">
        <div className={GRILLE}>
          <Chiffre libelle="Revenu mensuel en cours" valeur={formatFcfaSmart(d.revenuMensuelActif)} note="Abonnés à jour, prix du catalogue, hors devis" />
          <Chiffre libelle="À renouveler sous 90 jours" valeur={String(nbRenouveler)} note={nbRenouveler > 1 ? "Abonnements qui se terminent" : "Abonnement qui se termine"} />
        </div>
        <Bloc titre="Abonnements qui se terminent" aide="Revenu mensuel à conserver, selon la fin de la période payée" vide={!nbRenouveler && "Aucun abonnement ne se termine dans les 90 jours"}>
          <BarresChart
            data={d.aRenouveler}
            axe="delai"
            series={[{ cle: "revenuMensuel", nom: "Revenu mensuel", couleur: JAUNE }]}
            format={formatFcfaSmart}
            formatAxe={formatFcfaCompact}
            details={d.aRenouveler.map((x) => ({ libelle: x.delai, valeur: pluriel(x.nombre, "abonnement"), note: formatFcfaSmart(x.revenuMensuel) }))}
          />
        </Bloc>
        <p className="text-sm text-muted-foreground">
          Pour savoir qui relancer, ouvrez <Link href={"/admin" as any} className="font-medium text-foreground underline underline-offset-4">Abonnés</Link>.
        </p>
      </TabsContent>
    </Tabs>
  );
}

export function WorkspaceAdmin() {
  const [mois, setMois] = useState(12);
  const [donnees, setDonnees] = useState<WorkspaceAbonnements | null>(null);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState(false);

  const lire = useCallback(async () => {
    setChargement(true);
    setErreur(false);
    try {
      setDonnees(await api.get<WorkspaceAbonnements>(`/admin/workspace?mois=${mois}`));
    } catch {
      setErreur(true);
    } finally {
      setChargement(false);
    }
  }, [mois]);

  useEffect(() => {
    lire();
  }, [lire]);

  return (
    <div className="space-y-6 pb-12">
      <div className="flex flex-col gap-3 border-b pb-5 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground md:text-3xl">Workspace FiscLens</h1>
          <p className="mt-1 text-sm text-muted-foreground">Analyse des paiements d&apos;abonnement de vos clients</p>
        </div>
        <div className="flex items-center gap-2">
          <select aria-label="Période" value={mois} onChange={(e) => setMois(Number(e.target.value))} className="h-9 rounded-md border border-border bg-card px-3 text-sm text-foreground">
            {PERIODES_MOIS.map((m) => <option key={m} value={m}>{m} derniers mois</option>)}
          </select>
          <Button variant="outline" size="sm" onClick={lire} disabled={chargement}>
            <RefreshCw className={cn("mr-1.5 h-3.5 w-3.5", chargement && "animate-spin")} /> Actualiser
          </Button>
        </div>
      </div>

      {erreur && (
        <p role="alert" className="flex items-center gap-2 rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          L&apos;analyse n&apos;a pas pu être lue{donnees ? " : l'affichage date de la lecture précédente" : ""}. Touchez Actualiser pour réessayer.
        </p>
      )}
      {donnees ? (
        <VueWorkspaceAdmin d={donnees} />
      ) : chargement ? (
        <div className="flex justify-center py-20"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" aria-label="Chargement" /></div>
      ) : null}
    </div>
  );
}
