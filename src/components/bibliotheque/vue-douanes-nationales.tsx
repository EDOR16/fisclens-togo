import Link from "next/link";
import type { Route } from "next";
import { DOUANES_NATIONALES, NOMBRE_LIGNES_LUES, PRELEVEMENTS_GENERAUX, TARIFS, rechercherTec, type CodeTarif } from "@/lib/bibliotheque/douane";
import { ABONNEMENT_BIBLIOTHEQUE } from "@/lib/bibliotheque/acces";
import { NOMS_ANGLAIS } from "@/lib/bibliotheque/noms-anglais";
import { paysParCode } from "@/lib/pays/registre";
import { Ship } from "lucide-react";
import { BarreRecherche, ChoixFiche } from "@/components/bibliotheque/choix";
import { BOUTON_SECONDAIRE } from "@/components/bibliotheque/elements";
import { DrapeauPays } from "@/components/ui/selecteur-pays";
import { TableauTarif } from "@/components/bibliotheque/tableau-tarif";
import { TarifAbonnes } from "@/components/bibliotheque/tarif-abonnes";

type Langue = "fr" | "en";
const BASE = { fr: "/bibliotheque/douane", en: "/library/customs" } as const;
const APERCU = 5;
/** Lignes affichées d'un coup quand la bibliothèque est ouverte à tous. */
const MAX_LIGNES = 100;

/** Codes et tarifs nationaux trouvés, État par État. */
export function VueDouanesNationales({ langue }: { langue: Langue }) {
  const en = langue === "en";
  return (
    <section className="space-y-3">
      <h2 className="text-xl font-semibold">{en ? "Country by country" : "État par État"}</h2>
      <p className="max-w-3xl text-sm text-muted-foreground">
        {en
          ? "National codes and tariffs found on official websites, on top of the common texts."
          : "Codes et tarifs nationaux trouvés sur des sites officiels, en plus des textes communs."}
      </p>
      <div className="grid gap-2 md:grid-cols-2">
        {DOUANES_NATIONALES.map((d) => (
          <div key={d.pays} className="flex flex-col gap-2 rounded-xl border bg-card p-4 text-sm">
            <p className="flex items-center gap-3 text-base font-medium">
              <DrapeauPays code={d.pays} className="h-6 w-9 rounded-sm" /> {en ? NOMS_ANGLAIS[d.pays] : paysParCode(d.pays)?.nom}
            </p>
            <p className="text-muted-foreground">{d.texte[langue]}</p>
            <p className="mt-auto flex flex-wrap gap-2 pt-1">
              {d.codeEnLigne && (
                <Link href={`${en ? "/library/texts" : "/bibliotheque/textes"}/${d.codeEnLigne}` as Route} className={BOUTON_SECONDAIRE}>
                  {en ? "Read the customs code" : "Lire le code des douanes"}
                </Link>
              )}
              {d.codeImpots && (
                <Link href={`${en ? "/library/texts" : "/bibliotheque/textes"}/${d.codeImpots}` as Route} className={BOUTON_SECONDAIRE}>
                  {en ? "Read the tax code" : "Lire le code des impôts"}
                </Link>
              )}
              {d.tarifConsultable && d.tarifConsultable !== "UEMOA" && (
                <a href={`${BASE[langue]}?tarif=${d.tarifConsultable}`} className={BOUTON_SECONDAIRE}>
                  {en ? "Search its tariff" : "Chercher dans son tarif"}
                </a>
              )}
              {["BF", "GW", "ML", "NE", "SN", "TG"].includes(d.pays) && (
                <a href={`${BASE[langue]}?vue=cout&pays=${d.pays}`} className={BOUTON_SECONDAIRE}>
                  {en ? "Estimate an import" : "Estimer une importation"}
                </a>
              )}
              {d.url && (
                <a href={d.url} target="_blank" rel="noopener noreferrer" className={BOUTON_SECONDAIRE}>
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
  const resultat = q ? rechercherTec(q, ABONNEMENT_BIBLIOTHEQUE ? APERCU : MAX_LIGNES, tarif) : null;
  const complet = resultat !== null && (!ABONNEMENT_BIBLIOTHEQUE || resultat.total <= APERCU);
  const drapeau = (code: CodeTarif) => (code === "UEMOA" ? undefined : code);
  return (
    <section className="max-w-3xl space-y-3">
      <div className="space-y-2">
        <ChoixFiche
          langue={langue}
          titre={en ? "Choose a tariff" : "Choisir un tarif"}
          aide={en ? "The search covers the tariff you choose." : "La recherche se fait dans le tarif choisi."}
          filtrer={en ? "Name of the State" : "Nom de l'État"}
          icone={<Ship />}
          pays={drapeau(tarif)}
          choisi={tarif}
          nom={en ? t.titreEn : t.titre}
          detail={`${NOMBRE_LIGNES_LUES[tarif].toLocaleString(locale)} ${en ? "lines" : "lignes"}, ${en ? t.versionEn : t.version}`}
          groupes={[
            {
              options: TARIFS.map((x) => ({
                id: x.code,
                href: `${BASE[langue]}?${new URLSearchParams({ tarif: x.code, ...(q ? { q } : {}) }).toString()}`,
                label: en ? x.titreEn : x.titre,
                pays: drapeau(x.code),
              })),
            },
          ]}
        />
        <BarreRecherche
          langue={langue}
          action={BASE[langue]}
          caches={{ tarif }}
          q={q}
          mots={en ? "French word or code" : "Produit ou code"}
          numero={en ? "Code, e.g. 8703" : "Code, ex. 8703"}
        />
      </div>
      {!q && (
        <p className="text-sm text-muted-foreground">
          {en
            ? "Type French words from the official description (riz for rice, ciment for cement) or a code (8703)."
            : "Tapez un ou plusieurs mots (riz, ciment) ou un code (8703)."}
        </p>
      )}
      {resultat && resultat.total === 0 && (
        <p className="text-sm text-muted-foreground">
          {en ? "No line found. Try a single French word, or the first four digits of the code." : "Aucune ligne trouvée. Essayez un seul mot, ou les quatre premiers chiffres du code."}
        </p>
      )}
      {resultat && resultat.total > 0 && (
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">
            {resultat.total.toLocaleString(locale)} {en ? (resultat.total === 1 ? "line found." : "lines found.") : resultat.total === 1 ? "ligne trouvée." : "lignes trouvées."}{" "}
            {complet && resultat.total > resultat.lignes.length && (en ? `The first ${resultat.lignes.length} are shown: add a word to narrow the search.` : `Les ${resultat.lignes.length} premières sont affichées : ajoutez un mot pour préciser.`)}
          </p>
          {complet ? <TableauTarif lignes={resultat.lignes} langue={langue} /> : <TarifAbonnes q={q} tarif={tarif} total={resultat.total} apercu={resultat.lignes} langue={langue} />}
        </div>
      )}
      <p className="text-sm text-muted-foreground">{PRELEVEMENTS_GENERAUX[tarif][langue]}</p>
      <p className="text-sm text-muted-foreground">
        {en ? "Descriptions are taken from the official WAEMU tariff in French, sometimes shortened: only the " : "Désignations reprises du tarif officiel de l'UEMOA, parfois abrégées : seul le "}
        <a href={t.url} target="_blank" rel="noopener noreferrer" className="underline">
          {en ? "official tariff" : "tarif officiel"}
        </a>{" "}
        {en ? "is authoritative. Rates to be validated by a local customs professional." : "fait foi. Taux à valider par un professionnel local de la douane."}
      </p>
    </section>
  );
}
