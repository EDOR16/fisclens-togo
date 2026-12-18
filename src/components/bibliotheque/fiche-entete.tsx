import Link from "next/link";
import type { Route } from "next";
import { ArrowLeft, ArrowRight, Languages } from "lucide-react";
import { PAYS_OHADA, type Pays } from "@/lib/pays/registre";
import { NOMS_ANGLAIS } from "@/lib/bibliotheque/noms-anglais";
import { DrapeauPays } from "@/components/ui/selecteur-pays";
import { FilAriane, SommaireFiche, type Langue } from "@/components/bibliotheque/navigation";

const RACINE: Record<Langue, string> = { fr: "/bibliotheque", en: "/library" };
const nom = (p: Pays, l: Langue) => (l === "en" ? NOMS_ANGLAIS[p.code] ?? p.nom : p.nom);
const libelleZone = (p: Pays, l: Langue) =>
  p.zone === "HORS_ZONE" ? (l === "fr" ? "Autres États OHADA" : "Other OHADA States") : p.zone === "UEMOA" && l === "en" ? "WAEMU" : p.zone;

/** En-tête d'une fiche pays : fil d'Ariane, drapeau, titre, langue, sommaire collant. */
export function EnTeteFiche({
  pays,
  langue,
  sousTitre,
  sections,
}: {
  pays: Pays;
  langue: Langue;
  sousTitre: string;
  sections: Array<{ id: string; label: string }>;
}) {
  const autre: Langue = langue === "fr" ? "en" : "fr";
  return (
    <>
      <div className="space-y-4">
        <FilAriane langue={langue} etapes={[{ label: libelleZone(pays, langue), href: `${RACINE[langue]}#${pays.zone.toLowerCase()}` }, { label: nom(pays, langue) }]} />
        <div className="flex flex-wrap items-center gap-4">
          <DrapeauPays code={pays.code} className="h-10 w-[3.75rem] rounded-md shadow-md" />
          <div className="min-w-0 flex-1">
            <h1 className="font-display text-4xl font-semibold leading-tight">{nom(pays, langue)}</h1>
            <p className="text-muted-foreground">{sousTitre}</p>
          </div>
          <Link
            href={`${RACINE[autre]}/${pays.code.toLowerCase()}` as Route}
            hrefLang={autre}
            className="inline-flex items-center gap-1.5 rounded-full border border-foreground/10 px-3 py-1.5 text-sm text-foreground/80 transition hover:border-primary/40 hover:text-foreground"
          >
            <Languages className="h-4 w-4" /> {langue === "fr" ? "English summary" : "Full sheet in French"}
          </Link>
        </div>
      </div>
      <SommaireFiche sections={sections} />
    </>
  );
}

/** Liens vers l'État précédent et suivant, dans l'ordre alphabétique. */
export function EtatsVoisins({ pays, langue }: { pays: Pays; langue: Langue }) {
  const tri = [...PAYS_OHADA].sort((a, b) => nom(a, langue).localeCompare(nom(b, langue), langue));
  const i = tri.findIndex((p) => p.code === pays.code);
  const prec = tri[(i - 1 + tri.length) % tri.length];
  const suiv = tri[(i + 1) % tri.length];
  const carte = (p: Pays, sens: "prec" | "suiv") => (
    <Link
      href={`${RACINE[langue]}/${p.code.toLowerCase()}` as Route}
      className={`group flex items-center gap-3 rounded-xl border border-foreground/10 p-4 transition hover:border-primary/40 hover:bg-primary/[0.04] ${sens === "suiv" ? "justify-end text-right" : ""}`}
    >
      {sens === "prec" && <ArrowLeft className="h-4 w-4 text-muted-foreground transition group-hover:-translate-x-0.5 group-hover:text-primary" />}
      <span>
        <span className="block text-xs text-muted-foreground">
          {sens === "prec" ? (langue === "fr" ? "État précédent" : "Previous State") : langue === "fr" ? "État suivant" : "Next State"}
        </span>
        <span className="flex items-center gap-2 font-medium">
          <DrapeauPays code={p.code} className="h-3.5 w-5" /> {nom(p, langue)}
        </span>
      </span>
      {sens === "suiv" && <ArrowRight className="h-4 w-4 text-muted-foreground transition group-hover:translate-x-0.5 group-hover:text-primary" />}
    </Link>
  );
  return (
    <nav className="grid gap-3 border-t border-foreground/10 pt-6 sm:grid-cols-2" aria-label={langue === "fr" ? "Autres États" : "Other States"}>
      {carte(prec, "prec")}
      {carte(suiv, "suiv")}
    </nav>
  );
}
