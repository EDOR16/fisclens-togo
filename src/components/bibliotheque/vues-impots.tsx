import Link from "next/link";
import type { Route } from "next";
import { PAYS_OHADA, paysParCode } from "@/lib/pays/registre";
import { NOMS_ANGLAIS } from "@/lib/bibliotheque/noms-anglais";
import { CODES_ARTICLES } from "@/lib/bibliotheque/textes-articles";
import { FAMILLES, inventaireDuPays, libelleFamille, matriceFamilles, parFamille, paysInventories, type ImpotDuCode, type Langue } from "@/lib/bibliotheque/inventaire-impots";
import { BASE_TEXTES } from "@/components/bibliotheque/resultats-textes";
import { BarreRubriques } from "@/components/bibliotheque/barre-textes";
import { BarreRecherche, ChoixFiche } from "@/components/bibliotheque/choix";
import { BOUTON_SECONDAIRE, LigneFiche, Onglets, PAGE_RUBRIQUE, REPLI, TITRE_PAGE, TITRE_REPLI } from "@/components/bibliotheque/elements";
import { DrapeauPays } from "@/components/ui/selecteur-pays";
import { Landmark } from "lucide-react";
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
    titre: "Impôts par État",
    parImpot: ["Par impôt"],
    parEtat: ["Par État"],
    tableau: ["Tableau complet", "Tableau"],
    choisirFamille: "Choisir une famille d'impôts",
    filtrerFamille: "TVA, patente, salaires…",
    choisirEtat: "Choisir un État",
    filtrerEtat: "Nom de l'État",
    chercher: "Nom d'un impôt",
    nombre: (n: number, e: number) => `${n === 1 ? "1 impôt" : `${n} impôts`} dans ${e === 1 ? "1 État" : `${e} États`}`,
    nombreEtat: (n: number) => (n === 1 ? "1 impôt recensé" : `${n} impôts recensés`),
    aucun: "Aucun impôt ne porte ce nom. Essayez un seul mot, par exemple « véhicules ».",
    sansFamille: "Pas d'intitulé de cette famille",
    fiche: (p: string) => `Taux et fiche : ${p}`,
    versSources: "Codes recensés",
    intro:
      "Pour chaque famille d'impôts, ce que prévoit le code des impôts de chaque État. Les libellés sont ceux des codes ; un tiret signifie que le code de cet État n'a pas d'intitulé de cette famille (l'impôt peut exister sous un autre nom ou dans un autre texte). Les taux ne figurent pas ici : ils sont dans les fiches pays et dans les articles.",
    famille: "Famille",
    absents: "États sans code recensé pour l'instant",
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
    titre: "Taxes by State",
    parImpot: ["By tax"],
    parEtat: ["By State"],
    tableau: ["Full table", "Table"],
    choisirFamille: "Choose a family of taxes",
    filtrerFamille: "VAT, licence, wages…",
    choisirEtat: "Choose a State",
    filtrerEtat: "Name of the State",
    chercher: "Name of a tax (French word)",
    nombre: (n: number, e: number) => `${n === 1 ? "1 tax" : `${n} taxes`} in ${e === 1 ? "1 State" : `${e} States`}`,
    nombreEtat: (n: number) => (n === 1 ? "1 tax listed" : `${n} taxes listed`),
    aucun: "No tax has this name. Try a single French word, such as “véhicules”.",
    sansFamille: "No heading in this family",
    fiche: (p: string) => `Rates and country sheet: ${p}`,
    versSources: "Codes listed",
    intro:
      "For each family of taxes, what the tax code of each State provides. Titles are those of the codes, in French; a dash means that State's code has no heading in that family (the tax may exist under another name or in another text). Rates are not shown here: they are in the country sheets and in the articles.",
    famille: "Family",
    absents: "States whose code is not listed yet",
  },
} as const;

/** Une ligne par impôt : son premier article, son intitulé, l'État ou le code d'où il vient. */
function LigneImpot({ impot: i, langue, avecEtat = false }: { impot: ImpotDuCode; langue: Langue; avecEtat?: boolean }) {
  const t = T[langue];
  const plages = i.plages.map((p) => (p.numeroDernier === p.numeroPremier ? p.numeroPremier : `${p.numeroPremier} → ${p.numeroDernier}`)).join(", ");
  return (
    <LigneFiche
      href={`${BASE_TEXTES[langue]}/${i.code.id}/${i.plages[0].premier}`}
      pastille={i.plages[0].numeroPremier}
      titre={i.libelle}
      pays={avecEtat ? i.code.pays : undefined}
      detail={`${avecEtat ? `${nomPays(i.code.pays, langue)}, ` : ""}${i.code.court}, ${t.art} ${plages} (${t.articles(i.articles)})`}
    />
  );
}

/** Tous les impôts d'un État, famille par famille. */
function ImpotsParFamille({ impots, langue }: { impots: ImpotDuCode[]; langue: Langue }) {
  return (
    <div className="space-y-2">
      {parFamille(impots).map((g) => (
        <details key={g.famille} className={REPLI}>
          <summary className={TITRE_REPLI}>
            <span className="min-w-0 flex-1">{libelleFamille(g.famille, langue)}</span>
            <span className="text-sm font-normal tabular-nums text-muted-foreground">{g.impots.length}</span>
          </summary>
          <ul className="space-y-2 border-t p-2">
            {g.impots.map((i) => (
              <LigneImpot key={`${i.code.id}-${i.libelle}`} impot={i} langue={langue} />
            ))}
          </ul>
        </details>
      ))}
    </div>
  );
}

/** Section de fiche pays : tous les impôts du code, par famille. */
export function InventaireImpotsPays({ pays, langue }: { pays: string; langue: Langue }) {
  const impots = inventaireDuPays(pays);
  if (impots.length === 0) return null;
  const t = T[langue];
  const taux = tauxDuPays(pays);
  return (
    <section id="impots" className="space-y-3">
      <h2 className="text-xl font-semibold">{t.titrePays(impots.length)}</h2>
      <p className="max-w-3xl text-sm text-muted-foreground">{t.introPays}</p>
      <ImpotsParFamille impots={impots} langue={langue} />
      {taux.length > 0 && (
        <div className="space-y-3 pt-4">
          <h3 className="text-lg font-semibold">{t.titreTaux(taux.length, new Set(taux.map((x) => x.impot)).size)}</h3>
          <p className="max-w-3xl text-sm text-muted-foreground">{t.introTaux}</p>
          <TauxAbonnes code={pays} langue={langue} retour={`${BASE_PAYS[langue]}/${pays.toLowerCase()}`} />
        </div>
      )}
      <Link href={BASE_IMPOTS[langue] as Route} className={BOUTON_SECONDAIRE}>
        {t.comparer}
      </Link>
    </section>
  );
}

function TableauComplet({ langue }: { langue: Langue }) {
  const t = T[langue];
  const pays = paysInventories();
  const matrice = matriceFamilles().filter((l) => Object.values(l.parPays).some((x) => x.length > 0));
  return (
    <div className="overflow-x-auto rounded-xl border bg-card">
      <table className="min-w-full text-sm">
        <thead className="bg-secondary">
          <tr>
            <th className="sticky left-0 z-10 min-w-32 bg-secondary p-3 text-left font-medium sm:min-w-48">{t.famille}</th>
            {pays.map((p) => (
              <th key={p} className="min-w-44 p-3 text-left font-medium">
                <Link href={`${BASE_IMPOTS[langue]}?vue=etat&pays=${p}` as Route} className="inline-flex items-center gap-1.5 hover:underline">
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
              <th className="sticky left-0 z-10 bg-card p-3 text-left font-medium">{libelleFamille(l.famille, langue)}</th>
              {pays.map((p) => (
                <td key={p} className="p-3" lang="fr">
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
  );
}

const sansAccents = (x: string) => x.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const VUES = ["impot", "etat", "tableau"] as const;

/** Page des impôts : par famille d'impôts, par État, ou le tableau entier ; recherche par nom. */
export function VueImpots({ langue, params }: { langue: Langue; params: { vue?: string; famille?: string; pays?: string; q?: string } }) {
  const t = T[langue];
  const base = BASE_IMPOTS[langue];
  const q = (params.q ?? "").trim().slice(0, 120);
  const vue = q ? "impot" : (VUES.find((v) => v === params.vue) ?? "impot");
  const parNom = (a: string, b: string) => nomPays(a, langue).localeCompare(nomPays(b, langue), langue);
  const etats = [...paysInventories()].sort(parNom);
  const tous = etats.flatMap((p) => inventaireDuPays(p));
  const familles = FAMILLES.filter((f) => tous.some((i) => i.famille === f.code));
  const famille = familles.find((f) => f.code === params.famille) ?? familles.find((f) => f.code === "tva") ?? familles[0];
  const pays = etats.find((p) => p === params.pays?.toUpperCase()) ?? etats[0];
  const decompte = (l: ImpotDuCode[]) => t.nombre(l.length, new Set(l.map((i) => i.code.pays)).size);
  const mots = sansAccents(q).split(/\s+/).filter(Boolean);
  const liste = q ? tous.filter((i) => mots.every((m) => sansAccents(i.libelle).includes(m))) : tous.filter((i) => i.famille === famille.code);
  const sans = q ? [] : etats.filter((p) => !liste.some((i) => i.code.pays === p));
  const recenses = CODES_ARTICLES.filter((c) => !c.douane && !c.unImpot && !c.annexe);
  const absents = PAYS_OHADA.map((p) => p.code).filter((p) => !recenses.some((c) => c.pays === p));

  return (
    <div className={PAGE_RUBRIQUE}>
      <h1 className={TITRE_PAGE}>{t.titre}</h1>
      <Onglets
        label={t.titre}
        onglets={[
          { href: base, label: t.parImpot[0], actif: vue === "impot" },
          { href: `${base}?vue=etat`, label: t.parEtat[0], actif: vue === "etat" },
          { href: `${base}?vue=tableau`, label: t.tableau[0], court: t.tableau[1], actif: vue === "tableau" },
        ]}
      />
      {vue === "impot" && (
        <section className="max-w-3xl space-y-3">
          <div className="space-y-2">
            <ChoixFiche
              langue={langue}
              titre={t.choisirFamille}
              filtrer={t.filtrerFamille}
              icone={<Landmark />}
              choisi={q ? "" : famille.code}
              nom={q ? t.choisirFamille : famille[langue]}
              detail={q ? undefined : decompte(liste)}
              groupes={[{ options: familles.map((f) => ({ id: f.code, href: `${base}?famille=${f.code}`, label: f[langue] })) }]}
            />
            <BarreRecherche langue={langue} action={base} q={q} mots={t.chercher} />
          </div>
          {q && <p className="text-sm text-muted-foreground">{liste.length ? `${decompte(liste)}.` : t.aucun}</p>}
          <ul className="space-y-2">
            {liste.map((i) => (
              <LigneImpot key={`${i.code.id}-${i.libelle}`} impot={i} langue={langue} avecEtat />
            ))}
          </ul>
          {sans.length > 0 && (
            <p className="text-sm text-muted-foreground">
              {t.sansFamille}
              {langue === "fr" ? " : " : ": "}
              {sans.map((p) => nomPays(p, langue)).join(", ")}.
            </p>
          )}
        </section>
      )}
      {vue === "etat" && (
        <section className="max-w-3xl space-y-3">
          <ChoixFiche
            langue={langue}
            titre={t.choisirEtat}
            filtrer={t.filtrerEtat}
            pays={pays}
            choisi={pays}
            nom={nomPays(pays, langue)}
            detail={t.nombreEtat(inventaireDuPays(pays).length)}
            groupes={[{ options: etats.map((p) => ({ id: p, href: `${base}?vue=etat&pays=${p}`, label: nomPays(p, langue), pays: p })) }]}
          />
          <ImpotsParFamille impots={inventaireDuPays(pays)} langue={langue} />
          <Link href={`${BASE_PAYS[langue]}/${pays.toLowerCase()}#impots` as Route} className={BOUTON_SECONDAIRE}>
            {t.fiche(nomPays(pays, langue))}
          </Link>
        </section>
      )}
      {vue === "tableau" && <TableauComplet langue={langue} />}
      <div className="max-w-3xl space-y-3 pb-6 text-sm text-muted-foreground">
        <p>{t.intro}</p>
        <details>
          <summary className="cursor-pointer py-1 font-medium text-foreground">
            {t.versSources} ({recenses.length})
          </summary>
          <ul className="mt-1 list-disc space-y-1 pl-5">
            {recenses.map((c) => (
              <li key={c.id}>
                {nomPays(c.pays, langue)}, <span lang="fr">{c.titre}</span>, {c.version}
              </li>
            ))}
          </ul>
        </details>
        {absents.length > 0 && (
          <p>
            {t.absents}
            {langue === "fr" ? " : " : ": "}
            {absents.map((p) => nomPays(p, langue)).join(", ")}.
          </p>
        )}
      </div>
      <BarreRubriques langue={langue} />
    </div>
  );
}
