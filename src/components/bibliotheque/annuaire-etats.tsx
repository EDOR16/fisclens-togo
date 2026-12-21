"use client";

import * as React from "react";
import Link from "next/link";
import type { Route } from "next";
import { Search } from "lucide-react";
import { DrapeauPays } from "@/components/ui/selecteur-pays";
import { BarreRubriques } from "@/components/bibliotheque/barre-textes";
import { ONGLET, PAGE_RUBRIQUE, RANGEE_ONGLETS, TITRE_PAGE } from "@/components/bibliotheque/elements";
import type { Langue } from "@/components/bibliotheque/navigation";

export type FicheEtat = {
  code: string;
  nom: string;
  zone: "UEMOA" | "CEMAC" | "HORS_ZONE";
  administration: string | null;
  tva: string;
  is: string;
  impots: number;
  taux: number;
  code_en_ligne: boolean;
};

const T = {
  fr: {
    racine: "/bibliotheque",
    titre: "La fiscalité des États de l'OHADA",
    intro:
      "Les dix-sept États de l'OHADA partagent le même droit comptable (SYSCOHADA), et ceux de l'UEMOA et de la CEMAC des directives fiscales et un code des douanes communs. Leurs codes des impôts gardent pourtant des taux, des assiettes et des minimums différents.",
    onglets: { UEMOA: "UEMOA", CEMAC: "CEMAC", HORS_ZONE: "Autres" },
    chercher: "Chercher un État (Bénin, Gabon, CI…)",
    tous: "Tous",
    zones: {
      UEMOA: ["UEMOA", "Union économique et monétaire ouest-africaine · franc CFA (XOF)"],
      CEMAC: ["CEMAC", "Communauté économique et monétaire de l'Afrique centrale · franc CFA (XAF)"],
      HORS_ZONE: ["Autres États OHADA", "Hors zones monétaires communes"],
    },
    tva: "TVA",
    is: "IS",
    impots: (n: number) => `${n} impôts`,
    taux: (n: number) => `${n} taux`,
    code: "Code en ligne",
    aucun: "Aucun État ne correspond à votre recherche.",
    chiffres: (e: number, c: number, i: number) => [
      [String(e), "États"],
      [String(c), "codes en ligne"],
      [String(i), "impôts inventoriés"],
    ],
  },
  en: {
    racine: "/library",
    titre: "Tax rules of the OHADA States",
    intro:
      "The seventeen OHADA States share the same accounting law (SYSCOHADA). WAEMU and CEMAC members also share tax directives and a common customs code. Their tax codes still differ in rates, bases and minimum taxes. Each country summary is written from the rules recorded in FiscLens and links to the official texts.",
    onglets: { UEMOA: "WAEMU", CEMAC: "CEMAC", HORS_ZONE: "Others" },
    chercher: "Find a State (Benin, Gabon, CI…)",
    tous: "All",
    zones: {
      UEMOA: ["WAEMU (UEMOA)", "West African Economic and Monetary Union · West African CFA franc (XOF)"],
      CEMAC: ["CEMAC", "Central African Economic and Monetary Community · Central African CFA franc (XAF)"],
      HORS_ZONE: ["Other OHADA States", "Outside both monetary unions, each with its own currency"],
    },
    tva: "VAT",
    is: "CIT",
    impots: (n: number) => `${n} taxes`,
    taux: (n: number) => `${n} rates`,
    code: "Code online",
    aucun: "No State matches your search.",
    chiffres: (e: number, c: number, i: number) => [
      [String(e), "States"],
      [String(c), "codes online"],
      [String(i), "taxes listed"],
    ],
  },
} as const;

const ZONES = ["UEMOA", "CEMAC", "HORS_ZONE"] as const;

function normaliser(s: string) {
  return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

function LigneEtat({ e, langue }: { e: FicheEtat; langue: Langue }) {
  const t = T[langue];
  const details = [e.code_en_ligne && t.code, e.impots > 0 && t.impots(e.impots), e.taux > 0 && t.taux(e.taux)].filter(Boolean).join(", ");
  return (
    <li className="relative flex items-center gap-3 rounded-xl border bg-card p-3 transition-colors focus-within:border-primary hover:border-primary">
      <DrapeauPays code={e.code} className="h-6 w-9 shrink-0 rounded-sm" />
      <div className="min-w-0 flex-1">
        <Link href={`${t.racine}/${e.code.toLowerCase()}` as Route} className="block font-medium leading-snug after:absolute after:inset-0 after:rounded-xl focus-visible:outline-none">
          {e.nom}
        </Link>
        {e.administration && <p className="hidden truncate text-xs text-muted-foreground sm:block">{e.administration}</p>}
        {details && <p className="text-xs text-muted-foreground">{details}</p>}
      </div>
      <dl className="flex shrink-0 gap-1.5 text-center">
        {[
          [t.tva, e.tva],
          [t.is, e.is],
        ].map(([l, v]) => (
          <div key={l} className="flex min-h-11 min-w-[3.4rem] flex-col justify-center rounded-lg bg-secondary px-1.5 py-1">
            <dt className="text-[11px] leading-tight text-muted-foreground">{l}</dt>
            <dd className="whitespace-nowrap text-sm font-semibold tabular-nums">{v}</dd>
          </div>
        ))}
      </dl>
    </li>
  );
}

export function AnnuaireEtats({ langue, etats }: { langue: Langue; etats: FicheEtat[] }) {
  const t = T[langue];
  const [q, setQ] = React.useState("");
  const [zone, setZone] = React.useState<(typeof ZONES)[number] | null>(null);
  const n = normaliser(q.trim());
  const filtres = etats.filter(
    (e) => (!zone || e.zone === zone) && (!n || normaliser(e.nom).includes(n) || e.code.toLowerCase() === n || normaliser(e.administration ?? "").includes(n)),
  );
  const chiffres = t.chiffres(
    etats.length,
    etats.filter((e) => e.code_en_ligne).length,
    etats.reduce((s, e) => s + e.impots, 0),
  );

  return (
    <div className={PAGE_RUBRIQUE}>
      <div className="space-y-1">
        <h1 className={TITRE_PAGE}>{t.titre}</h1>
        <p className="text-sm text-muted-foreground">{chiffres.map(([v, l]) => `${v} ${l}`).join(", ")}</p>
      </div>
      <div className={RANGEE_ONGLETS}>
        {[null, ...ZONES].map((z) => (
          <button key={z ?? "tous"} type="button" onClick={() => setZone(z)} aria-pressed={zone === z} className={ONGLET(zone === z)}>
            {z ? t.onglets[z] : t.tous} ({z ? etats.filter((e) => e.zone === z).length : etats.length})
          </button>
        ))}
      </div>
      <label className="flex max-w-3xl items-center gap-1 rounded-xl border bg-card p-1.5 pl-4 focus-within:border-primary focus-within:ring-1 focus-within:ring-primary">
        <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={t.chercher}
          aria-label={t.chercher}
          className="min-w-0 flex-1 bg-transparent px-2 py-2 text-base outline-none placeholder:text-muted-foreground"
        />
      </label>

      {filtres.length === 0 && <p className="text-sm text-muted-foreground">{t.aucun}</p>}
      {ZONES.map((z) => {
        const liste = filtres.filter((e) => e.zone === z).sort((a, b) => a.nom.localeCompare(b.nom, langue));
        if (liste.length === 0) return null;
        const [titre, texte] = t.zones[z];
        return (
          <section key={z} id={z.toLowerCase()} className="space-y-3">
            <div>
              <h2 className="text-xl font-semibold">{titre}</h2>
              <p className="text-sm text-muted-foreground">{texte}</p>
            </div>
            <ul className="grid gap-2 lg:grid-cols-2">
              {liste.map((e) => (
                <LigneEtat key={e.code} e={e} langue={langue} />
              ))}
            </ul>
          </section>
        );
      })}
      <p className="max-w-3xl pb-6 text-sm text-muted-foreground">{t.intro}</p>
      <BarreRubriques langue={langue} />
    </div>
  );
}
