"use client";

import * as React from "react";
import Link from "next/link";
import type { Route } from "next";
import { Heart } from "lucide-react";
import { basculer, brutListe, changerListe, contient, lireListe, suivreListes, type ArticleGarde, type Liste } from "@/lib/bibliotheque/mes-articles";
import { LigneArticle } from "@/components/bibliotheque/resultats-textes";
import { cn } from "@/lib/utils";

function useListe(liste: Liste): ArticleGarde[] {
  const brut = React.useSyncExternalStore(suivreListes, () => brutListe(liste), () => null);
  return React.useMemo(() => lireListe(brut), [brut]);
}

export function BoutonFavori({ article, langue = "fr", className }: { article: ArticleGarde; langue?: "fr" | "en"; className?: string }) {
  const garde = contient(useListe("favoris"), article);
  const libelle = langue === "en" ? (garde ? "Remove from favourites" : "Add to favourites") : garde ? "Retirer des favoris" : "Ajouter aux favoris";
  return (
    <button
      type="button"
      onClick={() => changerListe("favoris", (l) => basculer(l, article))}
      aria-pressed={garde}
      aria-label={`${libelle} (${article.numero})`}
      title={libelle}
      className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-primary/10 hover:text-primary", garde && "text-primary", className)}
    >
      <Heart className={cn("h-5 w-5", garde && "fill-current")} />
    </button>
  );
}

const T = {
  fr: {
    favoris: { titre: "Favoris", vide: "Aucun favori pour l'instant.", aide: "Touchez le cœur d'un article pour le retrouver ici." },
    historique: { titre: "Historique", vide: "Aucun article lu pour l'instant.", aide: "Les 50 derniers articles ouverts s'affichent ici." },
    local: "Cette liste reste sur cet appareil.",
    parcourir: "Parcourir les textes",
    effacer: "Effacer l'historique",
  },
  en: {
    favoris: { titre: "Favourites", vide: "No favourites yet.", aide: "Tap the heart on an article to find it here." },
    historique: { titre: "History", vide: "No articles read yet.", aide: "The last 50 articles you open appear here." },
    local: "This list stays on this device.",
    parcourir: "Browse the texts",
    effacer: "Clear history",
  },
} as const;

export function MesArticles({ liste, langue }: { liste: Liste; langue: "fr" | "en" }) {
  const t = T[langue];
  const articles = useListe(liste);
  const base = langue === "en" ? "/library/texts" : "/bibliotheque/textes";
  return (
    <div className="mx-auto w-full max-w-3xl space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-semibold">{t[liste].titre}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{t.local}</p>
        </div>
        {liste === "historique" && articles.length > 0 && (
          <button type="button" onClick={() => changerListe("historique", () => [])} className="rounded-lg border px-3 py-2 text-sm hover:border-primary">
            {t.effacer}
          </button>
        )}
      </div>
      {articles.length === 0 ? (
        <div className="rounded-xl border border-dashed p-8 text-center">
          <p className="font-medium">{t[liste].vide}</p>
          <p className="mt-1 text-sm text-muted-foreground">{t[liste].aide}</p>
          <Link href={base as Route} className="mt-4 inline-block rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground">
            {t.parcourir}
          </Link>
        </div>
      ) : (
        <ul className="space-y-2">
          {articles.map((a) => (
            <LigneArticle key={`${a.code}-${a.index}`} article={a} langue={langue} />
          ))}
        </ul>
      )}
    </div>
  );
}
