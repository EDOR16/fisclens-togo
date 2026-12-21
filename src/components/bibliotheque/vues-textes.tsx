import Link from "next/link";
import type { Route } from "next";
import { notFound, redirect } from "next/navigation";
import { ChevronLeft, ChevronRight, ExternalLink, Heart, History } from "lucide-react";
import { PAYS_OHADA, paysParCode } from "@/lib/pays/registre";
import { NOMS_ANGLAIS } from "@/lib/bibliotheque/noms-anglais";
import { CODES_ARTICLES, articlesDuCode, codeArticles, rechercherArticles, sommaire, type CodeArticles } from "@/lib/bibliotheque/textes-articles";
import { ABONNEMENT_BIBLIOTHEQUE } from "@/lib/bibliotheque/acces";
import { BASE_TEXTES, ResultatsTextes, intitule, libelleArticle } from "@/components/bibliotheque/resultats-textes";
import { ONGLET, PAGE_AVEC_BARRE, PAGE_RUBRIQUE, RANGEE_ONGLETS, TITRE_PAGE } from "@/components/bibliotheque/elements";
import { RechercheTextes, type GroupeTextes } from "@/components/bibliotheque/recherche-textes";
import { BarreTextes } from "@/components/bibliotheque/barre-textes";
import { SignalerFaute } from "@/components/bibliotheque/signaler-faute";
import { LectureArticle } from "@/components/bibliotheque/lecture-article";
import { RechercheTextesAbonnes } from "@/components/bibliotheque/recherche-textes-abonnes";
import { DrapeauPays } from "@/components/ui/selecteur-pays";

type Langue = "fr" | "en";

/** Codes des impôts, codes des douanes et annexes fiscales ont chacun leur liste, jamais mélangées. */
const CODES_PAR_FAMILLE = {
  impots: CODES_ARTICLES.filter((c) => !c.douane && !c.annexe),
  douanes: CODES_ARTICLES.filter((c) => c.douane),
  annexes: CODES_ARTICLES.filter((c) => c.annexe),
};
type Famille = keyof typeof CODES_PAR_FAMILLE;
const FAMILLES: Famille[] = ["impots", "douanes", "annexes"];
const familleDe = (c: CodeArticles): Famille => (c.annexe ? "annexes" : c.douane ? "douanes" : "impots");
const adresse = (langue: Langue, famille: Famille) => (famille === "impots" ? BASE_TEXTES[langue] : `${BASE_TEXTES[langue]}?famille=${famille}`) as Route;

const APERCU = 5;
/** Résultats affichés d'un coup quand la bibliothèque est ouverte à tous. */
const MAX_RESULTATS = 100;
const nomPays = (code: string, l: Langue) => (l === "en" ? (NOMS_ANGLAIS[code] ?? code) : (paysParCode(code)?.nom ?? code));
const nomsEtats = (c: CodeArticles, l: Langue) => (c.etats ?? []).map((p) => nomPays(p, l)).sort((a, b) => a.localeCompare(b, l)).join(", ");

/** Drapeau de l'État ; pour un texte commun, ceux de tous ses États. */
function Drapeaux({ code, className }: { code: CodeArticles; className: string }) {
  if (!code.etats) return <DrapeauPays code={code.pays} className={className} />;
  return (
    <span className="flex shrink-0 flex-wrap gap-1" aria-hidden="true">
      {code.etats.map((p) => (
        <DrapeauPays key={p} code={p} className="h-4 w-6 rounded-sm" />
      ))}
    </span>
  );
}

const T = {
  fr: {
    titre: "Textes article par article",
    intro:
      "Le texte est repris du document officiel cité ; le découpage en articles est automatique. En cas de doute, seul le document officiel fait foi.",
    tous: { impots: "Tous les codes des impôts", douanes: "Tous les codes des douanes", annexes: "Toutes les annexes fiscales" },
    aucun: "Aucun article trouvé. Essayez un seul mot, ou cherchez dans tous les textes avec « Changer ».",
    limite: (n: number) => `Les ${n} premiers sont affichés : ajoutez un mot pour préciser.`,
    favoris: "Favoris",
    historique: "Historique",
    trouves: (n: number) => (n === 1 ? "1 article trouvé." : `${n.toLocaleString("fr-FR")} articles trouvés.`),
    impots: "Codes des impôts",
    douanes: "Codes des douanes",
    annexes: "Annexes fiscales",
    onglets: { impots: "Impôts", douanes: "Douanes", annexes: "Annexes" },
    articles: "articles",
    manquants: "Codes pas encore repris",
    autresEtats: "Autres États",
    raisons: {
      impots: {
        CI: "le CGI 2026 n'est publié qu'en consultation en ligne, par l'éditeur indiqué par la DGI.",
        GQ: "texte officiel disponible seulement en image.",
        KM: "l'édition 2023 est publiée par le ministère de la Justice, à reprendre.",
      },
      douanes: {
        TG: "code national de 2018 (loi n° 2018-007), disponible seulement en image.",
        KM: "la version 2024 est publiée par le ministère de la Justice, à reprendre.",
      },
      annexes: {},
    } as Record<Famille, Record<string, string>>,
    note: {
      impots: "Guinée-Bissau : pas de code général unique, les impôts sont répartis en plusieurs lois en portugais.",
      douanes: "CEMAC : le code harmonisé CEEAC-CEMAC, adopté le 18 octobre 2024, n'a été trouvé qu'en vente chez un éditeur privé. Demandez à la douane s'il remplace déjà le code de 2019 dans votre pays.",
      annexes: "Bénin, Burkina Faso, Niger, Cameroun et Tchad : les changements des lois de finances 2026 sont déjà intégrés dans le code des impôts. Les annexes des autres États ne sont pas encore reprises. Une annexe modifie le code : elle ne le remplace pas.",
    } as Record<Famille, string>,
    officiel: "Document officiel",
    sommaire: "Sommaire",
    sansIntitule: "Dispositions",
    retourCodes: { impots: "← Tous les codes des impôts", douanes: "← Tous les codes des douanes", annexes: "← Toutes les annexes fiscales" },
    precedent: "Article précédent",
    suivant: "Article suivant",
    avertissement: "Texte repris du document officiel, découpé automatiquement. Vérifiez-le dans le document officiel avant toute décision.",
  },
  en: {
    titre: "Texts, article by article",
    intro:
      "Texts are in their official language (mostly French), taken from the official document cited; the split into articles is automatic. If in doubt, only the official document is authoritative.",
    tous: { impots: "All tax codes", douanes: "All customs codes", annexes: "All fiscal annexes" },
    aucun: "No article found. Try a single French word, or search all texts with “Change”.",
    limite: (n: number) => `The first ${n} are shown: add a word to narrow the search.`,
    favoris: "Favourites",
    historique: "History",
    trouves: (n: number) => (n === 1 ? "1 matching article." : `${n.toLocaleString("en-GB")} matching articles.`),
    impots: "Tax codes",
    douanes: "Customs codes",
    annexes: "Fiscal annexes",
    onglets: { impots: "Taxes", douanes: "Customs", annexes: "Annexes" },
    articles: "articles",
    manquants: "Codes not yet included",
    autresEtats: "Other States",
    raisons: {
      impots: {
        CI: "the 2026 code is only published for online reading, by the publisher the tax administration points to.",
        GQ: "official text only available as images.",
        KM: "the 2023 edition is published by the Ministry of Justice and still to be added.",
      },
      douanes: {
        TG: "2018 national code (law no. 2018-007), only available as images.",
        KM: "the 2024 version is published by the Ministry of Justice and still to be added.",
      },
      annexes: {},
    } as Record<Famille, Record<string, string>>,
    note: {
      impots: "Guinea-Bissau: no single general code, taxes are spread over several laws in Portuguese.",
      douanes: "CEMAC: the harmonised ECCAS-CEMAC code, adopted on 18 October 2024, was only found on sale from a private publisher. Ask customs whether it already replaces the 2019 code in your country.",
      annexes: "Benin, Burkina Faso, Niger, Cameroon and Chad: the changes made by the 2026 finance laws are already included in the tax code. The annexes of the other States are not included yet. An annex amends the code; it does not replace it.",
    } as Record<Famille, string>,
    officiel: "Official document",
    sommaire: "Contents",
    sansIntitule: "Provisions",
    retourCodes: { impots: "← All tax codes", douanes: "← All customs codes", annexes: "← All fiscal annexes" },
    precedent: "Previous article",
    suivant: "Next article",
    avertissement: "Text taken from the official document and split automatically. Check it against the official document before any decision.",
  },
};

function Recherche({ langue, famille, q, code, articles }: { langue: Langue; famille: Famille; q: string; code: string; articles: number }) {
  const t = T[langue];
  const groupes: GroupeTextes[] = FAMILLES.map((f) => ({
    famille: f,
    titre: t[f],
    tous: t.tous[f],
    textes: CODES_PAR_FAMILLE[f]
      .map((c) => ({ id: c.id, pays: c.etats ? "" : c.pays, nomPays: nomPays(c.pays, langue), court: c.etats ? `${c.court} (${nomsEtats(c, langue)})` : c.court }))
      .sort((a, b) => a.nomPays.localeCompare(b.nomPays, langue)),
  }));
  return (
    <RechercheTextes
      langue={langue}
      base={BASE_TEXTES[langue]}
      famille={famille}
      code={code}
      q={q}
      groupes={groupes}
      detail={`${articles.toLocaleString(langue === "fr" ? "fr-FR" : "en-GB")} ${t.articles}`}
    />
  );
}

async function Resultats({ langue, famille, q, code }: { langue: Langue; famille: Famille; q: string; code: string }) {
  const t = T[langue];
  const codes = code ? [code] : CODES_PAR_FAMILLE[famille].map((c) => c.id);
  const limite = ABONNEMENT_BIBLIOTHEQUE ? APERCU : MAX_RESULTATS;
  const r = await rechercherArticles(q, { codes, limite });
  // Un numéro qui n'existe qu'une fois dans le texte choisi : l'article s'ouvre tout de suite.
  if (code && r.parNumero && r.total === 1) redirect(`${BASE_TEXTES[langue]}/${code}/${r.resultats[0].index}`);
  if (r.total === 0) return <p className="text-sm text-muted-foreground">{t.aucun}</p>;
  return (
    <div className="max-w-3xl space-y-3">
      <p className="text-sm text-muted-foreground">
        {t.trouves(r.total)} {!ABONNEMENT_BIBLIOTHEQUE && r.total > limite && t.limite(limite)}
      </p>
      {ABONNEMENT_BIBLIOTHEQUE && r.total > limite ? (
        <RechercheTextesAbonnes q={q} codes={codes} total={r.total} apercu={r.resultats} langue={langue} />
      ) : (
        <ResultatsTextes resultats={r.resultats} langue={langue} />
      )}
    </div>
  );
}

/** Paragraphes d'un article ; les lignes « a | b | c » qui se suivent forment un tableau. */
function CorpsArticle({ texte }: { texte: string }) {
  const blocs: Array<string | string[][]> = [];
  for (const l of texte.split("\n")) {
    if (!l.trim()) continue;
    if (!l.includes(" | ")) blocs.push(l);
    else {
      const dernier = blocs.at(-1);
      const cellules = l.split(" | ");
      if (Array.isArray(dernier)) dernier.push(cellules);
      else blocs.push([cellules]);
    }
  }
  return (
    <>
      {blocs.map((b, i) =>
        typeof b === "string" ? (
          <p key={i} className={/^[AB]\s?[-–]\s?(EXPOSE DES MOTIFS|TEXTE)$/.test(b.trim()) ? "!mt-6 font-semibold first:!mt-0" : undefined}>
            {b}
          </p>
        ) : (
          <div key={i} className="overflow-x-auto">
            <table className="w-full text-[0.9em]">
              <tbody>
                {b.map((ligne, j) => (
                  <tr key={j} className="border-t align-top first:border-t-0">
                    {ligne.map((c, k) => (
                      <td key={k} className="py-1.5 pr-4">
                        {c}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      )}
    </>
  );
}

export async function VueAccueilTextes({ langue, q, code, famille: demandee }: { langue: Langue; q: string; code: string; famille?: string }) {
  const t = T[langue];
  const meta = codeArticles(code);
  const choisi = meta ? code : "";
  const famille: Famille = meta ? familleDe(meta) : (FAMILLES.find((f) => f === demandee) ?? "impots");
  const codes = CODES_PAR_FAMILLE[famille];
  const nombres = await Promise.all(codes.map(async (c) => (await articlesDuCode(c.id)).length));
  // Pour les annexes, la note dit où en est chaque État : pas de liste pays par pays.
  const manquants = famille === "annexes" ? [] : PAYS_OHADA.filter((p) => !codes.some((c) => c.pays === p.code || c.etats?.includes(p.code))).map((p) => p.code);
  const total = meta ? (await articlesDuCode(code)).length : nombres.reduce((a, b) => a + b, 0);
  return (
    <div className={PAGE_RUBRIQUE}>
      <h1 className={TITRE_PAGE}>{t.titre}</h1>
      <nav className={RANGEE_ONGLETS} aria-label={t.titre}>
        {FAMILLES.map((f) => (
          <Link
            key={f}
            href={adresse(langue, f)}
            aria-current={f === famille ? "page" : undefined}
            className={ONGLET(f === famille)}
          >
            <span className="sm:hidden">{t.onglets[f]}</span>
            <span className="hidden sm:inline">{t[f]}</span> ({CODES_PAR_FAMILLE[f].length})
          </Link>
        ))}
        <span className="ml-auto hidden items-center gap-4 text-sm md:flex">
          <Link href={`${BASE_TEXTES[langue]}/favoris` as Route} className="flex items-center gap-1.5 text-muted-foreground hover:text-primary">
            <Heart className="h-4 w-4" /> {t.favoris}
          </Link>
          <Link href={`${BASE_TEXTES[langue]}/historique` as Route} className="flex items-center gap-1.5 text-muted-foreground hover:text-primary">
            <History className="h-4 w-4" /> {t.historique}
          </Link>
        </span>
      </nav>
      <section className="space-y-3">
        <Recherche langue={langue} famille={famille} q={q} code={choisi} articles={total} />
        {q && <Resultats langue={langue} famille={famille} q={q} code={choisi} />}
      </section>
      {!q && (
      <>
      <section className="space-y-3">
        <h2 className="text-xl font-semibold">{t[famille]}</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {codes.map((c, i) => (
            <Link key={c.id} href={`${BASE_TEXTES[langue]}/${c.id}` as Route} className="rounded-xl border bg-card p-4 transition-colors hover:border-primary">
              <p className="flex items-center gap-2 font-semibold">
                <Drapeaux code={c} className="h-4 w-6 rounded-sm" /> {nomPays(c.pays, langue)}
              </p>
              {c.etats && <p className="mt-1 text-sm text-muted-foreground">{nomsEtats(c, langue)}</p>}
              <p className="mt-1 text-sm" lang={c.langue}>
                {c.titre}
              </p>
              <p className="text-xs text-muted-foreground">
                <span lang={c.langue}>{c.version}</span> · {nombres[i].toLocaleString(langue === "fr" ? "fr-FR" : "en-GB")} {t.articles}
              </p>
            </Link>
          ))}
        </div>
      </section>
      <section className="space-y-2 text-sm text-muted-foreground">
        <h2 className="text-base font-semibold text-foreground">{famille === "annexes" ? t.autresEtats : t.manquants}</h2>
        <ul className="list-disc space-y-1 pl-5">
          {manquants.map((p) => (
            <li key={p}>
              {nomPays(p, langue)}{langue === "fr" ? " : " : ": "}{t.raisons[famille][p]}
            </li>
          ))}
        </ul>
        {t.note[famille] && <p>{t.note[famille]}</p>}
      </section>
      </>
      )}
      <p className="max-w-3xl text-sm text-muted-foreground">{t.intro}</p>
      <BarreTextes langue={langue} />
    </div>
  );
}

/** Sommaire d'un code, sans recherche : la page peut être construite à l'avance. */
export async function VueCode({ langue, id }: { langue: Langue; id: string }) {
  const c = codeArticles(id);
  if (!c) notFound();
  const t = T[langue];
  const famille = familleDe(c);
  const groupes = await sommaire(id);
  return (
    <div className={`${PAGE_AVEC_BARRE} space-y-8`}>
      <div className="space-y-2">
        <Link href={adresse(langue, famille)} className="text-sm text-muted-foreground hover:underline">
          {t.retourCodes[famille]}
        </Link>
        <h1 className={c.etats ? "flex flex-col items-start gap-3 text-3xl font-semibold" : "flex items-center gap-3 text-3xl font-semibold"} lang={c.langue}>
          <Drapeaux code={c} className="h-6 w-9 rounded-sm" /> {c.titre}
        </h1>
        <p className="text-muted-foreground">
          <span lang={c.langue}>{c.version}</span>
          {c.url && (
            <>
              {" · "}
              <a href={c.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 underline">
                {t.officiel} <ExternalLink className="h-3 w-3" />
              </a>
            </>
          )}
        </p>
      </div>
      <Recherche langue={langue} famille={famille} q="" code={id} articles={groupes.reduce((n, g) => n + g.articles.length, 0)} />
      <section className="space-y-3">
        <h2 className="text-xl font-semibold">{t.sommaire}</h2>
        <div className="rounded-xl border bg-card p-4 text-sm [&_a:hover]:border-primary [&_a]:mb-1.5 [&_a]:mr-1.5 [&_a]:inline-block [&_a]:min-w-10 [&_a]:rounded-lg [&_a]:border [&_a]:px-2.5 [&_a]:py-2 [&_a]:text-center [&_a]:tabular-nums" lang={c.langue}>
          {groupes.map((g, gi) => {
            // N'affiche que les niveaux d'intitulé qui changent par rapport au groupe précédent.
            const niveaux = g.chemin ? g.chemin.split(" › ") : [t.sansIntitule];
            const avant = gi > 0 && groupes[gi - 1].chemin ? groupes[gi - 1].chemin.split(" › ") : [];
            let k = 0;
            while (k < niveaux.length && niveaux[k] === avant[k]) k++;
            return (
              <div key={g.articles[0].index} className="py-1">
                {niveaux.slice(k).map((n, j) => (
                  <p key={j} className={k + j === 0 ? "mt-3 font-semibold" : "mt-1 font-medium"} style={{ paddingLeft: `${(k + j) * 0.75}rem` }}>
                    {n}
                  </p>
                ))}
                <p style={{ paddingLeft: `${niveaux.length * 0.75}rem` }}>
                  {g.articles.map((a) => (
                    <a key={a.index} href={`${BASE_TEXTES[langue]}/${id}/${a.index}`} aria-label={libelleArticle(a.numero)}>
                      {a.numero}
                    </a>
                  ))}
                </p>
              </div>
            );
          })}
        </div>
      </section>
      <BarreTextes langue={langue} />
    </div>
  );
}

export async function VueArticle({ langue, id, index }: { langue: Langue; id: string; index: string }) {
  const c = codeArticles(id);
  const n = Number(index);
  if (!c || !Number.isInteger(n) || n < 0) notFound();
  const articles = await articlesDuCode(id);
  const article = articles[n];
  if (!article) notFound();
  const t = T[langue];
  const base = `${BASE_TEXTES[langue]}/${id}`;
  const sujet = intitule(article.chemin);
  const parents = article.chemin.split(" › ").slice(0, -1);
  const voisins = [
    { a: articles[n - 1], libelle: t.precedent, avant: true },
    { a: articles[n + 1], libelle: t.suivant, avant: false },
  ];
  return (
    <div className="mx-auto -mt-8 max-w-3xl">
      <LectureArticle
        article={{ code: id, index: n, numero: article.numero, titre: sujet, pays: c.pays, court: c.court }}
        titre={`${libelleArticle(article.numero)}, ${c.titre}`}
        texte={article.texte}
        retour={base}
        libelleRetour={`${nomPays(c.pays, langue)}, ${c.court}`}
        langue={langue}
      >
        <header className="space-y-2">
          <h1 className="flex items-center gap-3 text-3xl font-semibold">
            {!c.etats && <DrapeauPays code={c.pays} className="h-6 w-9 shrink-0 rounded-sm" />} {libelleArticle(article.numero)}
          </h1>
          {sujet && (
            <p className="text-lg leading-snug" lang={c.langue}>
              {sujet}
            </p>
          )}
          {parents.length > 0 && (
            <p className="text-sm text-muted-foreground" lang={c.langue}>
              {parents.join(" › ")}
            </p>
          )}
        </header>
        <article id="texte-article" className="space-y-[0.7em] break-words rounded-xl border bg-card p-4 leading-relaxed sm:p-7" style={{ fontSize: "var(--lecture)" }} lang={c.langue}>
          <CorpsArticle texte={article.texte} />
        </article>
        <div className="space-y-3 pb-6 text-sm text-muted-foreground">
          <p>{t.avertissement}</p>
          <div className="flex flex-wrap gap-2">
            <SignalerFaute key={`${id}-${n}`} langue={langue} code={id} index={n} cible="texte-article" />
            {c.url && (
              <a href={c.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-10 items-center gap-2 rounded-lg border bg-card px-3 font-medium text-foreground hover:border-primary">
                {t.officiel} <ExternalLink className="h-4 w-4" />
              </a>
            )}
          </div>
        </div>
        <nav aria-label={`${t.precedent}, ${t.suivant}`} className="sticky bottom-0 z-20 -mx-4 !mb-[-2rem] !mt-auto grid grid-cols-2 gap-2 border-t bg-background px-4 pb-[calc(0.5rem+env(safe-area-inset-bottom))] pt-2">
          {voisins.map(({ a, libelle, avant }) =>
            a ? (
              <Link
                key={libelle}
                href={`${base}/${a.index}` as Route}
                aria-label={`${libelle} : ${a.numero}`}
                className={`flex min-h-12 min-w-0 items-center gap-2 rounded-lg bg-secondary px-3 py-1.5 text-sm hover:bg-accent ${avant ? "" : "col-start-2 flex-row-reverse text-right"}`}
              >
                {avant ? <ChevronLeft className="h-4 w-4 shrink-0" /> : <ChevronRight className="h-4 w-4 shrink-0" />}
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold tabular-nums">{a.numero}</span>
                  <span className="block truncate text-xs text-muted-foreground" lang={c.langue}>
                    {intitule(a.chemin)}
                  </span>
                </span>
              </Link>
            ) : null
          )}
        </nav>
      </LectureArticle>
    </div>
  );
}
