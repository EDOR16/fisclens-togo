"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import type { Route } from "next";
import { toast } from "sonner";
import {
  Layers3, Loader2, AlertTriangle, RefreshCw, FileSpreadsheet, ArrowLeft, Settings2, PieChart, BookOpen, Target,
} from "lucide-react";
import { api, ApiException } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { cn, formatAmount, formatDate } from "@/lib/utils";
import { NON_AFFECTE, RUBRIQUES_SYSCOHADA, isVentilable, type ResultatAnalytique } from "@/lib/analytique";
import { VentilationDialog } from "@/components/analytique/ventilation-dialog";
import { BudgetView } from "@/components/analytique/budget-view";
import { useAuth } from "@/lib/auth-context";

type AxeLite = { id: string; code: string; libelle: string; archived: boolean };
type SectionInfo = { code: string; libelle: string; archived: boolean };

type ResultatResponse = {
  exercice: number;
  exercicesDisponibles: number[];
  avecBrouillons: boolean;
  axes: AxeLite[];
  axeId: string | null;
  sections: Record<string, SectionInfo>;
  resultat: ResultatAnalytique | null;
};

type Mouvement = {
  ligneId: string; ecritureId: string; date: string; journal: string; piece: string; status: string;
  accountCode: string; libelle: string; sens: "D" | "C"; montantLigne: number; montant: number;
};

type GrandLivreResponse = {
  exercice: number;
  axe: { id: string; code: string; libelle: string };
  section: { id: string; code: string; libelle: string };
  comptes: Array<{ code: string; libelle: string | null; nature: "CHARGE" | "PRODUIT"; total: number; nbMouvements: number }>;
  mouvements: Mouvement[];
  tronque: boolean;
  totaux: { charges: number; produits: number; resultat: number; nbMouvements: number };
};

type Onglet = "resultat" | "grand-livre" | "budget";

const MANAGER_ROLES = ["GERANT", "CABINET", "ADMIN_SYS"];

function errMsg(err: unknown, fallback: string) {
  return err instanceof ApiException ? err.message : fallback;
}

const signe = (n: number) => (n < 0 ? "text-destructive" : n > 0 ? "text-foreground" : "text-muted-foreground");

function Montant({ v, className }: { v: number; className?: string }) {
  return <span className={cn("tabular-nums font-mono", signe(v), className)}>{v === 0 ? "—" : formatAmount(v)}</span>;
}

export default function AnalytiquePage() {
  const { user } = useAuth();
  const canManage = !!user && (user.isSuperAdmin || MANAGER_ROLES.includes(user.role));
  const [onglet, setOnglet] = useState<Onglet>("resultat");
  const [exercice, setExercice] = useState<string>("");
  const [axeId, setAxeId] = useState<string>("");
  const [brouillons, setBrouillons] = useState(false);
  const [sectionId, setSectionId] = useState<string>("");

  const [data, setData] = useState<ResultatResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [gl, setGl] = useState<GrandLivreResponse | null>(null);
  const [glLoading, setGlLoading] = useState(false);
  const [ventilLigne, setVentilLigne] = useState<Mouvement | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams();
      if (exercice) qs.set("exercice", exercice);
      if (axeId) qs.set("axeId", axeId);
      if (brouillons) qs.set("brouillons", "1");
      const res = await api.get<ResultatResponse>(`/analytique/resultat?${qs.toString()}`);
      setData(res);
      if (!exercice) setExercice(String(res.exercice));
      if (res.axeId && res.axeId !== axeId) setAxeId(res.axeId);
    } catch (err) {
      setError(errMsg(err, "Impossible de charger le résultat analytique"));
    } finally {
      setLoading(false);
    }
  }, [exercice, axeId, brouillons]);

  useEffect(() => {
    load();
  }, [load]);

  const loadGl = useCallback(async () => {
    if (!axeId || !sectionId || !exercice) return;
    setGlLoading(true);
    try {
      const qs = new URLSearchParams({ axeId, sectionId, exercice });
      if (brouillons) qs.set("brouillons", "1");
      setGl(await api.get<GrandLivreResponse>(`/analytique/grand-livre?${qs.toString()}`));
    } catch (err) {
      toast.error(errMsg(err, "Impossible de charger le grand livre analytique"));
      setGl(null);
    } finally {
      setGlLoading(false);
    }
  }, [axeId, sectionId, exercice, brouillons]);

  useEffect(() => {
    if (onglet === "grand-livre") loadGl();
  }, [onglet, loadGl]);

  const r = data?.resultat ?? null;
  const axe = data?.axes.find((a) => a.id === data.axeId);
  const titreColonne = useCallback(
    (id: string) => (id === NON_AFFECTE ? "Non affecté" : data?.sections[id]?.code ?? "Section supprimée"),
    [data]
  );
  // On masque « Non affecté » quand tout est ventilé
  const colonnes = useMemo(
    () => (r ? r.colonnes.filter((c) => c !== NON_AFFECTE || r.parSection[c].charges !== 0 || r.parSection[c].produits !== 0) : []),
    [r]
  );

  function ouvrirGrandLivre(id: string) {
    setSectionId(id);
    setOnglet("grand-livre");
  }

  function exporterResultat() {
    if (!r || !axe || !data) return;
    import("@/lib/export/excel-generator").then(({ exportResultatAnalytiqueExcel }) =>
      exportResultatAnalytiqueExcel({
        exercice: data.exercice,
        axe: axe.libelle,
        colonnes: colonnes.map((id) => ({
          id,
          titre: id === NON_AFFECTE ? "Non affecté" : `${data.sections[id]?.code ?? "?"} — ${data.sections[id]?.libelle ?? ""}`,
        })),
        rubriques: r.rubriques.map((x) => ({ ...x, libelle: RUBRIQUES_SYSCOHADA[x.compte] ?? `Comptes ${x.compte}` })),
        parSection: r.parSection,
        total: r.total,
      })
    );
  }

  function exporterGrandLivre() {
    if (!gl) return;
    import("@/lib/export/excel-generator").then(({ exportGrandLivreAnalytiqueExcel }) =>
      exportGrandLivreAnalytiqueExcel({
        exercice: gl.exercice,
        axe: gl.axe.libelle,
        section: gl.section.code,
        mouvements: gl.mouvements,
      })
    );
  }

  const optionsSections = data
    ? [
        ...Object.entries(data.sections)
          .filter(([id, s]) => !s.archived || (r?.colonnes.includes(id) ?? false))
          .map(([id, s]) => ({ id, label: `${s.code} — ${s.libelle}${s.archived ? " (archivée)" : ""}` })),
        { id: NON_AFFECTE, label: "Non affecté" },
      ]
    : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="eyebrow">Comptabilité</p>
          <h2 className="page-title mt-2 flex items-center gap-2 text-2xl sm:text-3xl">
            <Layers3 className="h-6 w-6 text-primary" />
            Comptabilité analytique
          </h2>
          <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">
            Rentabilité par section : les charges et produits ventilés, plus la part « Non affecté », retombent toujours sur
            le résultat de la comptabilité générale.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link href={"/parametres/analytique" as Route}>
            <Button variant="outline" size="sm">
              <Settings2 className="h-3.5 w-3.5" /> Axes et règles
            </Button>
          </Link>
          <Button variant="outline" size="sm" onClick={() => (onglet === "resultat" ? load() : loadGl())} disabled={loading || glLoading}>
            <RefreshCw className={cn("h-3.5 w-3.5", (loading || glLoading) && "animate-spin")} /> Actualiser
          </Button>
        </div>
      </div>

      {/* Filtres */}
      {data && data.axes.length > 0 && (
        <div className="flex flex-wrap items-center gap-3 rounded-lg border bg-card p-3 shadow-paper">
          <label className="flex items-center gap-2 text-sm">
            <span className="font-mono text-[11px] uppercase tracking-widest text-muted-foreground">Axe</span>
            <select
              value={axeId}
              onChange={(e) => {
                setAxeId(e.target.value);
                setSectionId("");
                setGl(null);
                setOnglet("resultat");
              }}
              className="h-9 rounded-md border bg-background px-2 text-sm"
            >
              {data.axes.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.code} — {a.libelle}
                  {a.archived ? " (archivé)" : ""}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-2 text-sm">
            <span className="font-mono text-[11px] uppercase tracking-widest text-muted-foreground">Exercice</span>
            <select value={exercice} onChange={(e) => setExercice(e.target.value)} className="h-9 rounded-md border bg-background px-2 text-sm">
              {Array.from(new Set([new Date().getFullYear() + 1, ...data.exercicesDisponibles]))
                .sort((a, b) => b - a)
                .map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </label>
          <label className={cn("flex items-center gap-2 text-sm text-muted-foreground", onglet === "budget" && "hidden")}>
            <input type="checkbox" checked={brouillons} onChange={(e) => setBrouillons(e.target.checked)} className="h-4 w-4" />
            Inclure les brouillons
          </label>
          {r && (
            <div className="ml-auto flex items-center gap-2 text-xs text-muted-foreground" title="Part des montants de gestion affectée à une section de cet axe">
              <span>Affecté</span>
              <div className="h-2 w-28 overflow-hidden rounded-full bg-muted">
                <div className="h-full bg-primary" style={{ width: `${Math.round(r.tauxAffectation * 100)}%` }} />
              </div>
              <span className="font-mono">{Math.round(r.tauxAffectation * 100)} %</span>
            </div>
          )}
        </div>
      )}

      {error && (
        <div role="alert" className="flex items-center gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-4">
          <AlertTriangle className="h-4 w-4 shrink-0 text-destructive" />
          <p className="flex-1 text-sm">{error}</p>
          <Button size="sm" variant="outline" onClick={load}>Réessayer</Button>
        </div>
      )}

      {loading && !data ? (
        <div className="flex items-center justify-center gap-2 py-16 text-muted-foreground">
          <Loader2 className="h-5 w-5 animate-spin" />
          <span className="font-mono text-xs">Chargement…</span>
        </div>
      ) : data && data.axes.length === 0 ? (
        <div className="rounded-lg border border-dashed bg-card p-8 text-center shadow-paper">
          <Layers3 className="mx-auto h-9 w-9 text-muted-foreground" />
          <p className="mt-3 font-medium">Aucun axe analytique</p>
          <p className="mx-auto mt-1 max-w-lg text-sm text-muted-foreground">
            Créez vos axes (sites, activités, chantiers…) et leurs sections, puis ventilez vos écritures.
          </p>
          <Link href={"/parametres/analytique" as Route} className="mt-4 inline-block">
            <Button size="sm">Paramétrer l&apos;analytique</Button>
          </Link>
        </div>
      ) : data && r ? (
        <>
          {/* Onglets */}
          <div className="flex gap-1 border-b">
            {([
              ["resultat", "Résultat par section", PieChart],
              ["grand-livre", "Grand livre analytique", BookOpen],
              ["budget", "Budget", Target],
            ] as const).map(([id, label, Icon]) => (
              <button
                key={id}
                onClick={() => {
                  if (id === "grand-livre" && !sectionId) setSectionId(colonnes[0] ?? NON_AFFECTE);
                  setOnglet(id);
                }}
                className={cn(
                  "-mb-px flex items-center gap-1.5 border-b-2 px-3 py-2 text-sm transition-colors",
                  onglet === id ? "border-primary font-medium text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            ))}
          </div>

          {onglet === "budget" ? (
            <BudgetView axeId={axeId} exercice={exercice} canManage={canManage} />
          ) : onglet === "resultat" ? (
            <ResultatView
              r={r}
              colonnes={colonnes}
              titreColonne={titreColonne}
              sections={data.sections}
              onSection={ouvrirGrandLivre}
              onExport={exporterResultat}
            />
          ) : (
            <section className="space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <Button variant="ghost" size="sm" onClick={() => setOnglet("resultat")}>
                  <ArrowLeft className="h-3.5 w-3.5" /> Résultat
                </Button>
                <select
                  aria-label="Section"
                  value={sectionId}
                  onChange={(e) => setSectionId(e.target.value)}
                  className="h-9 rounded-md border bg-background px-2 text-sm"
                >
                  {optionsSections.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.label}
                    </option>
                  ))}
                </select>
                <Button variant="outline" size="sm" className="ml-auto" onClick={exporterGrandLivre} disabled={!gl || gl.mouvements.length === 0}>
                  <FileSpreadsheet className="h-3.5 w-3.5" /> Excel
                </Button>
              </div>

              {glLoading && !gl ? (
                <div className="flex items-center justify-center gap-2 py-12 text-muted-foreground">
                  <Loader2 className="h-5 w-5 animate-spin" />
                </div>
              ) : gl ? (
                <GrandLivreView gl={gl} onVentiler={setVentilLigne} />
              ) : null}
            </section>
          )}
        </>
      ) : null}

      {ventilLigne && (
        <VentilationDialog
          open
          onOpenChange={(o) => !o && setVentilLigne(null)}
          accountCode={ventilLigne.accountCode}
          libelle={ventilLigne.libelle}
          montant={ventilLigne.montantLigne}
          ligneId={ventilLigne.ligneId}
          onSaved={() => {
            setVentilLigne(null);
            load();
            loadGl();
          }}
        />
      )}
    </div>
  );
}

function ResultatView({
  r, colonnes, titreColonne, sections, onSection, onExport,
}: {
  r: ResultatAnalytique;
  colonnes: string[];
  titreColonne: (id: string) => string;
  sections: Record<string, SectionInfo>;
  onSection: (id: string) => void;
  onExport: () => void;
}) {
  const produits = r.rubriques.filter((x) => x.nature === "PRODUIT");
  const charges = r.rubriques.filter((x) => x.nature === "CHARGE");

  if (r.rubriques.length === 0) {
    return (
      <div className="rounded-lg border border-dashed bg-card p-8 text-center text-sm text-muted-foreground shadow-paper">
        Aucune charge ni aucun produit sur cet exercice.
      </div>
    );
  }

  const Ligne = ({ libelle, val, total, fort }: { libelle: React.ReactNode; val: (id: string) => number; total: number; fort?: boolean }) => (
    <tr className={cn("border-b last:border-0", fort && "bg-muted/40 font-semibold")}>
      <td className="sticky left-0 bg-card px-3 py-2 text-sm">{libelle}</td>
      {colonnes.map((c) => (
        <td key={c} className={cn("px-3 py-2 text-right text-xs", c === NON_AFFECTE && "bg-muted/20")}>
          <Montant v={val(c)} />
        </td>
      ))}
      <td className="border-l px-3 py-2 text-right text-xs font-semibold">
        <Montant v={total} />
      </td>
    </tr>
  );

  return (
    <section className="space-y-4">
      {/* Cartes de synthèse */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {colonnes.map((c) => {
          const col = r.parSection[c];
          const marge = col.produits !== 0 ? col.resultat / col.produits : null;
          return (
            <button
              key={c}
              onClick={() => onSection(c)}
              className={cn(
                "rounded-lg border bg-card p-4 text-left shadow-paper transition-colors hover:border-primary/50",
                c === NON_AFFECTE && "border-dashed"
              )}
            >
              <p className="font-mono text-[11px] uppercase tracking-widest text-muted-foreground">{titreColonne(c)}</p>
              <p className="truncate text-xs text-muted-foreground">
                {c === NON_AFFECTE ? "Montants non ventilés sur cet axe" : sections[c]?.libelle}
              </p>
              <p className={cn("mt-2 font-display text-xl font-semibold tabular-nums", col.resultat < 0 ? "text-destructive" : "text-foreground")}>
                {formatAmount(col.resultat)} <span className="text-xs font-normal text-muted-foreground">FCFA</span>
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Produits {formatAmount(col.produits)} · Charges {formatAmount(col.charges)}
                {marge !== null && c !== NON_AFFECTE && <> · Marge {Math.round(marge * 100)} %</>}
              </p>
            </button>
          );
        })}
      </div>

      <div className="rounded-lg border bg-card shadow-paper">
        <div className="flex items-center justify-between border-b px-4 py-3">
          <h3 className="font-mono text-[11px] uppercase tracking-widest text-muted-foreground">Compte de résultat analytique (FCFA)</h3>
          <Button variant="outline" size="sm" onClick={onExport}>
            <FileSpreadsheet className="h-3.5 w-3.5" /> Excel
          </Button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] border-collapse">
            <thead>
              <tr className="border-b bg-muted/50 text-xs">
                <th className="sticky left-0 bg-muted/50 px-3 py-2 text-left font-medium">Rubrique</th>
                {colonnes.map((c) => (
                  <th key={c} className="px-3 py-2 text-right font-medium">
                    <button onClick={() => onSection(c)} className="font-mono hover:text-primary hover:underline" title="Voir le grand livre de la section">
                      {titreColonne(c)}
                    </button>
                  </th>
                ))}
                <th className="border-l px-3 py-2 text-right font-medium">Total</th>
              </tr>
            </thead>
            <tbody>
              {produits.map((x) => (
                <Ligne
                  key={x.compte}
                  libelle={<><span className="font-mono text-xs text-muted-foreground">{x.compte}</span> {RUBRIQUES_SYSCOHADA[x.compte] ?? `Comptes ${x.compte}`}</>}
                  val={(c) => x.parSection[c] ?? 0}
                  total={x.total}
                />
              ))}
              <Ligne fort libelle="Total produits" val={(c) => r.parSection[c]?.produits ?? 0} total={r.total.produits} />
              {charges.map((x) => (
                <Ligne
                  key={x.compte}
                  libelle={<><span className="font-mono text-xs text-muted-foreground">{x.compte}</span> {RUBRIQUES_SYSCOHADA[x.compte] ?? `Comptes ${x.compte}`}</>}
                  val={(c) => x.parSection[c] ?? 0}
                  total={x.total}
                />
              ))}
              <Ligne fort libelle="Total charges" val={(c) => r.parSection[c]?.charges ?? 0} total={r.total.charges} />
              <Ligne fort libelle="Résultat analytique" val={(c) => r.parSection[c]?.resultat ?? 0} total={r.total.resultat} />
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

function GrandLivreView({ gl, onVentiler }: { gl: GrandLivreResponse; onVentiler: (m: Mouvement) => void }) {
  const nonAffecte = gl.section.id === NON_AFFECTE;
  if (gl.mouvements.length === 0) {
    return (
      <div className="rounded-lg border border-dashed bg-card p-8 text-center text-sm text-muted-foreground shadow-paper">
        {nonAffecte ? "Tout est ventilé sur cet axe pour cet exercice." : "Aucun mouvement imputé à cette section sur l'exercice."}
      </div>
    );
  }
  return (
    <div className="rounded-lg border bg-card shadow-paper">
      <div className="flex flex-wrap items-baseline gap-x-6 gap-y-1 border-b px-4 py-3 text-sm">
        <span className="font-medium">
          <span className="font-mono">{gl.section.code}</span> — {gl.section.libelle}
        </span>
        <span className="text-muted-foreground">Produits <Montant v={gl.totaux.produits} /></span>
        <span className="text-muted-foreground">Charges <Montant v={gl.totaux.charges} /></span>
        <span className="text-muted-foreground">Résultat <Montant v={gl.totaux.resultat} className="font-semibold" /></span>
        {gl.tronque && <span className="text-xs text-warning">Affichage limité aux 5 000 premiers mouvements — exportez pour tout voir.</span>}
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] border-collapse text-sm">
          <thead>
            <tr className="border-b bg-muted/50 text-xs">
              <th className="px-3 py-2 text-left font-medium">Date</th>
              <th className="px-3 py-2 text-left font-medium">Journal</th>
              <th className="px-3 py-2 text-left font-medium">Pièce</th>
              <th className="px-3 py-2 text-left font-medium">Libellé</th>
              <th className="px-3 py-2 text-right font-medium">Ligne</th>
              <th className="px-3 py-2 text-right font-medium">Imputé</th>
              <th className="w-10" />
            </tr>
          </thead>
          <tbody>
            {gl.comptes.map((c) => (
              <CompteBloc key={c.code} compte={c} mouvements={gl.mouvements.filter((m) => m.accountCode === c.code)} onVentiler={onVentiler} />
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function CompteBloc({
  compte, mouvements, onVentiler,
}: {
  compte: GrandLivreResponse["comptes"][number];
  mouvements: Mouvement[];
  onVentiler: (m: Mouvement) => void;
}) {
  return (
    <>
      <tr className="border-b bg-muted/20">
        <td colSpan={7} className="px-3 py-1.5 text-xs font-semibold">
          <span className="font-mono text-primary">{compte.code}</span> {compte.libelle ?? ""}
          <span className="ml-2 font-normal text-muted-foreground">({compte.nature === "CHARGE" ? "charge" : "produit"})</span>
        </td>
      </tr>
      {mouvements.map((m) => (
        <tr key={m.ligneId} className="border-b hover:bg-muted/20">
          <td className="px-3 py-1.5 text-xs">{formatDate(m.date)}</td>
          <td className="px-3 py-1.5 font-mono text-[10px]">{m.journal}</td>
          <td className="px-3 py-1.5 font-mono text-xs text-muted-foreground">
            {m.piece}
            {m.status === "BROUILLON" && <span className="ml-1 rounded bg-warning/15 px-1 text-[9px] text-warning">brouillon</span>}
          </td>
          <td className="px-3 py-1.5">{m.libelle}</td>
          <td className="px-3 py-1.5 text-right font-mono text-xs text-muted-foreground tabular-nums">
            {formatAmount(m.montantLigne)} {m.sens}
          </td>
          <td className="px-3 py-1.5 text-right text-xs">
            <Montant v={m.montant} />
          </td>
          <td className="px-1 py-1">
            {isVentilable(m.accountCode) && (
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7 text-muted-foreground"
                disabled={m.status === "CLOTURE"}
                title={m.status === "CLOTURE" ? "Exercice clôturé" : "Modifier la ventilation"}
                aria-label="Modifier la ventilation"
                onClick={() => onVentiler(m)}
              >
                <Layers3 className="h-3.5 w-3.5" />
              </Button>
            )}
          </td>
        </tr>
      ))}
      <tr className="border-b">
        <td colSpan={5} className="px-3 py-1.5 text-right text-xs text-muted-foreground">
          Total {compte.code} ({compte.nbMouvements} mouvement{compte.nbMouvements > 1 ? "s" : ""})
        </td>
        <td className="px-3 py-1.5 text-right text-xs font-semibold">
          <Montant v={compte.total} />
        </td>
        <td />
      </tr>
    </>
  );
}
