"use client";

import * as React from "react";
import Link from "next/link";
import type { Route } from "next";
import { ArrowRight, ArrowUpRight, BookText, Columns3, Landmark, Search, Ship } from "lucide-react";
import { DrapeauPays } from "@/components/ui/selecteur-pays";
import { cn } from "@/lib/utils";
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
    chercher: "Chercher un État (Bénin, Gabon, CI…)",
    tous: "Tous",
    zones: {
      UEMOA: ["UEMOA", "Union économique et monétaire ouest-africaine · franc CFA (XOF)"],
      CEMAC: ["CEMAC", "Communauté économique et monétaire de l'Afrique centrale · franc CFA (XAF)"],
      HORS_ZONE: ["Autres États OHADA", "Hors zones monétaires communes"],
    },
    tva: "TVA",
    is: "IS",
    impots: (n: number) => `${n} impôts inventoriés`,
    taux: (n: number) => `${n} taux relevés`,
    code: "Code en ligne",
    aucun: "Aucun État ne correspond à votre recherche.",
    raccourcis: [
      { seg: "comparer", titre: "Comparer", texte: "Taux et règles de plusieurs États, côte à côte", Icone: Columns3 },
      { seg: "impots", titre: "Impôts", texte: "Tous les impôts de chaque code, par famille", Icone: Landmark },
      { seg: "textes", titre: "Textes", texte: "Codes des impôts article par article, avec recherche", Icone: BookText },
      { seg: "douane", titre: "Douane", texte: "Tarif extérieur commun UEMOA et CEMAC", Icone: Ship },
    ],
    chiffres: (e: number, c: number, i: number) => [
      [String(e), "États"],
      [String(c), "codes en ligne"],
      [String(i), "impôts inventoriés"],
    ],
  },
  en: {
    racine: "/library",
    chercher: "Find a State (Benin, Gabon, CI…)",
    tous: "All",
    zones: {
      UEMOA: ["WAEMU (UEMOA)", "West African Economic and Monetary Union · West African CFA franc (XOF)"],
      CEMAC: ["CEMAC", "Central African Economic and Monetary Community · Central African CFA franc (XAF)"],
      HORS_ZONE: ["Other OHADA States", "Outside both monetary unions, each with its own currency"],
    },
    tva: "VAT",
    is: "CIT",
    impots: (n: number) => `${n} taxes listed`,
    taux: (n: number) => `${n} rates recorded`,
    code: "Code online",
    aucun: "No State matches your search.",
    raccourcis: [
      { seg: "compare", titre: "Compare", texte: "Rates and rules of several States, side by side", Icone: Columns3 },
      { seg: "taxes", titre: "Taxes", texte: "Every tax of each code, by family", Icone: Landmark },
      { seg: "texts", titre: "Texts", texte: "Tax codes article by article, with search", Icone: BookText },
      { seg: "customs", titre: "Customs", texte: "WAEMU and CEMAC common external tariff", Icone: Ship },
    ],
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

function Carte({ e, langue }: { e: FicheEtat; langue: Langue }) {
  const t = T[langue];
  return (
    <Link
      href={`${t.racine}/${e.code.toLowerCase()}` as Route}
      className="group relative flex h-full flex-col rounded-xl border border-foreground/10 bg-card/60 p-4 transition duration-200 hover:-translate-y-0.5 hover:border-primary/50 hover:bg-card hover:shadow-lg hover:shadow-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
    >
      <div className="flex items-start gap-3">
        <DrapeauPays code={e.code} className="mt-0.5 h-5 w-[1.9rem]" />
        <div className="min-w-0 flex-1">
          <p className="font-semibold leading-tight">{e.nom}</p>
          {e.administration && <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{e.administration}</p>}
        </div>
        <ArrowUpRight className="h-4 w-4 shrink-0 text-muted-foreground opacity-0 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-primary group-hover:opacity-100" />
      </div>
      <div className="mt-4 grid grid-cols-2 gap-2">
        {[
          [t.tva, e.tva],
          [t.is, e.is],
        ].map(([l, v]) => (
          <div key={l} className="rounded-lg bg-foreground/[0.04] px-2.5 py-1.5">
            <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{l}</p>
            <p className="font-display text-lg font-semibold tabular-nums">{v}</p>
          </div>
        ))}
      </div>
      <div className="mt-auto flex flex-wrap gap-1.5 pt-3 text-[11px]">
        {e.code_en_ligne && <span className="rounded-full bg-primary/10 px-2 py-0.5 text-primary">{t.code}</span>}
        {e.impots > 0 && <span className="rounded-full border border-foreground/10 px-2 py-0.5 text-muted-foreground">{t.impots(e.impots)}</span>}
        {e.taux > 0 && <span className="rounded-full border border-foreground/10 px-2 py-0.5 text-muted-foreground">{t.taux(e.taux)}</span>}
      </div>
    </Link>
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
    <div className="space-y-10">
      <div className="flex flex-wrap gap-x-8 gap-y-2">
        {chiffres.map(([v, l]) => (
          <p key={l} className="text-sm text-muted-foreground">
            <span className="font-display text-2xl font-semibold text-foreground">{v}</span> {l}
          </p>
        ))}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {t.raccourcis.map(({ seg, titre, texte, Icone }) => (
          <Link
            key={seg}
            href={`${t.racine}/${seg}` as Route}
            className="group flex items-start gap-3 rounded-xl border border-foreground/10 p-4 transition hover:border-primary/40 hover:bg-primary/[0.04]"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary transition group-hover:bg-primary group-hover:text-primary-foreground">
              <Icone className="h-4 w-4" />
            </span>
            <span>
              <span className="flex items-center gap-1 font-medium">
                {titre} <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" />
              </span>
              <span className="text-xs text-muted-foreground">{texte}</span>
            </span>
          </Link>
        ))}
      </div>

      <div className="sticky top-[57px] z-30 -mx-4 flex flex-wrap items-center gap-2 border-b border-foreground/10 bg-background/85 px-4 py-3 backdrop-blur">
        <label className="relative min-w-[14rem] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t.chercher}
            aria-label={t.chercher}
            className="w-full rounded-full border border-foreground/10 bg-card/70 py-2 pl-9 pr-4 text-sm outline-none transition focus:border-primary/50 focus:ring-2 focus:ring-primary/20"
          />
        </label>
        <div className="flex gap-1">
          {[null, ...ZONES].map((z) => (
            <button
              key={z ?? "tous"}
              type="button"
              onClick={() => setZone(z)}
              aria-pressed={zone === z}
              className={cn(
                "rounded-full px-3 py-1.5 text-sm transition-colors",
                zone === z ? "bg-foreground text-background" : "text-foreground/70 hover:bg-foreground/5",
              )}
            >
              {z ? (z === "HORS_ZONE" ? "OHADA" : z) : t.tous}
            </button>
          ))}
        </div>
      </div>

      {filtres.length === 0 && <p className="text-sm text-muted-foreground">{t.aucun}</p>}
      {ZONES.map((z) => {
        const liste = filtres.filter((e) => e.zone === z).sort((a, b) => a.nom.localeCompare(b.nom, langue));
        if (liste.length === 0) return null;
        const [titre, texte] = t.zones[z];
        return (
          <section key={z} id={z.toLowerCase()} className="space-y-4">
            <div className="flex items-end justify-between gap-4 border-b border-foreground/10 pb-2">
              <div>
                <h2 className="font-display text-2xl font-semibold">{titre}</h2>
                <p className="text-sm text-muted-foreground">{texte}</p>
              </div>
              <span className="text-sm tabular-nums text-muted-foreground">{liste.length}</span>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {liste.map((e) => (
                <Carte key={e.code} e={e} langue={langue} />
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
