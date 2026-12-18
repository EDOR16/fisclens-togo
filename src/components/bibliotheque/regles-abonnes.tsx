"use client";

import type { ReglesPays } from "@/lib/pays/regles-pays";
import { ContenuAbonnes } from "@/components/bibliotheque/acces-abonnes";

const dateFr = (iso: string) => iso.split("-").reverse().join("/");

export function ReglesAbonnes({ code }: { code: string }) {
  return (
    <ContenuAbonnes<ReglesPays>
      endpoint={`/bibliotheque/pays/${code}/regles`}
      titre="Le détail des règles"
      retour={`/bibliotheque/${code.toLowerCase()}`}
    >
      {(data) => (
        <div className="space-y-4">
          {data.categories.map((c) => (
            <div key={c.code} className="overflow-x-auto rounded-lg border">
              <p className="bg-muted/40 p-3 font-medium">{c.libelle}</p>
              <table className="w-full text-sm">
                <tbody>
                  {c.lignes.map((l) => (
                    <tr key={`${l.cle}-${l.debut}`} className="border-t align-top">
                      <td className="p-3 font-medium">{l.libelle}</td>
                      <td className="p-3">{l.valeur}</td>
                      <td className="whitespace-nowrap p-3 text-xs">
                        {l.aVenir ? "à partir du " : "depuis le "}
                        {dateFr(l.debut)}
                      </td>
                      <td className="p-3 text-xs text-muted-foreground">
                        {l.reference}
                        {!l.validePar && <span className="block">À valider</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
        </div>
      )}
    </ContenuAbonnes>
  );
}
