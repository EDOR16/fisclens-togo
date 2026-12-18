import type { Metadata } from "next";
import { ExternalLink } from "lucide-react";
import { REGIMES_DOUANIERS, rechercherTec, NOMBRE_LIGNES_TEC_UEMOA } from "@/lib/bibliotheque/douane";
import { paysParCode } from "@/lib/pays/registre";
import { TableauTarif } from "@/components/bibliotheque/tableau-tarif";
import { TarifAbonnes } from "@/components/bibliotheque/tarif-abonnes";
import { Badge } from "@/components/ui/badge";

export const metadata: Metadata = { title: "Douane UEMOA et CEMAC : codes et tarif extérieur commun · FiscLens" };
export const dynamic = "force-dynamic";

const APERCU = 5;
const pct = (t: number) => `${(Math.round(t * 1e4) / 100).toLocaleString("fr-FR")} %`;

export default function DouanePage({ searchParams }: { searchParams: { q?: string } }) {
  const q = (searchParams.q ?? "").slice(0, 80);
  const resultat = q ? rechercherTec(q, APERCU) : null;

  return (
    <div className="space-y-10">
      <div className="space-y-2">
        <h1 className="text-3xl font-semibold">Douane : UEMOA et CEMAC</h1>
        <a href={`/library/customs${q ? `?q=${encodeURIComponent(q)}` : ""}`} className="block text-sm underline" hrefLang="en">
          In English
        </a>
        <p className="max-w-3xl text-muted-foreground">
          Les États de chaque union appliquent un code des douanes et un tarif extérieur communs aux marchandises venant
          de pays tiers. Les deux unions ont chacune leurs textes, leurs taux et leurs prélèvements communautaires.
        </p>
      </div>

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

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">Chercher un produit dans le tarif de l&apos;UEMOA</h2>
        <p className="text-sm text-muted-foreground">
          {NOMBRE_LIGNES_TEC_UEMOA.toLocaleString("fr-FR")} lignes du TEC 2022. Tapez un code (ex. 8703) ou des mots
          (ex. riz, ciment). Aux droits de douane s&apos;ajoutent la RS, le PCS et le prélèvement CEDEAO, puis la TVA et
          les accises du pays.
        </p>
        <form method="get" className="flex max-w-xl gap-2">
          <input
            name="q"
            defaultValue={q}
            placeholder="Code ou désignation"
            className="flex-1 rounded-md border bg-background px-3 py-2 text-sm"
          />
          <button type="submit" className="rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground">
            Chercher
          </button>
        </form>
        {resultat && resultat.total === 0 && <p className="text-sm text-muted-foreground">Aucune ligne trouvée.</p>}
        {resultat && resultat.total > 0 && (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">{resultat.total.toLocaleString("fr-FR")} lignes trouvées.</p>
            {resultat.total <= APERCU ? (
              <TableauTarif lignes={resultat.lignes} />
            ) : (
              <TarifAbonnes q={q} total={resultat.total} apercu={resultat.lignes} />
            )}
          </div>
        )}
        <p className="text-xs text-muted-foreground">
          Désignations reprises du tarif officiel, parfois abrégées : seul le{" "}
          <a href={REGIMES_DOUANIERS[0].tarif.url ?? "#"} target="_blank" rel="noopener noreferrer" className="underline">
            tarif publié par l&apos;UEMOA
          </a>{" "}
          fait foi.
        </p>
      </section>
    </div>
  );
}
