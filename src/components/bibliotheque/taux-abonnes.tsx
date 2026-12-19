"use client";

import type { TauxReleve, TexteSource } from "@/lib/bibliotheque/taux-impots";
import { ContenuAbonnes } from "@/components/bibliotheque/acces-abonnes";

type Reponse = { taux: TauxReleve[]; sources: TexteSource[] };

const T = {
  fr: { titre: "Les taux et tarifs", avant: "Avant", modifie: "fixé par la", aValider: "À valider", question: "Point à confirmer", art: "art.", depuis: "en vigueur depuis le", aPartir: "applicable à partir du", jusquau: "applicable jusqu'au", sources: "Textes lus" },
  en: { titre: "Rates and tariffs", avant: "Previously", modifie: "set by the", aValider: "Not yet validated", question: "To be confirmed", art: "art.", depuis: "in force since", aPartir: "applies from", jusquau: "applies until", sources: "Texts read" },
} as const;

const dateFr = (iso: string) => iso.split("-").reverse().join("/");

export function TauxAbonnes({ code, langue, retour }: { code: string; langue: "fr" | "en"; retour: string }) {
  const t = T[langue];
  const aujourdhui = new Date().toISOString().slice(0, 10);
  return (
    <ContenuAbonnes<Reponse> endpoint={`/bibliotheque/pays/${code}/taux`} titre={t.titre} retour={retour} langue={langue}>
      {(data) => {
        const sources = Object.fromEntries(data.sources.map((s) => [s.id, s]));
        const impots = [...new Set(data.taux.map((x) => x.impot))];
        return (
          <div className="space-y-4">
            {impots.map((impot) => (
              <div key={impot} className="overflow-x-auto rounded-lg border">
                <p className="bg-muted/40 p-3 font-medium" lang="fr">
                  {impot}
                </p>
                <table className="w-full text-sm">
                  <tbody>
                    {data.taux
                      .filter((x) => x.impot === impot)
                      .map((x) => {
                        const s = sources[x.source];
                        return (
                          <tr key={`${x.source}-${x.objet}-${x.article}`} className="border-t align-top" lang="fr">
                            <td className="w-1/4 p-3 font-medium">{x.objet}</td>
                            <td className="p-3">
                              {x.valeur}
                              {x.remplace && (
                                <span className="block text-xs text-muted-foreground">
                                  {t.avant} : {x.remplace}
                                </span>
                              )}
                              {x.question && (
                                <span className="block text-xs text-amber-700 dark:text-amber-400">
                                  {t.question} : {x.question}
                                </span>
                              )}
                            </td>
                            <td className="w-1/4 p-3 text-xs text-muted-foreground">
                              {t.art} {x.article} ·{" "}
                              {s.url ? (
                                <a href={s.url} className="underline" target="_blank" rel="noreferrer">
                                  {s.titre}
                                </a>
                              ) : (
                                s.titre
                              )}
                              {x.modifiePar && (
                                <span className="block">
                                  {t.modifie} {x.modifiePar}
                                </span>
                              )}
                              {s.enVigueur && !x.modifiePar && (
                                <span className="block">
                                  {s.enVigueur > aujourdhui ? t.aPartir : t.depuis} {dateFr(s.enVigueur)}
                                </span>
                              )}
                              {x.jusquau && (
                                <span className="block">
                                  {t.jusquau} {dateFr(x.jusquau)}
                                </span>
                              )}
                              {!x.validePar && <span className="block">{t.aValider}</span>}
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              </div>
            ))}
          </div>
        );
      }}
    </ContenuAbonnes>
  );
}
