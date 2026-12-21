"use client";

import { useCallback, useEffect, useState } from "react";
import { ExternalLink } from "lucide-react";
import { api } from "@/lib/api-client";
import { STATUTS_SIGNALEMENT, type StatutSignalement } from "@/lib/bibliotheque/signalements";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Signalement = { id: string; code: string; titre: string; articleIndex: number; numero: string; passage: string; message: string; statut: StatutSignalement; createdAt: string };

const LIBELLES: Record<StatutSignalement, string> = { A_TRAITER: "À traiter", CORRIGE: "Corrigés", ECARTE: "Écartés" };

/** Fautes signalées par les lecteurs. Le texte se corrige dans les données du site ; ici on suit ce qui est fait. */
export function AdminSignalements() {
  const [statut, setStatut] = useState<StatutSignalement>("A_TRAITER");
  const [liste, setListe] = useState<Signalement[] | null>(null);
  const [aTraiter, setATraiter] = useState(0);
  const [erreur, setErreur] = useState("");

  const charger = useCallback(async () => {
    try {
      const r = await api.get<{ signalements: Signalement[]; aTraiter: number }>("/admin/signalements", { params: { statut } });
      setListe(r.signalements);
      setATraiter(r.aTraiter);
      setErreur("");
    } catch {
      setErreur("La liste n'a pas pu être chargée. Rechargez la page.");
    }
  }, [statut]);

  useEffect(() => {
    setListe(null);
    charger();
  }, [charger]);

  const classer = async (id: string, nouveau: StatutSignalement) => {
    try {
      await api.patch(`/admin/signalements/${id}`, { statut: nouveau });
      await charger();
    } catch {
      setErreur("Le changement n'a pas été enregistré. Réessayez.");
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-5 p-4 sm:p-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold">Fautes signalées dans les textes</h1>
        <p className="text-sm text-muted-foreground">
          Comparez chaque signalement au document officiel. Marquer « corrigé » ne modifie pas le texte : la correction se fait dans les données du site.
        </p>
      </div>
      <div className="flex gap-1 overflow-x-auto border-b">
        {STATUTS_SIGNALEMENT.map((s) => (
          <button
            key={s}
            type="button"
            aria-pressed={s === statut}
            onClick={() => setStatut(s)}
            className={cn("whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-medium", s === statut ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground")}
          >
            {LIBELLES[s]}
            {s === "A_TRAITER" && ` (${aTraiter})`}
          </button>
        ))}
      </div>
      {erreur && (
        <p role="alert" className="text-sm text-destructive">
          {erreur}
        </p>
      )}
      {!erreur && liste === null && <p className="text-sm text-muted-foreground">Chargement…</p>}
      {liste?.length === 0 && <p className="text-sm text-muted-foreground">Aucun signalement ici.</p>}
      <ul className="space-y-2">
        {liste?.map((s) => (
          <li key={s.id} className="space-y-3 rounded-xl border bg-card p-4 text-sm">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <a href={`/bibliotheque/textes/${s.code}/${s.articleIndex}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-medium underline">
                {s.titre}, article {s.numero} <ExternalLink className="h-3 w-3" />
              </a>
              <span className="text-xs text-muted-foreground">{new Date(s.createdAt).toLocaleString("fr-FR", { dateStyle: "medium", timeStyle: "short" })}</span>
            </div>
            {s.passage && <p className="rounded-lg bg-secondary px-3 py-2">{s.passage}</p>}
            <p className="whitespace-pre-wrap break-words">{s.message}</p>
            <div className="flex flex-wrap gap-2">
              {STATUTS_SIGNALEMENT.filter((x) => x !== s.statut).map((x) => (
                <Button key={x} size="sm" variant={x === "CORRIGE" ? "default" : "outline"} onClick={() => classer(s.id, x)}>
                  {x === "CORRIGE" ? "Marquer corrigé" : x === "ECARTE" ? "Écarter" : "Remettre à traiter"}
                </Button>
              ))}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
