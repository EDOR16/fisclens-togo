"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { AlertTriangle, Loader2, Plus, RefreshCw, Trash2 } from "lucide-react";
import { api } from "@/lib/api-client";
import { MOYENS_VENTE, TYPES_VENTE, type Gains, type MoyenVente, type TypeVente } from "@/lib/admin/gains";
import { PERIODES_MOIS } from "@/lib/admin/commercial";
import { formatFcfaSmart } from "@/lib/format-money";
import { cn, formatDate } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { CategoryPieChart } from "@/components/bi/charts/category-pie-chart";
import { GainsChart } from "@/components/bi/charts/gains-chart";

const CHAMP = "h-10 w-full rounded-md border border-border bg-card px-3 text-sm text-foreground";
const aujourdhui = () => new Date().toISOString().slice(0, 10);

function Chiffre({ libelle, valeur, note, href }: { libelle: string; valeur: string; note: string; href?: string }) {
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

function FormulaireVente({ onAjout }: { onAjout: () => void }) {
  const [type, setType] = useState<TypeVente>("SERVICE");
  const [libelle, setLibelle] = useState("");
  const [montant, setMontant] = useState("");
  const [moyen, setMoyen] = useState<MoyenVente>("ESPECES");
  const [date, setDate] = useState(aujourdhui);
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState("");

  const envoyer = async (e: FormEvent) => {
    e.preventDefault();
    setEnvoi(true);
    setErreur("");
    try {
      await api.post("/admin/ventes", { type, libelle, montant: Number(montant), moyen, date });
      setLibelle("");
      setMontant("");
      onAjout();
    } catch (x) {
      setErreur(x instanceof Error ? x.message : "La vente n'a pas été enregistrée");
    } finally {
      setEnvoi(false);
    }
  };

  const etiquette = "block space-y-1 text-xs text-muted-foreground";
  return (
    <form onSubmit={envoyer} className="grid gap-3 sm:grid-cols-2">
      <label className={etiquette}>
        <span>Type de vente</span>
        <select value={type} onChange={(e) => setType(e.target.value as TypeVente)} className={CHAMP}>
          {Object.entries(TYPES_VENTE).map(([c, nom]) => <option key={c} value={c}>{nom}</option>)}
        </select>
      </label>
      <label className={etiquette}>
        <span>Ce qui a été vendu</span>
        <input required maxLength={120} value={libelle} onChange={(e) => setLibelle(e.target.value)} placeholder="Formation, assistance, paramétrage" className={CHAMP} />
      </label>
      <label className={etiquette}>
        <span>Montant reçu (FCFA)</span>
        <input required type="number" inputMode="numeric" min={1} step={1} value={montant} onChange={(e) => setMontant(e.target.value)} className={CHAMP} />
      </label>
      <label className={etiquette}>
        <span>Moyen de paiement</span>
        <select value={moyen} onChange={(e) => setMoyen(e.target.value as MoyenVente)} className={CHAMP}>
          {Object.entries(MOYENS_VENTE).map(([c, nom]) => <option key={c} value={c}>{nom}</option>)}
        </select>
      </label>
      <label className={etiquette}>
        <span>Date du paiement</span>
        <input required type="date" max={aujourdhui()} value={date} onChange={(e) => setDate(e.target.value)} className={CHAMP} />
      </label>
      <div className="flex items-end">
        <Button type="submit" disabled={envoi} className="h-10 w-full">
          {envoi ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Plus className="mr-1.5 h-4 w-4" />} Enregistrer la vente
        </Button>
      </div>
      {erreur && <p role="alert" className="text-sm text-destructive sm:col-span-2">{erreur}</p>}
      <p className="text-xs text-muted-foreground sm:col-span-2">
        Les paiements validés dans Abonnements &amp; Plans sont déjà comptés : ne les saisissez pas ici.
      </p>
    </form>
  );
}

/** Affichage seul : reçoit les gains déjà lus. */
export function VueGains({ g, relire }: { g: Gains; relire: () => void }) {
  const [erreur, setErreur] = useState("");
  const vide = !g.origine.length;

  const supprimer = async (id: string, libelle: string) => {
    if (!window.confirm(`Supprimer la vente « ${libelle} » ? Elle ne sera plus comptée dans vos gains.`)) return;
    setErreur("");
    try {
      await api.delete(`/admin/ventes/${id}`);
      relire();
    } catch {
      setErreur("La vente n'a pas pu être supprimée. Réessayez.");
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Chiffre libelle="Gagné ce mois" valeur={formatFcfaSmart(g.mois.total)} note={`Mois précédent : ${formatFcfaSmart(g.moisPrecedent)}`} />
        <Chiffre libelle="Abonnements ce mois" valeur={formatFcfaSmart(g.mois.abonnements)} note={`Depuis le début : ${formatFcfaSmart(g.total.abonnements)}`} />
        <Chiffre libelle="Services vendus ce mois" valeur={formatFcfaSmart(g.mois.services)} note={`Depuis le début : ${formatFcfaSmart(g.total.services)}`} />
        <Chiffre
          libelle="Paiements à vérifier"
          valeur={String(g.enAttente.nombre)}
          note={g.enAttente.nombre ? `${formatFcfaSmart(g.enAttente.montant)}, pas encore comptés` : "Rien en attente"}
          href="/admin/abonnements"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="min-w-0 lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Gains par mois</CardTitle>
            <CardDescription>Argent encaissé : abonnements et services</CardDescription>
          </CardHeader>
          <CardContent>
            {vide ? (
              <p className="rounded-lg border border-dashed border-border px-4 py-10 text-center text-sm text-muted-foreground">
                Aucun gain sur ces {g.periodeMois} mois. Le graphique apparaîtra dès le premier paiement validé ou la première vente enregistrée.
              </p>
            ) : (
              <GainsChart data={g.tendance} />
            )}
          </CardContent>
        </Card>
        <Card className="min-w-0">
          <CardHeader>
            <CardTitle className="text-base">D&apos;où vient l&apos;argent</CardTitle>
            <CardDescription>Sur les {g.periodeMois} derniers mois</CardDescription>
          </CardHeader>
          <CardContent>
            {vide ? <p className="py-10 text-center text-sm text-muted-foreground">Aucun gain sur la période</p> : <CategoryPieChart data={g.origine} height={230} />}
          </CardContent>
        </Card>
      </div>

      {g.ventesDisponibles ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="min-w-0">
            <CardHeader>
              <CardTitle className="text-base">Enregistrer une vente</CardTitle>
              <CardDescription>Un service, ou un abonnement payé en espèces ou par virement</CardDescription>
            </CardHeader>
            <CardContent><FormulaireVente onAjout={relire} /></CardContent>
          </Card>
          <Card className="min-w-0">
            <CardHeader>
              <CardTitle className="text-base">Dernières ventes enregistrées</CardTitle>
              <CardDescription>Les 10 plus récentes, hors paiements d&apos;Abonnements &amp; Plans</CardDescription>
            </CardHeader>
            <CardContent>
              {erreur && <p role="alert" className="mb-2 text-sm text-destructive">{erreur}</p>}
              {g.dernieresVentes.length ? (
                <ul className="divide-y divide-border/60">
                  {g.dernieresVentes.map((v) => (
                    <li key={v.id} className="flex items-center gap-3 py-2 text-sm">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-foreground" title={v.libelle}>{v.libelle}</p>
                        <p className="text-xs text-muted-foreground">
                          {v.type === "ABONNEMENT" ? "Abonnement" : "Service"}, {MOYENS_VENTE[v.moyen as MoyenVente] ?? v.moyen}, le {formatDate(v.dateVente)}
                        </p>
                      </div>
                      <span className="shrink-0 font-medium tabular-nums text-foreground">{formatFcfaSmart(v.montant)}</span>
                      <button
                        type="button"
                        onClick={() => supprimer(v.id, v.libelle)}
                        aria-label={`Supprimer la vente ${v.libelle}`}
                        className="shrink-0 rounded-md p-2 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="py-6 text-center text-sm text-muted-foreground">Aucune vente enregistrée</p>
              )}
            </CardContent>
          </Card>
        </div>
      ) : (
        <p className="rounded-lg border border-warning/40 bg-warning/10 px-4 py-3 text-sm text-foreground">
          Les services vendus ne peuvent pas encore être enregistrés : la table « ventes_fisclens » reste à créer dans la base de données.
        </p>
      )}
    </div>
  );
}

export function AdminDashboard() {
  const [mois, setMois] = useState(12);
  const [gains, setGains] = useState<Gains | null>(null);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState(false);

  const lire = useCallback(async () => {
    setChargement(true);
    setErreur(false);
    try {
      setGains(await api.get<Gains>(`/admin/dashboard-stats?mois=${mois}`));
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
          <h1 className="text-2xl font-bold tracking-tight text-foreground md:text-3xl">Gains de FiscLens</h1>
          <p className="mt-1 text-sm text-muted-foreground">Ce que rapportent les abonnements et les services vendus</p>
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
          Les gains n&apos;ont pas pu être lus{gains ? " : l'affichage date de la lecture précédente" : ""}. Touchez Actualiser pour réessayer.
        </p>
      )}
      {gains ? (
        <VueGains g={gains} relire={lire} />
      ) : chargement ? (
        <div className="flex justify-center py-20"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" aria-label="Chargement" /></div>
      ) : null}
    </div>
  );
}
