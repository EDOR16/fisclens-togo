import Link from "next/link";
import type { Route } from "next";
import { paysParCode } from "@/lib/pays/registre";
import { NOMS_ANGLAIS } from "@/lib/bibliotheque/noms-anglais";
import { CODES_ARTICLES } from "@/lib/bibliotheque/textes-articles";
import { inventaireDuPays, libelleFamille, matriceFamilles, parFamille, paysInventories, type ImpotDuCode, type Langue } from "@/lib/bibliotheque/inventaire-impots";
import { BASE_TEXTES } from "@/components/bibliotheque/resultats-textes";
import { DrapeauPays } from "@/components/ui/selecteur-pays";
import { TauxAbonnes } from "@/components/bibliotheque/taux-abonnes";
import { tauxDuPays } from "@/lib/bibliotheque/taux-impots";

const nomPays = (code: string, l: Langue) => (l === "en" ? (NOMS_ANGLAIS[code] ?? code) : (paysParCode(code)?.nom ?? code));
const BASE_PAYS = { fr: "/bibliotheque", en: "/library" } as const;
export const BASE_IMPOTS = { fr: "/bibliotheque/impots", en: "/library/taxes" } as const;

const T = {
  fr: {
    titrePays: (n: number) => `Tous les impôts, taxes et droits du code (${n})`,
    introPays:
      "Recensement fait d'après les intitulés du code lui-même : chaque ligne est un impôt, une taxe ou un droit que le code organise, avec les articles qui le régissent. Le classement par famille est automatique et sert à comparer les États.",
    articles: (n: number) => (n === 1 ? "1 article" : `${n} articles`),
    art: "art.",
    comparer: "Comparer les impôts de tous les États",
    titreTaux: (n: number, i: number) => `Taux et tarifs relevés dans les textes (${n} valeurs, ${i} impôts)`,
    introTaux:
      "Lus dans le code et dans les lois de finances qui l'ont modifié depuis, article par article. Chaque valeur indique son article et son texte ; elle reste « à valider » tant qu'un professionnel du pays ne l'a pas confirmée.",
    titre: "Quels impôts dans quel État",
    intro:
      "Pour chaque famille d'impôts, ce que prévoit le code des impôts de chaque État. Les libellés sont ceux des codes ; un tiret signifie que le code de cet État n'a pas d'intitulé de cette famille (l'impôt peut exister sous un autre nom ou dans un autre texte). Les taux ne figurent pas ici : ils sont dans les fiches pays et dans les articles.",
    famille: "Famille",
    absents: "États sans code recensé pour l'instant",
    sources: "Codes recensés",
    voirFiche: "Voir la fiche",
  },
  en: {
    titrePays: (n: number) => `All taxes and duties in the code (${n})`,
    introPays:
      "Listed from the headings of the code itself: each line is a tax or duty that the code sets up, with the articles that govern it. Titles are the official French ones. The grouping into families is automatic and serves to compare States.",
    articles: (n: number) => (n === 1 ? "1 article" : `${n} articles`),
    art: "art.",
    comparer: "Compare the taxes of every State",
    titreTaux: (n: number, i: number) => `Rates and tariffs read in the texts (${n} values, ${i} taxes)`,
    introTaux:
      "Read article by article in the code and in the finance acts that amended it since. Each value gives its article and text; it stays marked as not yet validated until a local professional confirms it. Values are quoted in French.",
    titre: "Which taxes in which State",
    intro:
      "For each family of taxes, what the tax code of each State provides. Titles are those of the codes, in French; a dash means that State's code has no heading in that family (the tax may exist under another name or in another text). Rates are not shown here: they are in the country sheets and in the articles.",
    famille: "Family",
    absents: "States whose code is not listed yet",
    sources: "Codes listed",
    voirFiche: "Country sheet",
  },
} as const;

function LienArticles({ impot, langue }: { impot: ImpotDuCode; langue: Langue }) {
  const t = T[langue];
  return (
    <span className="text-xs text-muted-foreground">
      {impot.plages.map((p, k) => (
        <span key={k}>
          {k > 0 && ", "}
          <a href={`${BASE_TEXTES[langue]}/${impot.code.id}/${p.premier}`} className="hover:underline">
            {t.art} {p.numeroPremier}
            {p.numeroDernier !== p.numeroPremier && ` → ${p.numeroDernier}`}
          </a>
        </span>
      ))}
      {" · "}
      {t.articles(impot.articles)}
    </span>
  );
}

/** Section de fiche pays : tous les impôts du code, par famille. */
export function InventaireImpotsPays({ pays, langue }: { pays: string; langue: Langue }) {
  const impots = inventaireDuPays(pays);
  if (impots.length === 0) return null;
  const t = T[langue];
  const plusieursCodes = new Set(impots.map((i) => i.code.id)).size > 1;
  const taux = tauxDuPays(pays);
  return (
    <section id="impots" className="space-y-3">
      <h2 className="text-xl font-semibold">{t.titrePays(impots.length)}</h2>
      <p className="max-w-3xl text-sm text-muted-foreground">{t.introPays}</p>
      <div className="grid gap-3 md:grid-cols-2">
        {parFamille(impots).map((g) => (
          <div key={g.famille} className="rounded-lg border p-3">
            <p className="mb-1 text-sm font-medium">{libelleFamille(g.famille, langue)}</p>
            <ul className="space-y-1 text-sm" lang="fr">
              {g.impots.map((i) => (
                <li key={`${i.code.id}-${i.libelle}`}>
                  {i.libelle}
                  {plusieursCodes && <span className="text-xs text-muted-foreground"> ({i.code.court})</span>}
                  <br />
                  <LienArticles impot={i} langue={langue} />
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      {taux.length > 0 && (
        <div className="space-y-2 pt-2">
          <h3 className="text-lg font-semibold">{t.titreTaux(taux.length, new Set(taux.map((x) => x.impot)).size)}</h3>
          <p className="max-w-3xl text-sm text-muted-foreground">{t.introTaux}</p>
          <TauxAbonnes code={pays} langue={langue} retour={`${BASE_PAYS[langue]}/${pays.toLowerCase()}`} />
        </div>
      )}
      <Link href={BASE_IMPOTS[langue] as Route} className="inline-block text-sm underline">
        {t.comparer}
      </Link>
    </section>
  );
}

/** Page : familles d'impôts × États. */
export function VueMatriceImpots({ langue }: { langue: Langue }) {
  const t = T[langue];
  const pays = paysInventories();
  const matrice = matriceFamilles().filter((l) => Object.values(l.parPays).some((x) => x.length > 0));
  const codesRecenses = new Set(CODES_ARTICLES.filter((c) => !c.douane && !c.unImpot).map((c) => c.pays));
  const absents = ["BJ", "BF", "CI", "GW", "ML", "NE", "SN", "TG", "CM", "CF", "CG", "GA", "GQ", "TD", "GN", "CD", "KM"].filter((p) => !codesRecenses.has(p));
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="text-3xl font-semibold">{t.titre}</h1>
        <p className="max-w-3xl text-sm text-muted-foreground">{t.intro}</p>
      </div>
      <div className="overflow-x-auto rounded-lg border">
        <table className="min-w-full text-sm">
          <thead className="bg-muted/50">
            <tr>
              <th className="sticky left-0 z-10 min-w-48 bg-muted p-2 text-left font-medium">{t.famille}</th>
              {pays.map((p) => (
                <th key={p} className="min-w-44 p-2 text-left font-medium">
                  <Link href={`${BASE_PAYS[langue]}/${p.toLowerCase()}` as Route} className="inline-flex items-center gap-1 hover:underline">
                    <DrapeauPays code={p} />
                    {nomPays(p, langue)}
                  </Link>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {matrice.map((l) => (
              <tr key={l.famille} className="border-t align-top">
                <th className="sticky left-0 z-10 bg-background p-2 text-left font-medium">{libelleFamille(l.famille, langue)}</th>
                {pays.map((p) => (
                  <td key={p} className="p-2" lang="fr">
                    {l.parPays[p].length === 0 ? (
                      <span className="text-muted-foreground">—</span>
                    ) : (
                      <ul className="space-y-1">
                        {l.parPays[p].map((i) => (
                          <li key={`${i.code.id}-${i.libelle}`}>
                            <a href={`${BASE_TEXTES[langue]}/${i.code.id}/${i.plages[0].premier}`} className="hover:underline">
                              {i.libelle}
                            </a>
                          </li>
                        ))}
                      </ul>
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="space-y-1 text-sm">
        <p className="font-medium">{t.sources}</p>
        <ul className="list-disc pl-5 text-muted-foreground">
          {CODES_ARTICLES.filter((c) => !c.douane && !c.unImpot).map((c) => (
            <li key={c.id}>
              {nomPays(c.pays, langue)} · <span lang="fr">{c.titre}</span>, {c.version}
            </li>
          ))}
        </ul>
        {absents.length > 0 && (
          <p className="pt-2 text-muted-foreground">
            {t.absents} : {absents.map((p) => nomPays(p, langue)).join(", ")}.
          </p>
        )}
      </div>
    </div>
  );
}
