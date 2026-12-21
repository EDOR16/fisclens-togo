import Link from "next/link";
import type { Route } from "next";
import { DOUANES_NATIONALES, NOMBRE_LIGNES_LUES, PRELEVEMENTS_GENERAUX, TARIFS, rechercherTec, type CodeTarif } from "@/lib/bibliotheque/douane";
import { NOMS_ANGLAIS } from "@/lib/bibliotheque/noms-anglais";
import { paysParCode } from "@/lib/pays/registre";
import { DrapeauPays } from "@/components/ui/selecteur-pays";
import { TableauTarif } from "@/components/bibliotheque/tableau-tarif";
import { TarifAbonnes } from "@/components/bibliotheque/tarif-abonnes";

type Langue = "fr" | "en";
const APERCU = 5;

/** Codes et tarifs nationaux trouvés, État par État. */
export function VueDouanesNationales({ langue }: { langue: Langue }) {
  const en = langue === "en";
  return (
    <section className="space-y-3">
      <h2 className="text-xl font-semibold">{en ? "Country by country" : "État par État"}</h2>
      <p className="max-w-3xl text-sm text-muted-foreground">
        {en
          ? "National codes and tariffs found on official websites, on top of the common texts. A State missing from this list has no national text collected yet."
          : "Codes et tarifs nationaux trouvés sur des sites officiels, en plus des textes communs. Un État absent de cette liste n'a pas encore de texte national collecté."}
      </p>
      <div className="grid gap-3 md:grid-cols-2">
        {DOUANES_NATIONALES.map((d) => (
          <div key={d.pays} className="space-y-2 rounded-lg border p-4 text-sm">
            <p className="flex items-center gap-2 font-semibold">
              <DrapeauPays code={d.pays} className="h-4 w-6 rounded-sm" /> {en ? NOMS_ANGLAIS[d.pays] : paysParCode(d.pays)?.nom}
            </p>
            <p className="text-muted-foreground">{d.texte[langue]}</p>
            <p className="flex flex-wrap gap-x-4 gap-y-1">
              {d.codeEnLigne && (
                <Link href={`${en ? "/library/texts" : "/bibliotheque/textes"}/${d.codeEnLigne}` as Route} className="underline">
                  {en ? "Read the customs code" : "Lire le code des douanes"}
                </Link>
              )}
              {d.tarifConsultable && d.tarifConsultable !== "UEMOA" && (
                <a href={`?tarif=${d.tarifConsultable}#tarif`} className="underline">
                  {en ? "Search its tariff" : "Chercher dans son tarif"}
                </a>
              )}
              {["BF", "GW", "ML", "NE", "SN", "TG"].includes(d.pays) && (
                <a href={`?pays=${d.pays}#cout`} className="underline">
                  {en ? "Estimate an import" : "Estimer une importation"}
                </a>
              )}
              {d.url && (
                <a href={d.url} target="_blank" rel="noopener noreferrer" className="underline">
                  {en ? "Official source" : "Source officielle"}
                </a>
              )}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}

/** Recherche d'un produit dans le tarif choisi. */
export function VueRechercheTarif({ langue, q, tarif }: { langue: Langue; q: string; tarif: CodeTarif }) {
  const en = langue === "en";
  const locale = en ? "en-GB" : "fr-FR";
  const t = TARIFS.find((x) => x.code === tarif)!;
  const resultat = q ? rechercherTec(q, APERCU, tarif) : null;
  return (
    <section id="tarif" className="scroll-mt-20 space-y-3">
      <h2 className="text-xl font-semibold">{en ? "Look up a product in a tariff" : "Chercher un produit dans un tarif"}</h2>
      <form method="get" action="#tarif" className="flex max-w-3xl flex-wrap gap-2">
        <select name="tarif" defaultValue={tarif} aria-label={en ? "Tariff" : "Tarif"} className="rounded-md border bg-background px-2 py-2 text-sm">
          {TARIFS.map((x) => (
            <option key={x.code} value={x.code}>
              {en ? x.titreEn : x.titre}
            </option>
          ))}
        </select>
        <input
          name="q"
          defaultValue={q}
          placeholder={en ? "Code or French description" : "Code ou désignation"}
          className="min-w-[14rem] flex-1 rounded-md border bg-background px-3 py-2 text-sm"
        />
        <button type="submit" className="rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground">
          {en ? "Search" : "Chercher"}
        </button>
      </form>
      <p className="max-w-3xl text-sm text-muted-foreground">
        {NOMBRE_LIGNES_LUES[tarif].toLocaleString(locale)} {en ? "lines" : "lignes"} · {en ? t.versionEn : t.version}.{" "}
        {en
          ? "Type a code (e.g. 8703) or French words from the official description (e.g. riz for rice, ciment for cement)."
          : "Tapez un code (ex. 8703) ou des mots (ex. riz, ciment)."}{" "}
        {PRELEVEMENTS_GENERAUX[tarif][langue]}
      </p>
      {resultat && resultat.total === 0 && <p className="text-sm text-muted-foreground">{en ? "No line found." : "Aucune ligne trouvée."}</p>}
      {resultat && resultat.total > 0 && (
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">
            {resultat.total.toLocaleString(locale)} {en ? (resultat.total === 1 ? "line found." : "lines found.") : resultat.total === 1 ? "ligne trouvée." : "lignes trouvées."}
          </p>
          {resultat.total <= APERCU ? (
            <TableauTarif lignes={resultat.lignes} langue={langue} />
          ) : (
            <TarifAbonnes q={q} tarif={tarif} total={resultat.total} apercu={resultat.lignes} langue={langue} />
          )}
        </div>
      )}
      <p className="text-xs text-muted-foreground">
        {en ? "Descriptions are taken from the official WAEMU tariff in French, sometimes shortened: only the " : "Désignations reprises du tarif officiel de l'UEMOA, parfois abrégées : seul le "}
        <a href={t.url} target="_blank" rel="noopener noreferrer" className="underline">
          {en ? "official tariff" : "tarif officiel"}
        </a>{" "}
        {en ? "is authoritative. Rates to be validated by a local customs professional." : "fait foi. Taux à valider par un professionnel local de la douane."}
      </p>
    </section>
  );
}
