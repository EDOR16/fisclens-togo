import Link from "next/link";
import type { Route } from "next";
import type { ResultatRecherche } from "@/lib/bibliotheque/textes-articles";
import { NOMS_ANGLAIS } from "@/lib/bibliotheque/noms-anglais";
import { DrapeauPays } from "@/components/ui/selecteur-pays";

export const BASE_TEXTES = { fr: "/bibliotheque/textes", en: "/library/texts" } as const;

/** Liste de résultats de recherche ; utilisable côté serveur comme côté client. */
export function ResultatsTextes({ resultats, langue = "fr", nomsPays }: { resultats: ResultatRecherche[]; langue?: "fr" | "en"; nomsPays: Record<string, string> }) {
  return (
    <ul className="divide-y rounded-lg border">
      {resultats.map((r) => (
        <li key={`${r.code}-${r.index}`} className="space-y-1 p-3 text-sm">
          <Link href={`${BASE_TEXTES[langue]}/${r.code}/${r.index}` as Route} className="flex flex-wrap items-center gap-2 font-medium hover:underline">
            <DrapeauPays code={r.pays} className="h-3.5 w-5 rounded-sm" />
            {langue === "en" ? (NOMS_ANGLAIS[r.pays] ?? r.pays) : (nomsPays[r.pays] ?? r.pays)} · {r.numero.startsWith("Annexe") ? r.numero : `Article ${r.numero}`}
          </Link>
          {r.chemin && <p className="text-xs text-muted-foreground" lang="fr">{r.chemin}</p>}
          <p className="text-muted-foreground" lang="fr">
            {r.extrait}
          </p>
        </li>
      ))}
    </ul>
  );
}
