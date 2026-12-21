"use client";

import Link from "next/link";
import type { Route } from "next";
import { usePathname } from "next/navigation";
import { BookOpen, Columns3, Globe, Heart, History, Home, Landmark, Search, Ship, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

type Langue = "fr" | "en";
type Lien = { href: string; label: string; Icone: LucideIcon; actif: boolean };

/** Sur téléphone, les endroits où l'on revient, toujours sous le pouce. */
function BarreBas({ label, liens }: { label: string; liens: Lien[] }) {
  return (
    <nav aria-label={label} className="sticky bottom-0 z-30 -mx-4 !mb-[-2rem] !mt-auto border-t bg-card pb-[env(safe-area-inset-bottom)] md:hidden">
      <ul className="flex">
        {liens.map(({ href, label: nom, Icone, actif }) => (
          <li key={href} className="min-w-0 flex-1">
            <Link
              href={href as Route}
              aria-current={actif ? "page" : undefined}
              className={cn("flex min-h-14 flex-col items-center justify-center gap-1 text-xs", actif ? "font-medium text-primary" : "text-muted-foreground")}
            >
              <Icone className="h-5 w-5" /> {nom}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** Les cinq rubriques de la bibliothèque. */
export function BarreRubriques({ langue }: { langue: Langue }) {
  const chemin = usePathname() ?? "";
  const en = langue === "en";
  const base = en ? "/library" : "/bibliotheque";
  const liens = [
    { href: base, label: en ? "States" : "États", Icone: Globe },
    { href: `${base}/${en ? "compare" : "comparer"}`, label: en ? "Compare" : "Comparer", Icone: Columns3 },
    { href: `${base}/${en ? "taxes" : "impots"}`, label: en ? "Taxes" : "Impôts", Icone: Landmark },
    { href: `${base}/${en ? "texts" : "textes"}`, label: en ? "Texts" : "Textes", Icone: BookOpen },
    { href: `${base}/${en ? "customs" : "douane"}`, label: en ? "Customs" : "Douane", Icone: Ship },
  ].map((l) => ({ ...l, actif: l.href === chemin }));
  return <BarreBas label={en ? "Library sections" : "Rubriques de la bibliothèque"} liens={liens} />;
}

/** Dans les textes : favoris, historique et recherche, avec le retour à l'accueil. */
export function BarreTextes({ langue }: { langue: Langue }) {
  const chemin = usePathname() ?? "";
  const en = langue === "en";
  const racine = en ? "/library" : "/bibliotheque";
  const base = en ? "/library/texts" : "/bibliotheque/textes";
  const liens = [
    { href: racine, label: en ? "Home" : "Accueil", Icone: Home },
    { href: base, label: en ? "Texts" : "Textes", Icone: BookOpen },
    { href: `${base}/favoris`, label: en ? "Favourites" : "Favoris", Icone: Heart },
    { href: `${base}/historique`, label: en ? "History" : "Historique", Icone: History },
    { href: `${base}#recherche`, label: en ? "Search" : "Recherche", Icone: Search },
  ].map((l) => ({ ...l, actif: l.href === chemin }));
  return <BarreBas label={en ? "Texts" : "Textes"} liens={liens} />;
}
