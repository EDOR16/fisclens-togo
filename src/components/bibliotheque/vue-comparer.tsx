import Link from "next/link";
import type { Route } from "next";
import { Percent } from "lucide-react";
import { THEMES, comparer, paysComparables, themeParCode } from "@/lib/bibliotheque/comparateur";
import { DESCRIPTIONS_THEMES_EN, LIBELLES_THEMES_EN } from "@/lib/bibliotheque/synthese";
import { NOMS_ANGLAIS } from "@/lib/bibliotheque/noms-anglais";
import { ABONNEMENT_BIBLIOTHEQUE } from "@/lib/bibliotheque/acces";
import { BarreRubriques } from "@/components/bibliotheque/barre-textes";
import { ChoixEtats } from "@/components/bibliotheque/choix-etats";
import { ChoixFiche } from "@/components/bibliotheque/choix";
import { ComparaisonAbonnes } from "@/components/bibliotheque/comparaison-abonnes";
import { PAGE_RUBRIQUE, TITRE_PAGE } from "@/components/bibliotheque/elements";
import { TableauComparaison } from "@/components/bibliotheque/tableau-comparaison";

const BASE = { fr: "/bibliotheque/comparer", en: "/library/compare" } as const;

/** Page de comparaison : un thème, des États, et la valeur de chacun. */
export function VueComparer({ langue, params }: { langue: "fr" | "en"; params: { theme?: string; pays?: string | string[] } }) {
  const en = langue === "en";
  const theme = themeParCode(params.theme) ?? THEMES[0];
  const brut = Array.isArray(params.pays) ? params.pays : (params.pays ?? "").split(",");
  const nom = (p: { code: string; nom: string }) => (en ? (NOMS_ANGLAIS[p.code] ?? p.nom) : p.nom);
  const tous = [...paysComparables()].sort((a, b) => nom(a).localeCompare(nom(b), langue));
  const choisis = brut.map((c) => c.trim().toUpperCase()).filter((c) => tous.some((p) => p.code === c));
  const date = new Date().toISOString().slice(0, 10);
  const lien = (code: string, base: string = BASE[langue]) => {
    const qs = new URLSearchParams({ theme: code });
    if (choisis.length) qs.set("pays", choisis.join(","));
    return `${base}?${qs.toString()}`;
  };
  const libelle = (t: (typeof THEMES)[number]) => (en ? LIBELLES_THEMES_EN[t.code] : t.libelle);

  return (
    <div className={PAGE_RUBRIQUE}>
      <h1 className={TITRE_PAGE}>{en ? "Compare the States" : "Comparer les États"}</h1>
      <div className="grid gap-2 lg:grid-cols-2">
        <ChoixFiche
          langue={langue}
          titre={en ? "What to compare" : "Que comparer ?"}
          filtrer={en ? "Name of the tax or rate" : "Nom de l'impôt ou du taux"}
          icone={<Percent />}
          choisi={theme.code}
          nom={libelle(theme)}
          groupes={[{ options: THEMES.map((t) => ({ id: t.code, href: lien(t.code), label: libelle(t), verrou: ABONNEMENT_BIBLIOTHEQUE && !t.gratuit })) }]}
        />
        <ChoixEtats langue={langue} base={BASE[langue]} theme={theme.code} etats={tous.map((p) => ({ code: p.code, nom: nom(p) }))} choisis={choisis} />
      </div>
      <p className="max-w-3xl text-sm text-muted-foreground">{en ? DESCRIPTIONS_THEMES_EN[theme.code] : theme.description}</p>
      {theme.gratuit || !ABONNEMENT_BIBLIOTHEQUE ? (
        <TableauComparaison data={comparer(theme.code, date, choisis)} langue={langue} />
      ) : (
        <ComparaisonAbonnes theme={theme.code} pays={choisis} titre={libelle(theme)} langue={langue} />
      )}
      <div className="max-w-3xl space-y-2 pb-6 text-sm text-muted-foreground">
        <p>
          {en
            ? "Each State is shown with its value, its legal reference and its position within its zone: the most common value, or the range set by community directives where there is one. Legal references are quoted in the language of the official text."
            : "Chaque État apparaît avec sa valeur, son article de loi et sa position dans sa zone : la valeur la plus courante, ou la fourchette fixée par les directives communautaires quand elle existe."}
        </p>
        <Link href={lien(theme.code, BASE[en ? "fr" : "en"]) as Route} className="underline" hrefLang={en ? "fr" : "en"}>
          {en ? "Cette comparaison en français" : "This comparison in English"}
        </Link>
      </div>
      <BarreRubriques langue={langue} />
    </div>
  );
}
