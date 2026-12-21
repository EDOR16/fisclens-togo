import Link from "next/link";
import type { Route } from "next";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ExternalLink } from "lucide-react";
import { paysParCode, ZONES } from "@/lib/pays/registre";
import { reglesDuPays } from "@/lib/pays/regles-pays";
import { LIBELLES_NATURE, TEXTES, type TexteBibliotheque } from "@/lib/bibliotheque/sources";
import { THEMES, comparer } from "@/lib/bibliotheque/comparateur";
import { DrapeauPays } from "@/components/ui/selecteur-pays";
import { Badge } from "@/components/ui/badge";
import { ReglesAbonnes } from "@/components/bibliotheque/regles-abonnes";
import { PARAMETRES_BIBLIOTHEQUE } from "@/lib/bibliotheque/regles-hors-zone";
import { MONNAIES, synthesePays } from "@/lib/bibliotheque/synthese";
import { codesDuPays } from "@/lib/bibliotheque/textes-articles";
import { InventaireImpotsPays } from "@/components/bibliotheque/vues-impots";
import { inventaireDuPays } from "@/lib/bibliotheque/inventaire-impots";
import { BOUTON_SECONDAIRE, LIEN_TEXTE } from "@/components/bibliotheque/elements";
import { EnTeteFiche, EtatsVoisins } from "@/components/bibliotheque/fiche-entete";

export const revalidate = 86400;

type Props = { params: { pays: string } };

export function generateMetadata({ params }: Props): Metadata {
  const p = paysParCode(params.pays);
  return { title: p ? `Fiscalité ${p.nom} · Bibliothèque FiscLens` : "Bibliothèque FiscLens" };
}

const STATUT: Record<TexteBibliotheque["statut"], string> = {
  INTEGRE: "Repris dans FiscLens",
  PARTIEL: "Lu en partie",
  IDENTIFIE: "Référence vérifiée",
  A_COLLECTER: "À collecter",
};

function ListeTextes({ textes }: { textes: TexteBibliotheque[] }) {
  return (
    <ul className="divide-y rounded-xl border bg-card">
      {textes.map((t) => (
        <li key={`${t.portee}-${t.titre}`} className="flex flex-wrap items-start justify-between gap-2 p-3 text-sm">
          <div>
            <p className="font-medium">
              {t.url ? (
                <a href={t.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:underline">
                  {t.titre} <ExternalLink className="h-3 w-3" />
                </a>
              ) : (
                t.titre
              )}
            </p>
            <p className="text-xs text-muted-foreground">
              {LIBELLES_NATURE[t.nature]}
              {t.version && ` · ${t.version}`}
              {t.langue !== "fr" && ` · texte en ${t.langue === "pt" ? "portugais" : "espagnol"}`}
            </p>
            {t.note && <p className="mt-1 text-xs text-muted-foreground">{t.note}</p>}
          </div>
          <div className="flex gap-1">
            {!t.officielle && <Badge variant="outline">Source secondaire</Badge>}
            <Badge variant="outline">{STATUT[t.statut]}</Badge>
          </div>
        </li>
      ))}
    </ul>
  );
}

export default function FichePaysPage({ params }: Props) {
  const pays = paysParCode(params.pays);
  if (!pays) notFound();
  const date = new Date().toISOString().slice(0, 10);
  const regles = reglesDuPays(pays.code, date, PARAMETRES_BIBLIOTHEQUE);
  const synthese = synthesePays(pays.code, "fr", date)!;
  const gratuits = THEMES.filter((t) => t.gratuit).map((t) => ({
    theme: t,
    ligne: comparer(t.code, date, [pays.code]).lignes[0],
    zone: comparer(t.code, date).zones.find((z) => z.zone === pays.zone),
  }));
  const textesPays = TEXTES.filter((t) => t.portee === pays.code);
  const textesZone = TEXTES.filter((t) => t.portee === pays.zone);

  return (
    <div className="flex min-h-[calc(100dvh-5.6rem)] flex-col space-y-8">
      <EnTeteFiche
        pays={pays}
        langue="fr"
        sousTitre={`${ZONES[pays.zone].nom} · ${MONNAIES[pays.monnaie]?.fr ?? pays.monnaie}${pays.administrationFiscale ? ` · ${pays.administrationFiscale}` : ""}`}
        sections={[
          { id: "synthese", label: "Synthèse" },
          { id: "en-bref", label: "En bref" },
          ...(inventaireDuPays(pays.code).length > 0 ? [{ id: "impots", label: "Impôts et taux" }] : []),
          { id: "textes", label: "Textes" },
          ...(regles.nombreRegles > 0 ? [{ id: "regles", label: "Règles" }] : []),
        ]}
      />

      <section id="synthese" className="space-y-2">
        <h2 className="text-xl font-semibold">Synthèse</h2>
        {synthese.paragraphes.map((p) => (
          <p key={p} className="max-w-3xl text-sm leading-relaxed">
            {p}
          </p>
        ))}
      </section>

      <section id="en-bref" className="space-y-3">
        <h2 className="text-xl font-semibold">En bref</h2>
        <div className="grid gap-2 md:grid-cols-2">
          {gratuits.map(({ theme, ligne, zone }) => (
            <div key={theme.code} className="rounded-xl border bg-card p-4">
              <p className="text-sm text-muted-foreground">{theme.libelle}</p>
              <p className="text-2xl font-semibold">{ligne?.affichage ?? "—"}</p>
              {ligne?.note && <p className="text-xs text-muted-foreground">{ligne.note}</p>}
              {zone && zone.min !== null && (
                <p className="mt-1 text-xs text-muted-foreground">
                  {pays.zone} : de {(zone.min * 100).toLocaleString("fr-FR")} % à {(zone.max! * 100).toLocaleString("fr-FR")} %
                  {zone.norme && ` · fourchette ${zone.norme.reference} : ${(zone.norme.min * 100).toLocaleString("fr-FR")} à ${(zone.norme.max * 100).toLocaleString("fr-FR")} %`}
                </p>
              )}
              <p className="mt-1 text-xs text-muted-foreground">{ligne?.reference}</p>
            </div>
          ))}
        </div>
        {regles.impots.length > 0 && (
          <div className="rounded-xl border bg-card p-4">
            <p className="mb-2 text-sm font-medium">Principaux impôts suivis</p>
            <ul className="grid gap-1 text-sm md:grid-cols-2">
              {regles.impots.map((i) => (
                <li key={i.code}>
                  <span className="font-medium">{i.code}</span> · {i.libelle}{" "}
                  <span className="text-xs text-muted-foreground">({i.reference})</span>
                </li>
              ))}
            </ul>
          </div>
        )}
        <Link href={`/bibliotheque/comparer?pays=${pays.code}` as Route} className={BOUTON_SECONDAIRE}>
          Comparer {pays.nom} aux autres États
        </Link>
      </section>

      <InventaireImpotsPays pays={pays.code} langue="fr" />

      <section id="textes" className="space-y-3">
        <h2 className="text-xl font-semibold">Textes de référence</h2>
        {codesDuPays(pays.code).map((c) => (
          <Link key={c.id} href={`/bibliotheque/textes/${c.id}` as Route} className={LIEN_TEXTE}>
            Lire et chercher dans {c.annexe ? "l'" : "le "}{c.titre.charAt(0).toLowerCase() + c.titre.slice(1)}, article par article
          </Link>
        ))}
        <ListeTextes textes={textesPays} />
        {textesPays.length === 0 && <p className="text-sm text-muted-foreground">Aucun texte référencé pour l&apos;instant.</p>}
        {textesZone.length > 0 && (
          <>
            <h3 className="pt-2 font-medium">Textes communs à la {pays.zone}</h3>
            <ListeTextes textes={textesZone} />
          </>
        )}
      </section>

      {regles.nombreRegles > 0 && (
      <section id="regles" className="space-y-3">
        <h2 className="text-xl font-semibold">Toutes les règles enregistrées ({regles.nombreRegles})</h2>
        <p className="text-sm text-muted-foreground">
          Taux, barèmes, plafonds et minimums, avec leur article de loi et leur période d&apos;application.
        </p>
        <ReglesAbonnes code={pays.code} />
      </section>
      )}

      <EtatsVoisins pays={pays} langue="fr" />
    </div>
  );
}
