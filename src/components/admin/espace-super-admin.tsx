"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AlertTriangle, Loader2, RefreshCw, Search, ShieldCheck } from "lucide-react";
import { api } from "@/lib/api-client";
import { formatFcfaSmart } from "@/lib/format-money";
import { CODES_PLAN, FORFAITS } from "@/lib/plans";
import { cn, formatDate } from "@/lib/utils";
import { PERIODES_MOIS, type DonneesCommerciales, type DossierCommercial, type StatutAbonnement } from "@/lib/admin/commercial";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { CaTrendChart } from "@/components/bi/charts/ca-trend-chart";
import { CategoryPieChart } from "@/components/bi/charts/category-pie-chart";
import { InscriptionsChart } from "@/components/bi/charts/inscriptions-chart";

const STATUTS: Record<StatutAbonnement, { libelle: string; aide: string; classe: string }> = {
  ACTIF: { libelle: "Payé, en cours", aide: "La période payée n'est pas terminée", classe: "border-success/40 bg-success/10 text-success" },
  EXPIRE: { libelle: "Expiré", aide: "La période payée est terminée", classe: "border-destructive/40 bg-destructive/10 text-destructive" },
  SUR_DEVIS: { libelle: "Sur devis", aide: "Forfait Cabinet, sans paiement enregistré ici", classe: "border-info/40 bg-info/10 text-info" },
  SANS_PAIEMENT: { libelle: "Jamais payé", aide: "Forfait attribué sans paiement validé", classe: "border-warning/40 bg-warning/10 text-warning" },
};
const ORDRE = Object.keys(STATUTS) as StatutAbonnement[];

const ROLES: Record<string, string> = { GERANT: "Gérant", COMPTABLE: "Comptable", LECTURE: "Lecture seule", CABINET: "Cabinet", ADMIN_SYS: "Administrateur" };
const COLONNES = "sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1.6fr)_minmax(0,1fr)]";
const LIGNE = "grid gap-x-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,2.4fr)]";

function LigneDossier({ d, role }: { d: DossierCommercial; role?: string }) {
  const s = STATUTS[d.statut];
  return (
    <li className={cn("grid gap-x-4 gap-y-1 py-2.5 text-sm sm:items-center", COLONNES)}>
      <div className="min-w-0">
        <p className="truncate font-medium text-foreground" title={d.nom}>{d.nom}</p>
        <p className="text-xs text-muted-foreground">{role ? `${ROLES[role] ?? role}, ` : ""}{d.pays}</p>
      </div>
      <p className="text-foreground"><span className="text-xs text-muted-foreground sm:hidden">Forfait : </span>{d.forfait}</p>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className={cn("rounded-full border px-2 py-0.5 text-xs font-medium", s.classe)}>{s.libelle}</span>
        {d.abonnementFin && (
          <span className="text-xs text-muted-foreground">
            {d.statut === "ACTIF" ? "jusqu'au" : "depuis le"} {formatDate(d.abonnementFin)}
          </span>
        )}
      </div>
      <p className="tabular-nums text-foreground sm:text-right"><span className="text-xs text-muted-foreground sm:hidden">Total payé : </span>{formatFcfaSmart(d.totalPaye)}</p>
    </li>
  );
}

function Indicateur({ libelle, valeur, note, href }: { libelle: string; valeur: string; note: string; href?: string }) {
  const contenu = (
    <>
      <p className="text-xs text-muted-foreground">{libelle}</p>
      <p className="mt-1 text-xl font-semibold tabular-nums text-foreground">{valeur}</p>
      <p className="mt-0.5 text-xs text-muted-foreground">{note}</p>
    </>
  );
  const classe = "block rounded-xl border border-border/60 bg-card p-4 shadow-[0_10px_24px_-16px_rgb(0_0_0/0.35)]";
  return href ? (
    <Link href={href as any} className={cn(classe, "transition-colors hover:border-success/60")}>{contenu}</Link>
  ) : (
    <div className={classe}>{contenu}</div>
  );
}

/** Affichage seul : reçoit les données déjà lues. */
export function VueSuperAdmin({ d }: { d: DonneesCommerciales }) {
  const [recherche, setRecherche] = useState("");
  const [statut, setStatut] = useState<StatutAbonnement | "">("");
  const [plan, setPlan] = useState("");
  const i = d.indicateurs;
  const caPeriode = d.tendance.reduce((t, p) => t + p.ca, 0);

  const { utilisateurs, orphelins } = useMemo(() => {
    const q = recherche.trim().toLocaleLowerCase("fr");
    const correspond = (x: DossierCommercial) => (!statut || x.statut === statut) && (!plan || x.plan === plan);
    const contient = (t: string) => t.toLocaleLowerCase("fr").includes(q);
    return {
      utilisateurs: d.utilisateurs.flatMap((u) => {
        // Avec un filtre d'abonnement, seuls les dossiers concernés restent affichés.
        let dossiers = u.dossiers.filter(correspond);
        if ((statut || plan) && !dossiers.length) return [];
        if (q && !contient(u.nom) && !contient(u.email)) {
          dossiers = dossiers.filter((x) => contient(x.nom));
          if (!dossiers.length) return [];
        }
        return [{ ...u, dossiers }];
      }),
      orphelins: d.dossiersSansUtilisateur.filter((x) => correspond(x) && (!q || contient(x.nom))),
    };
  }, [d, recherche, statut, plan]);

  const champ = "h-10 rounded-md border border-border bg-card px-3 text-sm text-foreground";

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Indicateur libelle="Abonnements encaissés ce mois" valeur={formatFcfaSmart(i.encaisseMois)} note={`Mois précédent : ${formatFcfaSmart(i.encaisseMoisPrecedent)}`} />
        <Indicateur libelle="Abonnements encaissés depuis le début" valeur={formatFcfaSmart(i.encaisseTotal)} note="Paiements validés, hors ventes saisies" />
        <Indicateur libelle="Revenu mensuel des abonnés à jour" valeur={formatFcfaSmart(i.revenuMensuelActif)} note="Prix du catalogue, hors devis" />
        <Indicateur
          libelle="Paiements à vérifier"
          valeur={String(i.paiementsEnAttente)}
          note={i.paiementsEnAttente ? `${formatFcfaSmart(i.montantEnAttente)}, pas encore comptés` : "Rien en attente"}
          href="/admin/abonnements"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="min-w-0 lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Abonnements encaissés</CardTitle>
            <CardDescription>Paiements validés, au mois de leur validation. Les services vendus sont dans le tableau de bord.</CardDescription>
          </CardHeader>
          <CardContent>
            {caPeriode > 0 ? (
              <CaTrendChart data={d.tendance} libelle="Encaissé" height={260} />
            ) : (
              <p className="rounded-lg border border-dashed border-border px-4 py-10 text-center text-sm text-muted-foreground">
                Aucun paiement validé sur ces {d.periodeMois} mois. La courbe apparaîtra dès le premier paiement validé dans{" "}
                <Link href={"/admin/abonnements" as any} className="font-medium text-foreground underline underline-offset-4">Abonnements &amp; Plans</Link>.
              </p>
            )}
          </CardContent>
        </Card>

        <Card className="min-w-0">
          <CardHeader>
            <CardTitle className="text-base">Abonnements encaissés par forfait</CardTitle>
            <CardDescription>Sur les {d.periodeMois} derniers mois</CardDescription>
          </CardHeader>
          <CardContent>
            {d.parForfait.length ? (
              <CategoryPieChart data={d.parForfait} height={230} />
            ) : (
              <p className="py-10 text-center text-sm text-muted-foreground">Aucun paiement validé sur la période</p>
            )}
          </CardContent>
        </Card>

        <Card className="min-w-0">
          <CardHeader>
            <CardTitle className="text-base">Nouvelles inscriptions</CardTitle>
            <CardDescription>{i.utilisateurs} utilisateurs et {i.dossiers} dossiers au total</CardDescription>
          </CardHeader>
          <CardContent><InscriptionsChart data={d.inscriptions} height={230} /></CardContent>
        </Card>

        <Card className="min-w-0">
          <CardHeader>
            <CardTitle className="text-base">Meilleurs clients</CardTitle>
            <CardDescription>Total payé depuis le début</CardDescription>
          </CardHeader>
          <CardContent>
            {d.meilleursClients.length ? (
              <ol className="divide-y divide-border/60">
                {d.meilleursClients.map((c) => (
                  <li key={c.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                    <span className="min-w-0 truncate text-foreground" title={c.nom}>{c.nom} <span className="text-muted-foreground">({c.forfait})</span></span>
                    <span className="shrink-0 font-medium tabular-nums text-foreground">{formatFcfaSmart(c.total)}</span>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="py-6 text-center text-sm text-muted-foreground">Aucun client n&apos;a encore payé</p>
            )}
          </CardContent>
        </Card>

        <Card className="min-w-0">
          <CardHeader>
            <CardTitle className="text-base">Abonnements à renouveler</CardTitle>
            <CardDescription>Fin de la période payée dans les 30 prochains jours</CardDescription>
          </CardHeader>
          <CardContent>
            {d.echeances.length ? (
              <ul className="divide-y divide-border/60">
                {d.echeances.map((e) => (
                  <li key={e.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                    <span className="min-w-0 truncate text-foreground" title={e.nom}>{e.nom} <span className="text-muted-foreground">({e.forfait})</span></span>
                    <span className="shrink-0 tabular-nums text-foreground">{e.joursRestants} jour{e.joursRestants! > 1 ? "s" : ""}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="py-6 text-center text-sm text-muted-foreground">Aucun renouvellement dans les 30 jours</p>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Utilisateurs, dossiers et abonnements</CardTitle>
          <CardDescription>Chaque utilisateur avec ses dossiers. Touchez un état pour filtrer.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
            {ORDRE.map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={statut === s}
                onClick={() => setStatut(statut === s ? "" : s)}
                className={cn(
                  "flex flex-col items-start rounded-lg border p-3 text-left transition-colors",
                  statut === s ? STATUTS[s].classe : "border-border/60 hover:border-foreground/40"
                )}
              >
                <span className="block text-lg font-semibold tabular-nums text-foreground">{d.statuts[s]}</span>
                <span className="block text-sm font-medium text-foreground">{STATUTS[s].libelle}</span>
                <span className="block text-xs text-muted-foreground">{STATUTS[s].aide}</span>
              </button>
            ))}
          </div>

          <div className="flex flex-col gap-2 sm:flex-row">
            <label className="relative flex-1">
              <span className="sr-only">Rechercher</span>
              <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
              <input
                type="search"
                value={recherche}
                onChange={(e) => setRecherche(e.target.value)}
                placeholder="Nom, email ou dossier"
                className={cn(champ, "w-full pl-9")}
              />
            </label>
            <select aria-label="Forfait" value={plan} onChange={(e) => setPlan(e.target.value)} className={champ}>
              <option value="">Tous les forfaits</option>
              {CODES_PLAN.map((c) => <option key={c} value={c}>{FORFAITS[c].nom}</option>)}
            </select>
          </div>

          <p className="text-xs text-muted-foreground" aria-live="polite">
            {utilisateurs.length} utilisateur{utilisateurs.length > 1 ? "s" : ""} affiché{utilisateurs.length > 1 ? "s" : ""}
          </p>

          <div className="divide-y divide-border">
            <div aria-hidden="true" className={cn(LIGNE, "hidden pb-2 text-xs text-muted-foreground lg:grid")}>
              <span>Utilisateur</span>
              <span className={cn("grid gap-x-4", COLONNES)}>
                <span>Dossier</span><span>Forfait</span><span>Abonnement</span><span className="text-right">Total payé</span>
              </span>
            </div>
            {utilisateurs.map((u) => (
              <section key={u.id} className={cn(LIGNE, "py-3")}>
                <div className="min-w-0 py-2.5">
                  <h3 className="flex items-center gap-1.5 truncate text-sm font-semibold text-foreground">
                    {u.nom}
                    {u.superAdmin && <ShieldCheck className="h-4 w-4 shrink-0 text-success" aria-label="Super administrateur" />}
                  </h3>
                  <p className="truncate text-xs text-muted-foreground" title={u.email}>{u.email}</p>
                  <p className="text-xs text-muted-foreground">Inscription le {formatDate(u.inscritLe)}</p>
                </div>
                {u.dossiers.length ? (
                  <ul className="divide-y divide-border/50">
                    {u.dossiers.map((x) => <LigneDossier key={x.id} d={x} role={x.role} />)}
                  </ul>
                ) : (
                  <p className="py-2.5 text-sm text-muted-foreground">{u.superAdmin ? "Administration de FiscLens" : "Aucun dossier"}</p>
                )}
              </section>
            ))}
            {!utilisateurs.length && !orphelins.length && (
              <p className="py-8 text-center text-sm text-muted-foreground">Aucun résultat. Retirez un filtre ou changez la recherche.</p>
            )}
            {orphelins.length > 0 && (
              <section className={cn(LIGNE, "py-3")}>
                <h3 className="py-2.5 text-sm font-semibold text-foreground">Dossiers sans utilisateur</h3>
                <ul className="divide-y divide-border/50">{orphelins.map((x) => <LigneDossier key={x.id} d={x} />)}</ul>
              </section>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export function EspaceSuperAdmin() {
  const [mois, setMois] = useState(12);
  const [donnees, setDonnees] = useState<DonneesCommerciales | null>(null);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState(false);

  const lire = useCallback(async () => {
    setChargement(true);
    setErreur(false);
    try {
      setDonnees(await api.get<DonneesCommerciales>(`/admin/commercial?mois=${mois}`));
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
          <h1 className="text-2xl font-bold tracking-tight text-foreground md:text-3xl">Espace super administrateur</h1>
          <p className="mt-1 text-sm text-muted-foreground">Les clients, les abonnements et les ventes de FiscLens</p>
        </div>
        <div className="flex items-center gap-2">
          <select
            aria-label="Période"
            value={mois}
            onChange={(e) => setMois(Number(e.target.value))}
            className="h-9 rounded-md border border-border bg-card px-3 text-sm text-foreground"
          >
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
          Les données n&apos;ont pas pu être lues{donnees ? " : l'affichage date de la lecture précédente" : ""}. Touchez Actualiser pour réessayer.
        </p>
      )}
      {donnees ? (
        <VueSuperAdmin d={donnees} />
      ) : chargement ? (
        <div className="flex justify-center py-20"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" aria-label="Chargement" /></div>
      ) : null}
    </div>
  );
}
