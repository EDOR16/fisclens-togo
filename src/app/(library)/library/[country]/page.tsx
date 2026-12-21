import Link from "next/link";
import type { Route } from "next";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ExternalLink } from "lucide-react";
import { paysParCode } from "@/lib/pays/registre";
import { TEXTES, type TexteBibliotheque } from "@/lib/bibliotheque/sources";
import { NOMS_ANGLAIS, synthesePays } from "@/lib/bibliotheque/synthese";
import { ABONNEMENT_BIBLIOTHEQUE } from "@/lib/bibliotheque/acces";
import { codesDuPays } from "@/lib/bibliotheque/textes-articles";
import { inventaireDuPays } from "@/lib/bibliotheque/inventaire-impots";
import { BOUTON_SECONDAIRE, LIEN_TEXTE } from "@/components/bibliotheque/elements";
import { EnTeteFiche, EtatsVoisins } from "@/components/bibliotheque/fiche-entete";
import { InventaireImpotsPays } from "@/components/bibliotheque/vues-impots";
import { DrapeauPays } from "@/components/ui/selecteur-pays";
import { Badge } from "@/components/ui/badge";

export const revalidate = 86400;

type Props = { params: { country: string } };

export function generateMetadata({ params }: Props): Metadata {
  const p = paysParCode(params.country);
  return { title: p ? `${NOMS_ANGLAIS[p.code] ?? p.nom} tax summary · FiscLens` : "FiscLens Tax Library" };
}

const NATURE_EN: Record<TexteBibliotheque["nature"], string> = {
  CGI: "Tax code",
  LOI_DE_FINANCES: "Finance act",
  SECURITE_SOCIALE: "Social security",
  DOUANE: "Customs",
  COMMUNAUTAIRE: "Community law",
};

const STATUS_EN: Record<TexteBibliotheque["statut"], string> = {
  INTEGRE: "Included in FiscLens",
  PARTIEL: "Partly read",
  IDENTIFIE: "Reference checked",
  A_COLLECTER: "To be collected",
};

const LANGUE_EN: Record<TexteBibliotheque["langue"], string> = { fr: "French", pt: "Portuguese", es: "Spanish" };

function Texts({ textes }: { textes: TexteBibliotheque[] }) {
  return (
    <ul className="divide-y rounded-xl border bg-card">
      {textes.map((t) => (
        <li key={`${t.portee}-${t.titre}`} className="flex flex-wrap items-start justify-between gap-2 p-3 text-sm">
          <div>
            <p className="font-medium" lang={t.langue}>
              {t.url ? (
                <a href={t.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:underline">
                  {t.titre} <ExternalLink className="h-3 w-3" />
                </a>
              ) : (
                t.titre
              )}
            </p>
            <p className="text-xs text-muted-foreground">
              {NATURE_EN[t.nature]} · in {LANGUE_EN[t.langue]}
              {t.version && <span lang="fr"> · {t.version}</span>}
            </p>
          </div>
          <div className="flex gap-1">
            {!t.officielle && <Badge variant="outline">Secondary source</Badge>}
            <Badge variant="outline">{STATUS_EN[t.statut]}</Badge>
          </div>
        </li>
      ))}
    </ul>
  );
}

export default function CountrySummaryPage({ params }: Props) {
  const pays = paysParCode(params.country);
  if (!pays) notFound();
  const date = new Date().toISOString().slice(0, 10);
  const s = synthesePays(pays.code, "en", date)!;
  const textesPays = TEXTES.filter((t) => t.portee === pays.code);
  const textesZone = TEXTES.filter((t) => t.portee === pays.zone);

  return (
    <div className="flex min-h-[calc(100dvh-5.6rem)] flex-col space-y-8">
      <EnTeteFiche
        pays={pays}
        langue="en"
        sousTitre={`${pays.zone === "UEMOA" ? "WAEMU" : pays.zone === "CEMAC" ? "CEMAC" : "OHADA"} · ${pays.monnaie}${pays.administrationFiscale ? ` · ${pays.administrationFiscale}` : ""}`}
        sections={[
          { id: "synthese", label: "Summary" },
          { id: "en-bref", label: "Key figures" },
          ...(inventaireDuPays(pays.code).length > 0 ? [{ id: "impots", label: "Taxes and rates" }] : []),
          { id: "textes", label: "Texts" },
        ]}
      />

      <section id="synthese" className="space-y-2">
        <h2 className="text-xl font-semibold">Summary</h2>
        {s.paragraphes.map((p) => (
          <p key={p} className="max-w-3xl text-sm leading-relaxed">
            {p}
          </p>
        ))}
      </section>

      <section id="en-bref" className="space-y-3">
        <h2 className="text-xl font-semibold">Key figures</h2>
        <div className="grid gap-2 md:grid-cols-2">
          {s.chiffres.map((c) => (
            <div key={c.theme} className="rounded-xl border bg-card p-4">
              <p className="text-sm text-muted-foreground">{c.libelle}</p>
              <p className="text-2xl font-semibold">{c.valeur ?? "not recorded"}</p>
              {c.complement && <p className="text-sm">{c.complement}</p>}
              {c.position && <p className="text-xs text-muted-foreground">{c.position}</p>}
              {c.reference && (
                <p className="mt-1 text-xs text-muted-foreground">
                  Source: <span lang="fr">{c.reference}</span>
                </p>
              )}
            </div>
          ))}
        </div>
        <Link href={`/library/compare?pays=${pays.code}` as Route} className={BOUTON_SECONDAIRE}>
          Compare {s.nom} with the other States
        </Link>
        {ABONNEMENT_BIBLIOTHEQUE && s.autresThemes.length > 0 && (
          <p className="text-sm text-muted-foreground">
            Subscribers also see the {s.autresThemes.join(", ")}, with every rule&apos;s legal reference and dates of
            application.{" "}
            <Link href="/register" className="underline">
              Subscribe
            </Link>
          </p>
        )}
      </section>

      <InventaireImpotsPays pays={pays.code} langue="en" />

      <section id="textes" className="space-y-3">
        <h2 className="text-xl font-semibold">Reference texts</h2>
        <p className="text-sm text-muted-foreground">Titles are given in the language of the official text.</p>
        {codesDuPays(pays.code).map((c) => (
          <Link key={c.id} href={`/library/texts/${c.id}` as Route} className={LIEN_TEXTE}>
            Read and search the <span lang={c.langue}>{c.titre}</span> article by article
          </Link>
        ))}
        {textesPays.length ? <Texts textes={textesPays} /> : <p className="text-sm text-muted-foreground">No text referenced yet.</p>}
        {textesZone.length > 0 && (
          <>
            <h3 className="pt-2 font-medium">Texts shared across {pays.zone === "UEMOA" ? "WAEMU" : pays.zone}</h3>
            <Texts textes={textesZone} />
          </>
        )}
      </section>

      <EtatsVoisins pays={pays} langue="en" />
    </div>
  );
}
