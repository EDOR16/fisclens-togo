import Link from "next/link";
import type { Route } from "next";
import type { ResultatRecherche } from "@/lib/bibliotheque/textes-articles";
import type { ArticleGarde } from "@/lib/bibliotheque/mes-articles";
import { NOMS_ANGLAIS } from "@/lib/bibliotheque/noms-anglais";
import { paysParCode } from "@/lib/pays/registre";
import { BoutonFavori } from "@/components/bibliotheque/mes-articles";
import { DrapeauPays } from "@/components/ui/selecteur-pays";

export const BASE_TEXTES = { fr: "/bibliotheque/textes", en: "/library/texts" } as const;

/** Hauteur minimale de la page, pour que la barre reste en bas même quand il y a peu à lire. */
export const PAGE_AVEC_BARRE = "flex min-h-[calc(100dvh-5.6rem)] flex-col md:block md:min-h-0";

export const libelleArticle = (numero: string) => (numero.startsWith("Annexe") ? numero : `Article ${numero}`);
/** Dernier niveau de l'intitulé : ce dont parle l'article. */
export const intitule = (chemin: string) => chemin.split(" › ").at(-1) ?? "";

/** Une ligne de liste : le numéro, l'intitulé, le texte d'où il vient, le favori. */
export function LigneArticle({ article: a, langue = "fr", extrait }: { article: ArticleGarde; langue?: "fr" | "en"; extrait?: string }) {
  const pays = langue === "en" ? (NOMS_ANGLAIS[a.pays] ?? a.pays) : (paysParCode(a.pays)?.nom ?? a.pays);
  return (
    <li className="relative flex items-start gap-3 rounded-xl border bg-card p-3 transition-colors focus-within:border-primary hover:border-primary">
      <span className="flex min-h-11 w-16 shrink-0 items-center justify-center break-words rounded-lg bg-secondary px-1 text-center text-sm font-semibold leading-tight tabular-nums" aria-hidden>
        {a.numero}
      </span>
      <div className="min-w-0 flex-1 space-y-1 text-sm">
        {/* Le lien couvre toute la ligne ; le favori reste au-dessus. */}
        <Link href={`${BASE_TEXTES[langue]}/${a.code}/${a.index}` as Route} className="line-clamp-2 font-medium after:absolute after:inset-0 after:rounded-xl focus-visible:outline-none" lang="fr">
          <span className="sr-only">{libelleArticle(a.numero)} : </span>
          {a.titre || libelleArticle(a.numero)}
        </Link>
        <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
          <DrapeauPays code={a.pays} className="mt-0.5 h-3 w-[1.125rem] shrink-0 rounded-sm" />
          <span className="min-w-0">
            {pays}, {a.court}
          </span>
        </p>
        {extrait && (
          <p className="line-clamp-3 text-muted-foreground" lang="fr">
            {extrait}
          </p>
        )}
      </div>
      <BoutonFavori article={a} langue={langue} className="relative z-10" />
    </li>
  );
}

/** Liste de résultats de recherche ; utilisable côté serveur comme côté client. */
export function ResultatsTextes({ resultats, langue = "fr" }: { resultats: ResultatRecherche[]; langue?: "fr" | "en" }) {
  return (
    <ul className="space-y-2">
      {resultats.map((r) => (
        <LigneArticle
          key={`${r.code}-${r.index}`}
          article={{ code: r.code, index: r.index, numero: r.numero, titre: intitule(r.chemin), pays: r.pays, court: r.court }}
          extrait={r.extrait}
          langue={langue}
        />
      ))}
    </ul>
  );
}
