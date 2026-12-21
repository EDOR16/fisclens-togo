import Link from "next/link";
import type { Route } from "next";
import { ExternalLink } from "lucide-react";
import { REGIMES_DOUANIERS, codeTarif, regimeEnAnglais } from "@/lib/bibliotheque/douane";
import { NOMS_ANGLAIS } from "@/lib/bibliotheque/noms-anglais";
import { paysParCode } from "@/lib/pays/registre";
import { BarreRubriques } from "@/components/bibliotheque/barre-textes";
import { Onglets, PAGE_RUBRIQUE, TITRE_PAGE } from "@/components/bibliotheque/elements";
import { VueCoutImportation } from "@/components/bibliotheque/vue-cout-importation";
import { VueDouanesNationales, VueRechercheTarif } from "@/components/bibliotheque/vue-douanes-nationales";
import { Badge } from "@/components/ui/badge";

type Langue = "fr" | "en";
export type ParamsDouane = Record<string, string | undefined>;
const BASE = { fr: "/bibliotheque/douane", en: "/library/customs" } as const;
const VUES = ["tarif", "cout", "textes"] as const;

const T = {
  fr: {
    titre: "Douane",
    onglets: { tarif: "Droits d'un produit", cout: "Coût d'une importation", textes: "Codes et tarifs" },
    courts: { tarif: "Tarif", cout: "Estimer", textes: "Textes" },
    intro:
      "Les États de chaque union appliquent un code des douanes et un tarif extérieur communs aux marchandises venant de pays tiers. Les deux unions ont chacune leurs textes, leurs taux et leurs prélèvements. La Guinée, la RDC et les Comores ont leurs propres textes.",
    zones: { UEMOA: "UEMOA", CEMAC: "CEMAC" },
    articles: (a: number, b: number) => `${a} articles en ${b} titres.`,
    nonLu: "Référence vérifiée, texte pas encore lu",
    lignes: "lignes",
    aCollecter: "Taux à collecter",
    prelevements: "Prélèvements communautaires",
    dela: "de la",
    aucun: "À collecter dans les textes officiels.",
    autreLangue: "This page in English",
  },
  en: {
    titre: "Customs",
    onglets: { tarif: "Duties on a product", cout: "Cost of an import", textes: "Codes and tariffs" },
    courts: { tarif: "Tariff", cout: "Estimate", textes: "Texts" },
    intro:
      "The States of each union apply a common customs code and a common external tariff to goods from non-member countries. Each union has its own texts, rates and community levies. Guinea, the DRC and the Comoros have their own texts.",
    zones: { UEMOA: "WAEMU (UEMOA)", CEMAC: "CEMAC" },
    articles: (a: number, b: number) => `${a} articles in ${b} titles.`,
    nonLu: "Reference checked, text not read yet",
    lignes: "lines",
    aCollecter: "Rates to be collected",
    prelevements: "Community levies",
    dela: "of the",
    aucun: "To be collected from the official texts.",
    autreLangue: "Cette page en français",
  },
} as const;

function LienOfficiel({ url, titre }: { url: string | null; titre: string }) {
  if (!url) return <p className="font-medium">{titre}</p>;
  return (
    <p className="font-medium">
      <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 underline">
        {titre} <ExternalLink className="h-3 w-3 shrink-0" />
      </a>
    </p>
  );
}

/** Code, tarif et prélèvements communs de chaque union. */
function RegimesCommuns({ langue }: { langue: Langue }) {
  const t = T[langue];
  const en = langue === "en";
  const locale = en ? "en-GB" : "fr-FR";
  const pct = (x: number) => `${(Math.round(x * 1e4) / 100).toLocaleString(locale)}${en ? "%" : " %"}`;
  const regimes = en ? REGIMES_DOUANIERS.map(regimeEnAnglais) : REGIMES_DOUANIERS;
  return (
    <section className="grid items-start gap-2 lg:grid-cols-2">
      {regimes.map((r) => (
        <div key={r.zone} className="space-y-4 rounded-xl border bg-card p-4 text-sm">
          <div>
            <h2 className="text-xl font-semibold">{t.zones[r.zone]}</h2>
            <p className="text-muted-foreground">{r.etats.map((c) => (en ? NOMS_ANGLAIS[c] : paysParCode(c)?.nom)).join(", ")}</p>
          </div>
          <div className="space-y-1">
            <LienOfficiel url={r.code.url} titre={r.code.titre} />
            <p className="text-muted-foreground">
              <span lang="fr">{r.code.reference}</span>, {r.code.date}
              {en ? "; " : " ; "}
              {r.code.effet}.
            </p>
            {r.code.nombreArticles && <p className="text-muted-foreground">{t.articles(r.code.nombreArticles, r.code.structure.length)}</p>}
            {!r.code.lu && <Badge variant="outline">{t.nonLu}</Badge>}
          </div>
          <div className="space-y-2">
            <LienOfficiel url={r.tarif.url} titre={r.tarif.titre} />
            <p className="text-muted-foreground">
              {r.tarif.version}, {r.tarif.nomenclature}
            </p>
            {r.tarif.bandes.length > 0 ? (
              <ul className="divide-y rounded-lg border">
                {r.tarif.bandes.map((b) => (
                  <li key={b.taux} className="flex items-center gap-3 px-3 py-2">
                    <span className="w-12 font-semibold tabular-nums">{pct(b.taux)}</span>
                    <span className="flex-1">{b.libelle}</span>
                    <span className="tabular-nums text-muted-foreground">
                      {b.lignes?.toLocaleString(locale)} {t.lignes}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <Badge variant="outline">{t.aCollecter}</Badge>
            )}
            {r.tarif.note && <p className="text-xs text-muted-foreground">{r.tarif.note}</p>}
          </div>
          <div className="space-y-1">
            <p className="font-medium">{t.prelevements}</p>
            {r.prelevements.length ? (
              <ul className="space-y-1">
                {r.prelevements.map((p) => (
                  <li key={p.sigle}>
                    {p.libelle} ({p.sigle}){en ? ": " : " : "}
                    <span className="font-semibold">{p.taux !== null ? pct(p.taux) : "?"}</span> {t.dela} {p.assiette}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-muted-foreground">{t.aucun}</p>
            )}
          </div>
        </div>
      ))}
    </section>
  );
}

/** Page de la douane : droits d'un produit, coût d'une importation, codes et tarifs. */
export function VueDouane({ langue, params }: { langue: Langue; params: ParamsDouane }) {
  const t = T[langue];
  // Les anciens liens (?pays=TG) mènent toujours à l'estimation.
  const vue = VUES.find((v) => v === params.vue) ?? (params.pays || params.code ? "cout" : "tarif");
  const q = (typeof params.q === "string" ? params.q : "").slice(0, 80);
  const autre = langue === "fr" ? "en" : "fr";
  const conserves = new URLSearchParams(Object.entries(params).filter((e): e is [string, string] => typeof e[1] === "string")).toString();
  return (
    <div className={PAGE_RUBRIQUE}>
      <h1 className={TITRE_PAGE}>{t.titre}</h1>
      <Onglets
        label={t.titre}
        onglets={VUES.map((v) => ({ href: v === "tarif" ? BASE[langue] : `${BASE[langue]}?vue=${v}`, label: t.onglets[v], court: t.courts[v], actif: v === vue }))}
      />
      {vue === "tarif" && <VueRechercheTarif langue={langue} q={q} tarif={codeTarif(params.tarif)} />}
      {vue === "cout" && <VueCoutImportation langue={langue} params={params} />}
      {vue === "textes" && (
        <>
          <RegimesCommuns langue={langue} />
          <VueDouanesNationales langue={langue} />
        </>
      )}
      <div className="max-w-3xl space-y-2 pb-6 text-sm text-muted-foreground">
        {vue === "textes" && <p>{t.intro}</p>}
        <Link href={`${BASE[autre]}${conserves && `?${conserves}`}` as Route} hrefLang={autre} className="underline">
          {t.autreLangue}
        </Link>
      </div>
      <BarreRubriques langue={langue} />
    </div>
  );
}
