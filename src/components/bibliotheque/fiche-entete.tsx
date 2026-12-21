import Link from "next/link";
import type { Route } from "next";
import { ArrowLeft, ChevronLeft, ChevronRight } from "lucide-react";
import { PAYS_OHADA, type Pays } from "@/lib/pays/registre";
import { NOMS_ANGLAIS } from "@/lib/bibliotheque/noms-anglais";
import { DrapeauPays } from "@/components/ui/selecteur-pays";
import { SommaireFiche, type Langue } from "@/components/bibliotheque/navigation";
import { SelecteurFiche } from "@/components/bibliotheque/choix";
import { TITRE_PAGE } from "@/components/bibliotheque/elements";

const RACINE: Record<Langue, string> = { fr: "/bibliotheque", en: "/library" };
const nom = (p: Pays, l: Langue) => (l === "en" ? NOMS_ANGLAIS[p.code] ?? p.nom : p.nom);
const libelleZone = (p: Pays, l: Langue) =>
  p.zone === "HORS_ZONE" ? (l === "fr" ? "Autres États OHADA" : "Other OHADA States") : p.zone === "UEMOA" && l === "en" ? "WAEMU" : p.zone;

/** En-tête d'une fiche pays : retour, drapeau, nom, changement d'État, sommaire collant. */
export function EnTeteFiche({ pays, langue, sousTitre, sections }: { pays: Pays; langue: Langue; sousTitre: string; sections: Array<{ id: string; label: string }> }) {
  const fr = langue === "fr";
  const tri = [...PAYS_OHADA].sort((a, b) => nom(a, langue).localeCompare(nom(b, langue), langue));
  return (
    <>
      <div className="space-y-3">
        <Link href={RACINE[langue] as Route} className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-primary">
          <ArrowLeft className="h-4 w-4" /> {fr ? "Tous les États" : "All States"}
        </Link>
        <div className="flex items-center gap-3">
          <DrapeauPays code={pays.code} className="h-6 w-9 shrink-0 rounded-sm" />
          <h1 className={`min-w-0 flex-1 ${TITRE_PAGE}`}>{nom(pays, langue)}</h1>
          <SelecteurFiche
            langue={langue}
            titre={fr ? "Choisir un État" : "Choose a State"}
            filtrer={fr ? "Nom de l'État" : "Name of the State"}
            choisi={pays.code}
            groupes={(["UEMOA", "CEMAC", "HORS_ZONE"] as const).map((z) => {
              const membres = tri.filter((p) => p.zone === z);
              return { titre: libelleZone(membres[0], langue), options: membres.map((p) => ({ id: p.code, href: `${RACINE[langue]}/${p.code.toLowerCase()}`, label: nom(p, langue), pays: p.code })) };
            })}
          />
        </div>
        <p className="text-sm text-muted-foreground">{sousTitre}</p>
      </div>
      <SommaireFiche sections={sections} />
    </>
  );
}

/** État précédent et suivant, dans l'ordre alphabétique, toujours en bas de l'écran. */
export function EtatsVoisins({ pays, langue }: { pays: Pays; langue: Langue }) {
  const fr = langue === "fr";
  const tri = [...PAYS_OHADA].sort((a, b) => nom(a, langue).localeCompare(nom(b, langue), langue));
  const i = tri.findIndex((p) => p.code === pays.code);
  const voisins = [
    { p: tri[(i - 1 + tri.length) % tri.length], libelle: fr ? "État précédent" : "Previous State", avant: true },
    { p: tri[(i + 1) % tri.length], libelle: fr ? "État suivant" : "Next State", avant: false },
  ];
  return (
    <nav aria-label={fr ? "Autres États" : "Other States"} className="sticky bottom-0 z-20 -mx-4 !mb-[-2rem] !mt-auto grid grid-cols-2 gap-2 border-t bg-background px-4 pb-[calc(0.5rem+env(safe-area-inset-bottom))] pt-2">
      {voisins.map(({ p, libelle, avant }) => (
        <Link
          key={libelle}
          href={`${RACINE[langue]}/${p.code.toLowerCase()}` as Route}
          aria-label={`${libelle}${fr ? " : " : ": "}${nom(p, langue)}`}
          className={`flex min-h-12 min-w-0 items-center gap-2 rounded-lg bg-secondary px-3 py-1.5 text-sm hover:bg-accent ${avant ? "" : "flex-row-reverse text-right"}`}
        >
          {avant ? <ChevronLeft className="h-4 w-4 shrink-0" /> : <ChevronRight className="h-4 w-4 shrink-0" />}
          <DrapeauPays code={p.code} className="h-4 w-6 shrink-0 rounded-sm" />
          <span className="min-w-0 flex-1 truncate font-medium">{nom(p, langue)}</span>
        </Link>
      ))}
    </nav>
  );
}
