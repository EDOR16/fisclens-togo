import Link from "next/link";
import type { Route } from "next";
import { DrapeauPays } from "@/components/ui/selecteur-pays";

/** Hauteur minimale de la page, pour que la barre reste en bas même quand il y a peu à lire. */
export const PAGE_AVEC_BARRE = "flex min-h-[calc(100dvh-5.6rem)] flex-col md:block md:min-h-0";
export const PAGE_RUBRIQUE = `${PAGE_AVEC_BARRE} space-y-5 sm:space-y-6`;
export const TITRE_PAGE = "text-2xl font-semibold sm:text-3xl";
export const CARTE = "rounded-xl border bg-card";
export const PASTILLE = "flex min-h-11 w-16 shrink-0 items-center justify-center break-words rounded-lg bg-secondary px-1 text-center text-sm font-semibold leading-tight tabular-nums";
export const BOUTON_SECONDAIRE = "inline-flex min-h-10 items-center gap-2 rounded-lg border bg-card px-3 text-sm font-medium hover:border-primary";
export const LIEN_TEXTE = "block rounded-xl border bg-card p-3 text-sm font-medium transition-colors hover:border-primary";
export const ONGLET = (actif: boolean) =>
  `shrink-0 whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-medium ${actif ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"}`;
export const RANGEE_ONGLETS = "-mx-4 flex gap-1 overflow-x-auto border-b px-4 [scrollbar-width:none] sm:mx-0 sm:px-0";

/** Groupe repliable : <details className={REPLI}><summary className={TITRE_REPLI}>. */
export const REPLI = "group overflow-hidden rounded-xl border bg-card";
export const TITRE_REPLI =
  "flex min-h-12 cursor-pointer list-none items-center gap-3 px-4 py-3 text-base font-medium leading-snug hover:bg-primary/5 after:h-2 after:w-2 after:shrink-0 after:rotate-45 after:border-b-2 after:border-r-2 after:border-current after:opacity-60 group-open:after:rotate-[225deg] [&::-webkit-details-marker]:hidden";

/** Onglets d'une rubrique ; `court` remplace le libellé sur téléphone. */
export function Onglets({ label, onglets }: { label: string; onglets: Array<{ href: string; label: string; court?: string; actif: boolean }> }) {
  return (
    <nav className={RANGEE_ONGLETS} aria-label={label}>
      {onglets.map((o) => (
        <Link key={o.href} href={o.href as Route} aria-current={o.actif ? "page" : undefined} className={ONGLET(o.actif)}>
          {o.court ? (
            <>
              <span className="sm:hidden">{o.court}</span>
              <span className="hidden sm:inline">{o.label}</span>
            </>
          ) : (
            o.label
          )}
        </Link>
      ))}
    </nav>
  );
}

/** Ligne de liste cliquable : pastille, intitulé, État. */
export function LigneFiche({ href, pastille, titre, pays, detail }: { href: string; pastille: string; titre: string; pays?: string; detail: string }) {
  return (
    <li className="relative flex items-start gap-3 rounded-xl border bg-card p-3 transition-colors focus-within:border-primary hover:border-primary">
      <span className={PASTILLE}>{pastille}</span>
      <div className="min-w-0 flex-1 space-y-1 text-sm">
        <Link href={href as Route} prefetch={false} className="font-medium after:absolute after:inset-0 after:rounded-xl focus-visible:outline-none" lang="fr">
          {titre}
        </Link>
        <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
          {pays && <DrapeauPays code={pays} className="mt-0.5 h-3 w-[1.125rem] shrink-0 rounded-sm" />}
          <span className="min-w-0">{detail}</span>
        </p>
      </div>
    </li>
  );
}
