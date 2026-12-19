import type { Metadata } from "next";
import { ExternalLink } from "lucide-react";
import { REGIMES_DOUANIERS, codeTarif } from "@/lib/bibliotheque/douane";
import { paysParCode } from "@/lib/pays/registre";
import { VueDouanesNationales, VueRechercheTarif } from "@/components/bibliotheque/vue-douanes-nationales";
import { VueCoutImportation } from "@/components/bibliotheque/vue-cout-importation";
import { Badge } from "@/components/ui/badge";

export const metadata: Metadata = { title: "Douane en Afrique OHADA : codes et tarifs par produit · FiscLens" };
export const dynamic = "force-dynamic";

const pct = (t: number) => `${(Math.round(t * 1e4) / 100).toLocaleString("fr-FR")} %`;

export default function DouanePage({ searchParams }: { searchParams: { q?: string; tarif?: string } & Record<string, string | undefined> }) {
  const q = (searchParams.q ?? "").slice(0, 80);
  const tarif = codeTarif(searchParams.tarif);

  return (
    <div className="space-y-10">
      <div className="space-y-2">
        <h1 className="text-3xl font-semibold">Douane : codes et tarifs</h1>
        <a href={`/library/customs${q ? `?q=${encodeURIComponent(q)}&tarif=${tarif}` : ""}`} className="block text-sm underline" hrefLang="en">
          In English
        </a>
        <p className="max-w-3xl text-muted-foreground">
          Les États de chaque union appliquent un code des douanes et un tarif extérieur communs aux marchandises venant
          de pays tiers. Les deux unions ont chacune leurs textes,
          leurs taux et leurs prélèvements. La Guinée, la RDC et les Comores ont leurs propres textes.
        </p>
      </div>

      <VueRechercheTarif langue="fr" q={q} tarif={tarif} />

      <VueCoutImportation langue="fr" params={searchParams} />

      <section className="grid gap-4 lg:grid-cols-2">
        {REGIMES_DOUANIERS.map((r) => (
          <div key={r.zone} className="space-y-4 rounded-lg border p-5">
            <div>
              <h2 className="text-xl font-semibold">{r.zone}</h2>
              <p className="text-sm text-muted-foreground">{r.etats.map((c) => paysParCode(c)?.nom).join(", ")}</p>
            </div>

            <div className="space-y-1 text-sm">
              <p className="font-medium">
                {r.code.url ? (
                  <a href={r.code.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:underline">
                    {r.code.titre} <ExternalLink className="h-3 w-3" />
                  </a>
                ) : (
                  r.code.titre
                )}
              </p>
              <p className="text-muted-foreground">
                {r.code.reference}, {r.code.date} ; {r.code.effet}.
              </p>
              {r.code.nombreArticles && <p className="text-muted-foreground">{r.code.nombreArticles} articles en {r.code.structure.length} titres.</p>}
              {!r.code.lu && <Badge variant="outline">Référence vérifiée, texte pas encore lu</Badge>}
            </div>

            <div className="space-y-2 text-sm">
              <p className="font-medium">
                {r.tarif.url ? (
                  <a href={r.tarif.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:underline">
                    {r.tarif.titre} <ExternalLink className="h-3 w-3" />
                  </a>
                ) : (
                  r.tarif.titre
                )}
              </p>
              <p className="text-muted-foreground">
                {r.tarif.version} · {r.tarif.nomenclature}
              </p>
              {r.tarif.bandes.length > 0 ? (
                <table className="w-full">
                  <tbody>
                    {r.tarif.bandes.map((b) => (
                      <tr key={b.taux} className="border-t">
                        <td className="py-1">{b.libelle}</td>
                        <td className="py-1 font-medium">{pct(b.taux)}</td>
                        <td className="py-1 text-right text-muted-foreground">{b.lignes?.toLocaleString("fr-FR")} lignes</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <Badge variant="outline">Taux à collecter</Badge>
              )}
              {r.tarif.note && <p className="text-xs text-muted-foreground">{r.tarif.note}</p>}
            </div>

            <div className="space-y-1 text-sm">
              <p className="font-medium">Prélèvements communautaires</p>
              {r.prelevements.length ? (
                <ul className="space-y-0.5">
                  {r.prelevements.map((p) => (
                    <li key={p.sigle}>
                      {p.libelle} ({p.sigle}) : <span className="font-medium">{p.taux !== null ? pct(p.taux) : "?"}</span> de la{" "}
                      {p.assiette}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-muted-foreground">À collecter dans les textes officiels.</p>
              )}
            </div>
          </div>
        ))}
      </section>

      <VueDouanesNationales langue="fr" />
    </div>
  );
}
