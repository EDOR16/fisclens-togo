import Link from "next/link";
import type { Route } from "next";
import { PAYS_OHADA, type Pays } from "@/lib/pays/registre";
import { PARAMETRES_BIBLIOTHEQUE } from "@/lib/bibliotheque/regles-hors-zone";
import { DrapeauPays } from "@/components/ui/selecteur-pays";

export const revalidate = 86400;

function taux(pays: string, cle: "TVA_TAUX_NORMAL" | "IS_TAUX", date: string): string {
  const p = PARAMETRES_BIBLIOTHEQUE.find((x) => x.pays === pays && x.cle === cle && x.debut <= date && (x.fin === null || x.fin >= date));
  return p && typeof p.valeur === "number" ? `${(p.valeur * 100).toLocaleString("fr-FR", { maximumFractionDigits: 2 })} %` : "—";
}

function CartePays({ p, date }: { p: Pays; date: string }) {
  return (
    <Link href={`/bibliotheque/${p.code.toLowerCase()}` as Route}>
      <div className="h-full rounded-lg border p-4 transition hover:border-primary hover:shadow-sm">
        <p className="flex items-center gap-2 font-semibold">
          <DrapeauPays code={p.code} className="h-4 w-6 rounded-sm" />
          {p.nom}
        </p>
        <p className="mt-1 text-xs text-muted-foreground">{p.administrationFiscale ?? `Monnaie ${p.monnaie}`}</p>
        <p className="mt-3 text-sm">
          TVA {taux(p.code, "TVA_TAUX_NORMAL", date)} · IS {taux(p.code, "IS_TAUX", date)}
        </p>
      </div>
    </Link>
  );
}

export default function BibliothequePage() {
  const date = new Date().toISOString().slice(0, 10);
  const groupes: Array<{ titre: string; texte: string; pays: Pays[] }> = [
    { titre: "UEMOA", texte: "Union économique et monétaire ouest-africaine · franc CFA (XOF)", pays: PAYS_OHADA.filter((p) => p.zone === "UEMOA") },
    { titre: "CEMAC", texte: "Communauté économique et monétaire de l'Afrique centrale · franc CFA (XAF)", pays: PAYS_OHADA.filter((p) => p.zone === "CEMAC") },
    { titre: "Autres États OHADA", texte: "Hors zones monétaires communes", pays: PAYS_OHADA.filter((p) => p.zone === "HORS_ZONE") },
  ];
  return (
    <div className="space-y-10">
      <section className="space-y-3">
        <h1 className="text-3xl font-semibold">La fiscalité des États de l&apos;OHADA, côte à côte</h1>
        <p className="max-w-3xl text-muted-foreground">
          Les dix-sept États de l&apos;OHADA partagent le même droit comptable (SYSCOHADA), et ceux de l&apos;UEMOA et de la
          CEMAC des directives fiscales et un code des douanes communs. Leurs codes des impôts gardent pourtant des taux,
          des assiettes et des minimums différents. Consultez la fiche de chaque État, ses textes officiels, et comparez.
        </p>
        <Link href="/bibliotheque/comparer" className="inline-block rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground">
          Comparer les États
        </Link>
      </section>
      {groupes.map((g) => (
        <section key={g.titre} className="space-y-3">
          <div>
            <h2 className="text-xl font-semibold">{g.titre}</h2>
            <p className="text-sm text-muted-foreground">{g.texte}</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[...g.pays].sort((a, b) => a.nom.localeCompare(b.nom, "fr")).map((p) => (
              <CartePays key={p.code} p={p} date={date} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
