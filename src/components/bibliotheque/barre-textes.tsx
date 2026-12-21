"use client";

import Link from "next/link";
import type { Route } from "next";
import { usePathname } from "next/navigation";
import { BookOpen, Heart, History, Search } from "lucide-react";
import { cn } from "@/lib/utils";

/** Sur téléphone, les quatre endroits où l'on revient, toujours sous le pouce. */
export function BarreTextes({ langue }: { langue: "fr" | "en" }) {
  const chemin = usePathname() ?? "";
  const base = langue === "en" ? "/library/texts" : "/bibliotheque/textes";
  const liens = [
    { href: base, label: langue === "en" ? "Texts" : "Textes", Icone: BookOpen },
    { href: `${base}/favoris`, label: langue === "en" ? "Favourites" : "Favoris", Icone: Heart },
    { href: `${base}/historique`, label: langue === "en" ? "History" : "Historique", Icone: History },
    { href: `${base}#recherche`, label: langue === "en" ? "Search" : "Recherche", Icone: Search },
  ];
  return (
    <nav aria-label={langue === "en" ? "Texts" : "Textes"} className="sticky bottom-0 z-30 -mx-4 !mb-[-2rem] !mt-auto border-t bg-card pb-[env(safe-area-inset-bottom)] md:hidden">
      <ul className="grid grid-cols-4">
        {liens.map(({ href, label, Icone }) => (
          <li key={href}>
            <Link
              href={href as Route}
              aria-current={href === chemin ? "page" : undefined}
              className={cn("flex min-h-14 flex-col items-center justify-center gap-1 text-xs", href === chemin ? "font-medium text-primary" : "text-muted-foreground")}
            >
              <Icone className="h-5 w-5" /> {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
