import Link from "next/link";
import type { Route } from "next";
import { notFound } from "next/navigation";
import { ExternalLink } from "lucide-react";
import { PAYS_OHADA, paysParCode } from "@/lib/pays/registre";
import { NOMS_ANGLAIS } from "@/lib/bibliotheque/noms-anglais";
import { CODES_ARTICLES, articleDuCode, articlesDuCode, codeArticles, rechercherArticles, sommaire, type CodeArticles } from "@/lib/bibliotheque/textes-articles";
import { BASE_TEXTES, ResultatsTextes } from "@/components/bibliotheque/resultats-textes";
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
/** États de la CEMAC : un seul code des douanes pour les six. */
const CEMAC = ["CM", "CF", "CG", "GA", "GQ", "TD"];

const adresse = (langue: Langue, famille: Famille) => (famille === "impots" ? BASE_TEXTES[langue] : `${BASE_TEXTES[langue]}?famille=${famille}`) as Route;

const APERCU = 5;
const NOMS_PAYS: Record<string, string> = Object.fromEntries(PAYS_OHADA.map((p) => [p.code, p.nom]));
const nomPays = (code: string, l: Langue) => (l === "en" ? (NOMS_ANGLAIS[code] ?? code) : (paysParCode(code)?.nom ?? code));

const T = {
  fr: {
    titre: "Les codes des impôts et des douanes, article par article",
    intro:
      "Lisez les codes officiels article par article et cherchez un mot ou un numéro d'article dans un code ou dans tous à la fois. Le texte est repris du document officiel cité ; le découpage en articles est automatique : en cas de doute, seul le document officiel fait foi.",
    chercher: "Chercher",
    placeholder: "Mots (ex. : impôt minimum) ou « article 229 »",
    tous: { impots: "Tous les codes des impôts", douanes: "Tous les codes des douanes", annexes: "Toutes les annexes fiscales" },
    aucun: "Aucun article trouvé.",
    trouves: (n: number) => (n === 1 ? "1 article trouvé." : `${n.toLocaleString("fr-FR")} articles trouvés.`),
    impots: "Codes des impôts",
    douanes: "Codes des douanes",
    annexes: "Annexes fiscales",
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
        KM: "la version 2024 est sur un serveur de la douane dont le certificat de sécurité est invalide.",
        CEMAC: "code des douanes de la CEMAC révisé en 2019, à reprendre ; le code harmonisé CEEAC-CEMAC, prévu au 1er janvier 2026, n'a été trouvé qu'en vente chez un éditeur privé.",
      },
      annexes: {},
    } as Record<Famille, Record<string, string>>,
    note: {
      impots: "Guinée-Bissau : pas de code général unique, les impôts sont répartis en plusieurs lois en portugais.",
      douanes: "",
      annexes: "Bénin, Burkina Faso, Niger, Cameroun et Tchad : les changements des lois de finances 2026 sont déjà intégrés dans le code des impôts. Les annexes des autres États ne sont pas encore reprises. Une annexe modifie le code : elle ne le remplace pas.",
    } as Record<Famille, string>,
    officiel: "Document officiel",
    sommaire: "Sommaire",
    sansIntitule: "Dispositions",
    retourCodes: { impots: "← Tous les codes des impôts", douanes: "← Tous les codes des douanes", annexes: "← Toutes les annexes fiscales" },
    precedent: "← Article précédent",
    suivant: "Article suivant →",
    avertissement: "Texte repris du document officiel, découpé automatiquement. Vérifiez-le dans le document officiel avant toute décision.",
    chercherDans: "Chercher dans ce texte",
  },
  en: {
    titre: "Tax and customs codes, article by article",
    intro:
      "Read the official codes article by article and search for a word or an article number in one code or in all of them. Texts are in their official language (mostly French), taken from the official document cited; the split into articles is automatic: if in doubt, only the official document is authoritative.",
    chercher: "Search",
    placeholder: "French words (e.g. impôt minimum) or “article 229”",
    tous: { impots: "All tax codes", douanes: "All customs codes", annexes: "All fiscal annexes" },
    aucun: "No article found.",
    trouves: (n: number) => (n === 1 ? "1 matching article." : `${n.toLocaleString("en-GB")} matching articles.`),
    impots: "Tax codes",
    douanes: "Customs codes",
    annexes: "Fiscal annexes",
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
        KM: "the 2024 version is on a customs server whose security certificate is invalid.",
        CEMAC: "CEMAC customs code revised in 2019, still to be added; the harmonised ECCAS-CEMAC code, due on 1 January 2026, was only found on sale from a private publisher.",
      },
      annexes: {},
    } as Record<Famille, Record<string, string>>,
    note: {
      impots: "Guinea-Bissau: no single general code, taxes are spread over several laws in Portuguese.",
      douanes: "",
      annexes: "Benin, Burkina Faso, Niger, Cameroon and Chad: the changes made by the 2026 finance laws are already included in the tax code. The annexes of the other States are not included yet. An annex amends the code; it does not replace it.",
    } as Record<Famille, string>,
    officiel: "Official document",
    sommaire: "Contents",
    sansIntitule: "Provisions",
    retourCodes: { impots: "← All tax codes", douanes: "← All customs codes", annexes: "← All fiscal annexes" },
    precedent: "← Previous article",
    suivant: "Next article →",
    avertissement: "Text taken from the official document and split automatically. Check it against the official document before any decision.",
    chercherDans: "Search this text",
  },
};

function Recherche({ langue, famille, q, code, codeFixe }: { langue: Langue; famille: Famille; q: string; code: string; codeFixe?: boolean }) {
  const t = T[langue];
  return (
    <form method="get" action={BASE_TEXTES[langue]} className="flex max-w-3xl flex-wrap gap-2">
      {famille !== "impots" && <input type="hidden" name="famille" value={famille} />}
      <input name="q" defaultValue={q} placeholder={t.placeholder} className="min-w-[16rem] flex-1 rounded-md border bg-background px-3 py-2 text-sm" />
      {codeFixe ? (
        <input type="hidden" name="code" value={code} />
      ) : (
        <select name="code" defaultValue={code} className="rounded-md border bg-background px-2 py-2 text-sm">
          <option value="">{t.tous[famille]}</option>
          {CODES_PAR_FAMILLE[famille].map((c) => (
            <option key={c.id} value={c.id}>
              {nomPays(c.pays, langue)} · {c.court}
            </option>
          ))}
        </select>
      )}
      <button type="submit" className="rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground">
        {t.chercher}
      </button>
    </form>
  );
}

async function Resultats({ langue, famille, q, code }: { langue: Langue; famille: Famille; q: string; code: string }) {
  if (!q) return null;
  const t = T[langue];
  const codes = code ? [code] : CODES_PAR_FAMILLE[famille].map((c) => c.id);
  const r = await rechercherArticles(q, { codes, limite: APERCU });
  if (r.total === 0) return <p className="text-sm text-muted-foreground">{t.aucun}</p>;
  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">{t.trouves(r.total)}</p>
      {r.total <= APERCU ? (
        <ResultatsTextes resultats={r.resultats} langue={langue} nomsPays={NOMS_PAYS} />
      ) : (
        <RechercheTextesAbonnes q={q} codes={codes} total={r.total} apercu={r.resultats} nomsPays={NOMS_PAYS} langue={langue} />
      )}
    </div>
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
  const manquants = famille === "annexes" ? [] : PAYS_OHADA.filter((p) => !codes.some((c) => c.pays === p.code)).map((p) => p.code);
  const cemac = famille === "douanes" ? manquants.filter((p) => CEMAC.includes(p)) : [];
  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <h1 className="text-3xl font-semibold">{t.titre}</h1>
        <p className="max-w-3xl text-muted-foreground">{t.intro}</p>
      </div>
      <nav className="flex flex-wrap gap-2 border-b" aria-label={t.titre}>
        {FAMILLES.map((f) => (
          <Link
            key={f}
            href={adresse(langue, f)}
            aria-current={f === famille ? "page" : undefined}
            className={`-mb-px border-b-2 px-4 py-2 text-sm font-medium ${f === famille ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"}`}
          >
            {t[f]} ({CODES_PAR_FAMILLE[f].length})
          </Link>
        ))}
      </nav>
      <section className="space-y-3">
        <Recherche key={famille} langue={langue} famille={famille} q={q} code={choisi} />
        <Resultats langue={langue} famille={famille} q={q} code={choisi} />
      </section>
      <section className="space-y-3">
        <h2 className="text-xl font-semibold">{t[famille]}</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {codes.map((c, i) => (
            <Link key={c.id} href={`${BASE_TEXTES[langue]}/${c.id}` as Route} className="rounded-lg border p-4 transition hover:border-primary">
              <p className="flex items-center gap-2 font-semibold">
                <DrapeauPays code={c.pays} className="h-4 w-6 rounded-sm" /> {nomPays(c.pays, langue)}
              </p>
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
          {manquants
            .filter((p) => !cemac.includes(p))
            .map((p) => (
              <li key={p}>
                {nomPays(p, langue)}{langue === "fr" ? " : " : ": "}{t.raisons[famille][p]}
              </li>
            ))}
          {cemac.length > 0 && (
            <li>
              {cemac.map((p) => nomPays(p, langue)).join(", ")}{langue === "fr" ? " : " : ": "}{t.raisons.douanes.CEMAC}
            </li>
          )}
        </ul>
        {t.note[famille] && <p>{t.note[famille]}</p>}
      </section>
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
    <div className="space-y-8">
      <div className="space-y-2">
        <Link href={adresse(langue, famille)} className="text-sm text-muted-foreground hover:underline">
          {t.retourCodes[famille]}
        </Link>
        <h1 className="flex items-center gap-3 text-3xl font-semibold" lang={c.langue}>
          <DrapeauPays code={c.pays} className="h-6 w-9 rounded-sm" /> {c.titre}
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
      <section className="space-y-3">
        <h2 className="text-xl font-semibold">{t.chercherDans}</h2>
        <Recherche langue={langue} famille={famille} q="" code={id} codeFixe />
      </section>
      <section className="space-y-3">
        <h2 className="text-xl font-semibold">{t.sommaire}</h2>
        <div className="rounded-lg border p-3 text-sm" lang={c.langue}>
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
                    <a key={a.index} href={`${BASE_TEXTES[langue]}/${id}/${a.index}`} className="mr-3 inline-block text-primary hover:underline">
                      {a.numero.startsWith("Annexe") ? a.numero : `Art. ${a.numero}`}
                    </a>
                  ))}
                </p>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

export async function VueArticle({ langue, id, index }: { langue: Langue; id: string; index: string }) {
  const c = codeArticles(id);
  const n = Number(index);
  if (!c || !Number.isInteger(n) || n < 0) notFound();
  const r = await articleDuCode(id, n);
  if (!r) notFound();
  const t = T[langue];
  const { article, total } = r;
  const base = `${BASE_TEXTES[langue]}/${id}`;
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Link href={base as Route} className="text-sm text-muted-foreground hover:underline" lang={c.langue}>
          ← {c.titre}
        </Link>
        <h1 className="flex items-center gap-3 text-3xl font-semibold">
          <DrapeauPays code={c.pays} className="h-6 w-9 rounded-sm" /> {article.numero.startsWith("Annexe") ? article.numero : `Article ${article.numero}`}
        </h1>
        {article.chemin && (
          <p className="text-sm text-muted-foreground" lang={c.langue}>
            {article.chemin}
          </p>
        )}
      </div>
      <article className="max-w-3xl whitespace-pre-line rounded-lg border p-5 text-sm leading-relaxed" lang={c.langue}>
        {article.texte}
      </article>
      <p className="max-w-3xl text-xs text-muted-foreground">
        {t.avertissement}
        {c.url && (
          <>
            {" "}
            <a href={c.url} target="_blank" rel="noopener noreferrer" className="underline">
              {t.officiel}
            </a>
          </>
        )}
      </p>
      <div className="flex max-w-3xl justify-between text-sm">
        {n > 0 ? (
          <Link href={`${base}/${n - 1}` as Route} className="underline">
            {t.precedent}
          </Link>
        ) : (
          <span />
        )}
        {n + 1 < total && (
          <Link href={`${base}/${n + 1}` as Route} className="underline">
            {t.suivant}
          </Link>
        )}
      </div>
    </div>
  );
}
