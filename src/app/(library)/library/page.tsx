import { AnnuaireEtats } from "@/components/bibliotheque/annuaire-etats";
import { fichesEtats } from "@/lib/bibliotheque/fiches-etats";

export const revalidate = 86400;

export default function LibraryPage() {
  const date = new Date().toISOString().slice(0, 10);
  return (
    <div className="space-y-8">
      <section className="space-y-4 pt-2">
        <p className="text-xs font-medium uppercase tracking-[0.18em] text-primary">OHADA tax library</p>
        <h1 className="max-w-3xl font-display text-4xl font-semibold leading-tight md:text-5xl">
          Tax rules of the OHADA States, side by side
        </h1>
        <p className="max-w-2xl text-lg leading-relaxed text-muted-foreground">
          The seventeen OHADA States share the same accounting law (SYSCOHADA). WAEMU and CEMAC members also share tax
          directives and a common customs code. Their tax codes still differ in rates, bases and minimum taxes. Each
          country summary below is written from the rules recorded in FiscLens and links to the official texts.
        </p>
      </section>
      <AnnuaireEtats langue="en" etats={fichesEtats("en", date)} />
    </div>
  );
}
