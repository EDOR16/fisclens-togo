"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import {
  Layers3, Plus, Archive, ArchiveRestore, Trash2, Pencil, Check, X, Loader2, AlertTriangle, RefreshCw, Info,
} from "lucide-react";
import { api, ApiException } from "@/lib/api-client";
import { useAuth } from "@/lib/auth-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { ReglesCard } from "@/components/analytique/regles-card";

type Section = { id: string; code: string; libelle: string; archived: boolean; nbVentilations: number };
type Axe = { id: string; code: string; libelle: string; archived: boolean; sections: Section[] };
type AxesResponse = { maxAxes: number; axes: Axe[] };

const MANAGER_ROLES = ["GERANT", "CABINET", "ADMIN_SYS"];
const WRITE_ROLES = ["GERANT", "COMPTABLE", "CABINET", "ADMIN_SYS"];

function errMsg(err: unknown, fallback: string) {
  return err instanceof ApiException ? err.message : fallback;
}

export default function AnalytiquePage() {
  const { user } = useAuth();
  const canManage = !!user && (user.isSuperAdmin || MANAGER_ROLES.includes(user.role));
  const canWrite = !!user && (user.isSuperAdmin || WRITE_ROLES.includes(user.role));

  const [data, setData] = useState<AxesResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [showArchived, setShowArchived] = useState(false);

  const [newAxe, setNewAxe] = useState({ code: "", libelle: "" });

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await api.get<AxesResponse>("/analytique/axes"));
    } catch (err) {
      setError(errMsg(err, "Impossible de charger le paramétrage analytique"));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function run(key: string, fn: () => Promise<unknown>, success: string) {
    setBusy(key);
    try {
      await fn();
      toast.success(success);
      await load();
      return true;
    } catch (err) {
      toast.error(errMsg(err, "Opération impossible — réessayez"));
      return false;
    } finally {
      setBusy(null);
    }
  }

  async function createAxe(e: React.FormEvent) {
    e.preventDefault();
    const ok = await run("new-axe", () => api.post("/analytique/axes", newAxe), `Axe « ${newAxe.libelle} » créé`);
    if (ok) setNewAxe({ code: "", libelle: "" });
  }

  const axes = data?.axes ?? [];
  const actifs = axes.filter((a) => !a.archived);
  const visibles = showArchived ? axes : actifs;
  const maxAxes = data?.maxAxes ?? 3;

  return (
    <div className="space-y-6 sm:space-y-8">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="eyebrow">Paramètres</p>
          <h2 className="page-title mt-2 flex items-center gap-2 text-2xl sm:text-3xl">
            <Layers3 className="h-6 w-6 text-primary" />
            Comptabilité analytique
          </h2>
          <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">
            Répartissez vos charges et produits par site, activité ou chantier pour connaître la rentabilité de chacun.
            La comptabilité générale, la TVA et les états SYSCOHADA ne sont pas modifiés.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {axes.some((a) => a.archived) && (
            <Button variant="outline" size="sm" onClick={() => setShowArchived((v) => !v)}>
              {showArchived ? "Masquer les archivés" : "Afficher les archivés"}
            </Button>
          )}
          <Button variant="outline" size="sm" onClick={load} disabled={loading}>
            <RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} />
            Actualiser
          </Button>
        </div>
      </div>

      {error && (
        <div role="alert" className="flex items-center gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-4">
          <AlertTriangle className="h-4 w-4 shrink-0 text-destructive" />
          <p className="flex-1 text-sm text-foreground">{error}</p>
          <Button size="sm" variant="outline" onClick={load}>Réessayer</Button>
        </div>
      )}

      {!canManage && data && (
        <div className="flex items-start gap-3 rounded-lg border bg-card p-4 text-sm text-muted-foreground">
          <Info className="mt-0.5 h-4 w-4 shrink-0" />
          Seuls le gérant et le cabinet peuvent créer ou modifier les axes et sections. Vous pouvez ventiler vos écritures sur les sections existantes.
        </div>
      )}

      {loading && !data ? (
        <div className="flex items-center justify-center gap-2 py-16 text-muted-foreground">
          <Loader2 className="h-5 w-5 animate-spin" />
          <span className="font-mono text-xs">Chargement…</span>
        </div>
      ) : (
        <>
          {data && actifs.length === 0 && (
            <div className="rounded-lg border border-dashed bg-card p-8 text-center shadow-paper">
              <Layers3 className="mx-auto h-9 w-9 text-muted-foreground" />
              <p className="mt-3 font-medium text-foreground">Aucun axe analytique</p>
              <p className="mx-auto mt-1 max-w-lg text-sm text-muted-foreground">
                Créez un premier axe, par exemple <strong>SITES</strong> (Lomé, Kara…), <strong>ACTIVITES</strong> (négoce,
                services…) ou <strong>CHANTIERS</strong>. Vous pourrez en créer jusqu&apos;à {maxAxes}.
              </p>
            </div>
          )}

          <div className="grid gap-6 xl:grid-cols-2">
            {visibles.map((axe) => (
              <AxeCard key={axe.id} axe={axe} canManage={canManage} busy={busy} run={run} />
            ))}
          </div>

          {canManage && data && (
            <form onSubmit={createAxe} className="rounded-lg border bg-card p-5 shadow-paper">
              <div className="flex items-center justify-between gap-3">
                <h3 className="font-mono text-[11px] uppercase tracking-widest text-muted-foreground">Nouvel axe</h3>
                <span className="font-mono text-[11px] text-muted-foreground">
                  {actifs.length}/{maxAxes} axes actifs
                </span>
              </div>
              {actifs.length >= maxAxes ? (
                <p className="mt-3 text-sm text-muted-foreground">
                  Limite de {maxAxes} axes actifs atteinte. Archivez un axe pour en créer un autre.
                </p>
              ) : (
                <div className="mt-3 flex flex-col gap-3 sm:flex-row">
                  <Input
                    aria-label="Code de l'axe"
                    placeholder="Code (ex. SITES)"
                    value={newAxe.code}
                    onChange={(e) => setNewAxe({ ...newAxe, code: e.target.value.toUpperCase() })}
                    maxLength={20}
                    className="font-mono sm:w-44"
                    required
                  />
                  <Input
                    aria-label="Libellé de l'axe"
                    placeholder="Libellé (ex. Sites d'exploitation)"
                    value={newAxe.libelle}
                    onChange={(e) => setNewAxe({ ...newAxe, libelle: e.target.value })}
                    maxLength={80}
                    required
                  />
                  <Button type="submit" disabled={busy === "new-axe"}>
                    {busy === "new-axe" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                    Créer l&apos;axe
                  </Button>
                </div>
              )}
            </form>
          )}

          {actifs.some((a) => a.sections.some((s) => !s.archived)) && (
            <ReglesCard axes={actifs} canManage={canManage} canWrite={canWrite} />
          )}
        </>
      )}
    </div>
  );
}

function AxeCard(props: {
  axe: Axe;
  canManage: boolean;
  busy: string | null;
  run: (key: string, fn: () => Promise<unknown>, success: string) => Promise<boolean>;
}) {
  const { axe, canManage, busy, run } = props;
  const [editing, setEditing] = useState(false);
  const [libelle, setLibelle] = useState(axe.libelle);
  const [newSection, setNewSection] = useState({ code: "", libelle: "" });
  const [showArchivedSections, setShowArchivedSections] = useState(false);

  const sections = showArchivedSections ? axe.sections : axe.sections.filter((s) => !s.archived);
  const nbArchivees = axe.sections.filter((s) => s.archived).length;

  async function addSection(e: React.FormEvent) {
    e.preventDefault();
    const ok = await run(
      `new-section-${axe.id}`,
      () => api.post("/analytique/sections", { axeId: axe.id, ...newSection }),
      `Section « ${newSection.libelle} » ajoutée`
    );
    if (ok) setNewSection({ code: "", libelle: "" });
  }

  return (
    <section className={cn("overflow-hidden rounded-lg border bg-card shadow-paper", axe.archived && "opacity-70")}>
      <header className="flex items-center justify-between gap-3 bg-sidebar px-5 py-3 text-sidebar-foreground">
        {editing ? (
          <form
            className="flex flex-1 items-center gap-2"
            onSubmit={async (e) => {
              e.preventDefault();
              if (await run(`axe-${axe.id}`, () => api.patch(`/analytique/axes/${axe.id}`, { libelle }), "Axe renommé")) {
                setEditing(false);
              }
            }}
          >
            <Input value={libelle} onChange={(e) => setLibelle(e.target.value)} className="h-8 text-sm text-foreground" autoFocus maxLength={80} />
            <Button type="submit" size="sm" variant="ghost" className="h-8 text-sidebar-foreground" aria-label="Valider">
              <Check className="h-4 w-4" />
            </Button>
            <Button type="button" size="sm" variant="ghost" className="h-8 text-sidebar-foreground" aria-label="Annuler" onClick={() => { setEditing(false); setLibelle(axe.libelle); }}>
              <X className="h-4 w-4" />
            </Button>
          </form>
        ) : (
          <div className="min-w-0">
            <p className="font-mono text-[11px] uppercase tracking-widest text-sidebar-muted">{axe.code}</p>
            <h3 className="truncate font-display text-base">{axe.libelle}</h3>
          </div>
        )}
        {canManage && !editing && (
          <div className="flex shrink-0 items-center gap-1">
            {axe.archived && <Badge variant="secondary">Archivé</Badge>}
            <Button size="sm" variant="ghost" className="h-8 text-sidebar-foreground" aria-label="Renommer l'axe" onClick={() => setEditing(true)}>
              <Pencil className="h-3.5 w-3.5" />
            </Button>
            <Button
              size="sm"
              variant="ghost"
              className="h-8 text-sidebar-foreground"
              aria-label={axe.archived ? "Réactiver l'axe" : "Archiver l'axe"}
              disabled={busy === `axe-${axe.id}`}
              onClick={() =>
                run(
                  `axe-${axe.id}`,
                  () => api.patch(`/analytique/axes/${axe.id}`, { archived: !axe.archived }),
                  axe.archived ? "Axe réactivé" : "Axe archivé"
                )
              }
            >
              {axe.archived ? <ArchiveRestore className="h-3.5 w-3.5" /> : <Archive className="h-3.5 w-3.5" />}
            </Button>
          </div>
        )}
      </header>

      {sections.length === 0 ? (
        <p className="px-5 py-6 text-center text-sm text-muted-foreground">Aucune section pour cet axe.</p>
      ) : (
        <ul className="divide-y divide-border/70">
          {sections.map((s) => (
            <li key={s.id} className={cn("flex items-center gap-3 px-5 py-2.5", s.archived && "opacity-60")}>
              <span className="num w-24 shrink-0 truncate text-xs font-semibold text-foreground">{s.code}</span>
              <span className="min-w-0 flex-1 truncate text-sm text-foreground">{s.libelle}</span>
              <span className="shrink-0 font-mono text-[11px] text-muted-foreground" title="Lignes ventilées">
                {s.nbVentilations} {s.nbVentilations > 1 ? "lignes" : "ligne"}
              </span>
              {s.archived && <Badge variant="secondary">Archivée</Badge>}
              {canManage && (
                <div className="flex shrink-0 items-center">
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-7 px-2"
                    aria-label={s.archived ? `Réactiver ${s.libelle}` : `Archiver ${s.libelle}`}
                    disabled={busy === `section-${s.id}`}
                    onClick={() =>
                      run(
                        `section-${s.id}`,
                        () => api.patch(`/analytique/sections/${s.id}`, { archived: !s.archived }),
                        s.archived ? "Section réactivée" : "Section archivée"
                      )
                    }
                  >
                    {s.archived ? <ArchiveRestore className="h-3.5 w-3.5" /> : <Archive className="h-3.5 w-3.5" />}
                  </Button>
                  {s.nbVentilations === 0 && (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-7 px-2 text-destructive"
                      aria-label={`Supprimer ${s.libelle}`}
                      disabled={busy === `section-${s.id}`}
                      onClick={() => {
                        if (window.confirm(`Supprimer la section « ${s.libelle} » ?`)) {
                          run(`section-${s.id}`, () => api.delete(`/analytique/sections/${s.id}`), "Section supprimée");
                        }
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {nbArchivees > 0 && (
        <button
          className="w-full border-t px-5 py-2 text-left text-xs text-muted-foreground hover:text-foreground"
          onClick={() => setShowArchivedSections((v) => !v)}
        >
          {showArchivedSections ? "Masquer" : "Afficher"} {nbArchivees} section{nbArchivees > 1 ? "s" : ""} archivée{nbArchivees > 1 ? "s" : ""}
        </button>
      )}

      {canManage && !axe.archived && (
        <form onSubmit={addSection} className="flex flex-col gap-2 border-t bg-muted/30 px-5 py-3 sm:flex-row">
          <Input
            aria-label="Code de la section"
            placeholder="Code (ex. LOME)"
            value={newSection.code}
            onChange={(e) => setNewSection({ ...newSection, code: e.target.value.toUpperCase() })}
            maxLength={20}
            className="h-8 font-mono text-sm sm:w-36"
            required
          />
          <Input
            aria-label="Libellé de la section"
            placeholder="Libellé (ex. Agence de Lomé)"
            value={newSection.libelle}
            onChange={(e) => setNewSection({ ...newSection, libelle: e.target.value })}
            maxLength={80}
            className="h-8 text-sm"
            required
          />
          <Button type="submit" size="sm" variant="outline" className="h-8" disabled={busy === `new-section-${axe.id}`}>
            {busy === `new-section-${axe.id}` ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
            Ajouter
          </Button>
        </form>
      )}
    </section>
  );
}
