import Link from "next/link";
import type { Route } from "next";
import { PAYS_OHADA, type Pays } from "@/lib/pays/registre";
import { PARAMETRES_BIBLIOTHEQUE } from "@/lib/bibliotheque/regles-hors-zone";
import { NOMS_ANGLAIS } from "@/lib/bibliotheque/synthese";
import { DrapeauPays } from "@/components/ui/selecteur-pays";

export const revalidate = 86400;

function rate(pays: string, cle: "TVA_TAUX_NORMAL" | "IS_TAUX", date: string): string {
  const p = PARAMETRES_BIBLIOTHEQUE.find((x) => x.pays === pays && x.cle === cle && x.debut <= date && (x.fin === null || x.fin >= date));
  return p && typeof p.valeur === "number" ? `${(p.valeur * 100).toLocaleString("en-GB", { maximumFractionDigits: 2 })}%` : "n/a";
}

const nameEn = (p: Pays) => NOMS_ANGLAIS[p.code] ?? p.nom;

export default function LibraryPage() {
  const date = new Date().toISOString().slice(0, 10);
  const groups: Array<{ title: string; text: string; pays: Pays[] }> = [
    { title: "WAEMU (UEMOA)", text: "West African Economic and Monetary Union · West African CFA franc (XOF)", pays: PAYS_OHADA.filter((p) => p.zone === "UEMOA") },
    { title: "CEMAC", text: "Central African Economic and Monetary Community · Central African CFA franc (XAF)", pays: PAYS_OHADA.filter((p) => p.zone === "CEMAC") },
    { title: "Other OHADA States", text: "Outside both monetary unions, each with its own currency", pays: PAYS_OHADA.filter((p) => p.zone === "HORS_ZONE") },
  ];
  return (
    <div className="space-y-10">
      <section className="space-y-3">
        <h1 className="text-3xl font-semibold">Tax rules of the OHADA States, side by side</h1>
        <p className="max-w-3xl text-muted-foreground">
          The seventeen OHADA States share the same accounting law (SYSCOHADA). WAEMU and CEMAC members also share tax
          directives and a common customs code. Their tax codes still differ in rates, bases and minimum taxes. Each
          country summary below is written from the rules recorded in FiscLens and links to the official texts.
        </p>
      </section>
      {groups.map((g) => (
        <section key={g.title} className="space-y-3">
          <div>
            <h2 className="text-xl font-semibold">{g.title}</h2>
            <p className="text-sm text-muted-foreground">{g.text}</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[...g.pays]
              .sort((a, b) => nameEn(a).localeCompare(nameEn(b), "en"))
              .map((p) => (
                <Link key={p.code} href={`/library/${p.code.toLowerCase()}` as Route}>
                  <div className="h-full rounded-lg border p-4 transition hover:border-primary hover:shadow-sm">
                    <p className="flex items-center gap-2 font-semibold">
                      <DrapeauPays code={p.code} className="h-4 w-6 rounded-sm" />
                      {nameEn(p)}
                    </p>
                    <p className="mt-3 text-sm">
                      VAT {rate(p.code, "TVA_TAUX_NORMAL", date)} · CIT {rate(p.code, "IS_TAUX", date)}
                    </p>
                  </div>
                </Link>
              ))}
          </div>
        </section>
      ))}
    </div>
  );
}
