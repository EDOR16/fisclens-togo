"use client";

import * as React from "react";
import type { TauxReleve, TexteSource } from "@/lib/bibliotheque/taux-impots";
import { ContenuAbonnes } from "@/components/bibliotheque/acces-abonnes";
import { REPLI, TITRE_REPLI } from "@/components/bibliotheque/elements";

type Reponse = { taux: TauxReleve[]; sources: TexteSource[] };

const T = {
  fr: { titre: "Les taux et tarifs", avant: "Avant", modifie: "fixé par la", aValider: "À valider", question: "Point à confirmer", art: "art.", depuis: "en vigueur depuis le", aPartir: "applicable à partir du", jusquau: "applicable jusqu'au", chercher: "Chercher un taux (dividendes, loyers…)", aucun: "Aucun taux ne correspond." },
  en: { titre: "Rates and tariffs", avant: "Previously", modifie: "set by the", aValider: "Not yet validated", question: "To be confirmed", art: "art.", depuis: "in force since", aPartir: "applies from", jusquau: "applies until", chercher: "Find a rate (French word)", aucun: "No rate matches." },
} as const;

const dateFr = (iso: string) => iso.split("-").reverse().join("/");

const normaliser = (x: string) => x.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

function ListeTaux({ data, langue }: { data: Reponse; langue: "fr" | "en" }) {
  const t = T[langue];
  const [q, setQ] = React.useState("");
  const aujourdhui = new Date().toISOString().slice(0, 10);
  const sources = Object.fromEntries(data.sources.map((s) => [s.id, s]));
  const n = normaliser(q.trim());
  const taux = n ? data.taux.filter((x) => normaliser(`${x.impot} ${x.objet}`).includes(n)) : data.taux;
  const impots = [...new Set(taux.map((x) => x.impot))];
  return (
    <div className="space-y-2">
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder={t.chercher}
        aria-label={t.chercher}
        className="w-full max-w-3xl rounded-xl border bg-card px-4 py-3 text-base outline-none placeholder:text-muted-foreground focus:border-primary focus:ring-1 focus:ring-primary"
      />
      {impots.length === 0 && <p className="text-sm text-muted-foreground">{t.aucun}</p>}
      {impots.map((impot) => {
        const lignes = taux.filter((x) => x.impot === impot);
        return (
          // La clé change avec la recherche : les groupes trouvés s'ouvrent d'eux-mêmes.
          <details key={`${impot}-${n ? "ouvert" : ""}`} open={n !== ""} className={REPLI} lang="fr">
            <summary className={TITRE_REPLI}>
              <span className="min-w-0 flex-1">{impot}</span>
              <span className="text-sm font-normal tabular-nums text-muted-foreground">{lignes.length}</span>
            </summary>
            <ul className="divide-y border-t">
              {lignes.map((x) => {
                const s = sources[x.source];
                return (
                  <li key={`${x.source}-${x.objet}-${x.article}`} className="grid gap-1 p-3 text-sm sm:grid-cols-[1fr_1.3fr_1fr] sm:gap-4">
                    <p className="text-muted-foreground sm:text-foreground">{x.objet}</p>
                    <div>
                      <p className="font-semibold">{x.valeur}</p>
                      {x.remplace && (
                        <p className="text-xs text-muted-foreground">
                          {t.avant} : {x.remplace}
                        </p>
                      )}
                      {x.question && (
                        <p className="text-xs text-warning">
                          {t.question} : {x.question}
                        </p>
                      )}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {t.art} {x.article},{" "}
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
                    </div>
                  </li>
                );
              })}
            </ul>
          </details>
        );
      })}
    </div>
  );
}

export function TauxAbonnes({ code, langue, retour }: { code: string; langue: "fr" | "en"; retour: string }) {
  return (
    <ContenuAbonnes<Reponse> endpoint={`/bibliotheque/pays/${code}/taux`} titre={T[langue].titre} retour={retour} langue={langue}>
      {(data) => <ListeTaux data={data} langue={langue} />}
    </ContenuAbonnes>
  );
}
