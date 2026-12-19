import type { Metadata } from "next";
import { ExternalLink } from "lucide-react";
import { REGIMES_DOUANIERS, codeTarif, regimeEnAnglais } from "@/lib/bibliotheque/douane";
import { NOMS_ANGLAIS } from "@/lib/bibliotheque/noms-anglais";
import { VueDouanesNationales, VueRechercheTarif } from "@/components/bibliotheque/vue-douanes-nationales";
import { VueCoutImportation } from "@/components/bibliotheque/vue-cout-importation";
import { Badge } from "@/components/ui/badge";

export const metadata: Metadata = { title: "OHADA customs: codes and tariffs by product · FiscLens" };
export const dynamic = "force-dynamic";

const pct = (t: number) => `${(Math.round(t * 1e4) / 100).toLocaleString("en-GB")}%`;
const ZONE_EN: Record<string, string> = { UEMOA: "WAEMU (UEMOA)", CEMAC: "CEMAC" };

export default function CustomsPage({ searchParams }: { searchParams: { q?: string; tarif?: string } & Record<string, string | undefined> }) {
  const q = (searchParams.q ?? "").slice(0, 80);
  const tarif = codeTarif(searchParams.tarif);
  const regimes = REGIMES_DOUANIERS.map(regimeEnAnglais);

  return (
    <div className="space-y-10">
      <div className="space-y-2">
        <h1 className="text-3xl font-semibold">Customs: codes and tariffs</h1>
        <p className="max-w-3xl text-muted-foreground">
          The States of each union apply a common customs code and a common external tariff to goods from non-member
          countries. Each union has its own texts, rates and community levies. Guinea, the DRC and the Comoros have their own texts.
        </p>
      </div>

      <VueRechercheTarif langue="en" q={q} tarif={tarif} />

      <VueCoutImportation langue="en" params={searchParams} />

      <section className="grid gap-4 lg:grid-cols-2">
        {regimes.map((r) => (
          <div key={r.zone} className="space-y-4 rounded-lg border p-5">
            <div>
              <h2 className="text-xl font-semibold">{ZONE_EN[r.zone]}</h2>
              <p className="text-sm text-muted-foreground">{r.etats.map((c) => NOMS_ANGLAIS[c]).join(", ")}</p>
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
                <span lang="fr">{r.code.reference}</span>, {r.code.date}; {r.code.effet}.
              </p>
              {r.code.nombreArticles && (
                <p className="text-muted-foreground">
                  {r.code.nombreArticles} articles in {r.code.structure.length} titles.
                </p>
              )}
              {!r.code.lu && <Badge variant="outline">Reference checked, text not read yet</Badge>}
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
                        <td className="py-1 text-right text-muted-foreground">{b.lignes?.toLocaleString("en-GB")} lines</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <Badge variant="outline">Rates to be collected</Badge>
              )}
              {r.tarif.note && <p className="text-xs text-muted-foreground">{r.tarif.note}</p>}
            </div>

            <div className="space-y-1 text-sm">
              <p className="font-medium">Community levies</p>
              {r.prelevements.length ? (
                <ul className="space-y-0.5">
                  {r.prelevements.map((p) => (
                    <li key={p.sigle}>
                      {p.libelle} ({p.sigle}): <span className="font-medium">{p.taux !== null ? pct(p.taux) : "?"}</span> of the {p.assiette}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-muted-foreground">To be collected from the official texts.</p>
              )}
            </div>
          </div>
        ))}
      </section>

      <VueDouanesNationales langue="en" />
    </div>
  );
}
