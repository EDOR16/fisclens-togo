import Link from "next/link";
import type { Route } from "next";
import { notFound } from "next/navigation";
import { ExternalLink } from "lucide-react";
import { PAYS_OHADA, paysParCode } from "@/lib/pays/registre";
import { NOMS_ANGLAIS } from "@/lib/bibliotheque/noms-anglais";
import { CODES_ARTICLES, articleDuCode, articlesDuCode, codeArticles, rechercherArticles, sommaire } from "@/lib/bibliotheque/textes-articles";
import { BASE_TEXTES, ResultatsTextes } from "@/components/bibliotheque/resultats-textes";
import { RechercheTextesAbonnes } from "@/components/bibliotheque/recherche-textes-abonnes";
import { DrapeauPays } from "@/components/ui/selecteur-pays";

type Langue = "fr" | "en";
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
    tous: "Tous les codes",
    aucun: "Aucun article trouvé.",
    trouves: (n: number) => (n === 1 ? "1 article trouvé." : `${n.toLocaleString("fr-FR")} articles trouvés.`),
    disponibles: "Codes disponibles",
    articles: "articles",
    aVenir:
      "Codes des impôts pas encore repris : Côte d'Ivoire (le CGI 2026 n'est publié qu'en consultation en ligne, par l'éditeur indiqué par la DGI), Guinée-Bissau (impôts répartis en plusieurs codes, en portugais), Guinée équatoriale (texte officiel disponible seulement en image) et Comores (aucun code publié en ligne). Codes des douanes disponibles : Côte d'Ivoire, Mali, Guinée et RDC ; ceux de l'UEMOA et de la CEMAC n'ont été trouvés qu'en image.",
    officiel: "Document officiel",
    sommaire: "Sommaire",
    sansIntitule: "Dispositions",
    retourCodes: "← Tous les codes",
    precedent: "← Article précédent",
    suivant: "Article suivant →",
    avertissement: "Texte repris du document officiel, découpé automatiquement. Vérifiez-le dans le document officiel avant toute décision.",
    chercherDans: "Chercher dans ce code",
  },
  en: {
    titre: "Tax and customs codes, article by article",
    intro:
      "Read the official codes article by article and search for a word or an article number in one code or in all of them. Texts are in their official language (mostly French), taken from the official document cited; the split into articles is automatic: if in doubt, only the official document is authoritative.",
    chercher: "Search",
    placeholder: "French words (e.g. impôt minimum) or “article 229”",
    tous: "All codes",
    aucun: "No article found.",
    trouves: (n: number) => (n === 1 ? "1 matching article." : `${n.toLocaleString("en-GB")} matching articles.`),
    disponibles: "Available codes",
    articles: "articles",
    aVenir:
      "Tax codes not yet included: Côte d'Ivoire (the 2026 code is only published for online reading, by the publisher the tax administration points to), Guinea-Bissau (taxes spread over several codes, in Portuguese), Equatorial Guinea (official text only available as images) and the Comoros (no code published online). Customs codes available: Côte d'Ivoire, Mali, Guinea and DRC; those of WAEMU and CEMAC were only found as images.",
    officiel: "Official document",
    sommaire: "Contents",
    sansIntitule: "Provisions",
    retourCodes: "← All codes",
    precedent: "← Previous article",
    suivant: "Next article →",
    avertissement: "Text taken from the official document and split automatically. Check it against the official document before any decision.",
    chercherDans: "Search this code",
  },
};

function Recherche({ langue, q, code, codeFixe }: { langue: Langue; q: string; code: string; codeFixe?: boolean }) {
  const t = T[langue];
  return (
    <form method="get" action={BASE_TEXTES[langue]} className="flex max-w-3xl flex-wrap gap-2">
      <input name="q" defaultValue={q} placeholder={t.placeholder} className="min-w-[16rem] flex-1 rounded-md border bg-background px-3 py-2 text-sm" />
      {codeFixe ? (
        <input type="hidden" name="code" value={code} />
      ) : (
        <select name="code" defaultValue={code} className="rounded-md border bg-background px-2 py-2 text-sm">
          <option value="">{t.tous}</option>
          {CODES_ARTICLES.map((c) => (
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

async function Resultats({ langue, q, code }: { langue: Langue; q: string; code: string }) {
  if (!q) return null;
  const t = T[langue];
  const codes = code ? [code] : [];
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

export async function VueAccueilTextes({ langue, q, code }: { langue: Langue; q: string; code: string }) {
  const t = T[langue];
  const choisi = codeArticles(code) ? code : "";
  const nombres = await Promise.all(CODES_ARTICLES.map(async (c) => (await articlesDuCode(c.id)).length));
  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <h1 className="text-3xl font-semibold">{t.titre}</h1>
        <p className="max-w-3xl text-muted-foreground">{t.intro}</p>
      </div>
      <section className="space-y-3">
        <Recherche langue={langue} q={q} code={choisi} />
        <Resultats langue={langue} q={q} code={choisi} />
      </section>
      <section className="space-y-3">
        <h2 className="text-xl font-semibold">{t.disponibles}</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {CODES_ARTICLES.map((c, i) => (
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
        <p className="text-sm text-muted-foreground">{t.aVenir}</p>
      </section>
    </div>
  );
}

/** Sommaire d'un code, sans recherche : la page peut être construite à l'avance. */
export async function VueCode({ langue, id }: { langue: Langue; id: string }) {
  const c = codeArticles(id);
  if (!c) notFound();
  const t = T[langue];
  const groupes = await sommaire(id);
  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <Link href={BASE_TEXTES[langue] as Route} className="text-sm text-muted-foreground hover:underline">
          {t.retourCodes}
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
        <Recherche langue={langue} q="" code={id} codeFixe />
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
