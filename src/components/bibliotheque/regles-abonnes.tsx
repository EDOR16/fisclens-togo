"use client";

import type { ReglesPays } from "@/lib/pays/regles-pays";
import { ContenuAbonnes } from "@/components/bibliotheque/acces-abonnes";
import { REPLI, TITRE_REPLI } from "@/components/bibliotheque/elements";

const dateFr = (iso: string) => iso.split("-").reverse().join("/");

export function ReglesAbonnes({ code }: { code: string }) {
  return (
    <ContenuAbonnes<ReglesPays>
      endpoint={`/bibliotheque/pays/${code}/regles`}
      titre="Le détail des règles"
      retour={`/bibliotheque/${code.toLowerCase()}`}
    >
      {(data) => (
        <div className="space-y-2">
          {data.categories.map((c) => (
            <details key={c.code} className={REPLI}>
              <summary className={TITRE_REPLI}>
                <span className="min-w-0 flex-1">{c.libelle}</span>
                <span className="text-sm font-normal tabular-nums text-muted-foreground">{c.lignes.length}</span>
              </summary>
              <ul className="divide-y border-t">
                {c.lignes.map((l) => (
                  <li key={`${l.cle}-${l.debut}`} className="grid gap-1 p-3 text-sm sm:grid-cols-[1fr_1.3fr_1fr] sm:gap-4">
                    <p className="text-muted-foreground sm:text-foreground">{l.libelle}</p>
                    <p className="font-semibold">{l.valeur}</p>
                    <div className="text-xs text-muted-foreground">
                      {l.reference}
                      <span className="block">
                        {l.aVenir ? "à partir du " : "depuis le "}
                        {dateFr(l.debut)}
                      </span>
                      {!l.validePar && <span className="block">À valider</span>}
                    </div>
                  </li>
                ))}
              </ul>
            </details>
          ))}
        </div>
      )}
    </ContenuAbonnes>
  );
}
