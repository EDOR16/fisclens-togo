"use client";

import type { ResultatRecherche } from "@/lib/bibliotheque/textes-articles";
import { ContenuAbonnes } from "@/components/bibliotheque/acces-abonnes";
import { BASE_TEXTES, ResultatsTextes } from "@/components/bibliotheque/resultats-textes";

export function RechercheTextesAbonnes({
  q,
  codes,
  total,
  apercu,
  nomsPays,
  langue = "fr",
}: {
  q: string;
  codes: string[];
  total: number;
  apercu: ResultatRecherche[];
  nomsPays: Record<string, string>;
  langue?: "fr" | "en";
}) {
  const en = langue === "en";
  const qs = new URLSearchParams({ q, complet: "1" });
  if (codes.length) qs.set("codes", codes.join(","));
  const retour = new URLSearchParams({ q });
  if (codes.length === 1) retour.set("code", codes[0]);
  else if (codes[0]?.includes("-douane")) retour.set("famille", "douanes");
  else if (codes[0]?.includes("-annexe")) retour.set("famille", "annexes");
  return (
    <ContenuAbonnes<{ total: number; resultats: ResultatRecherche[] }>
      endpoint={`/bibliotheque/textes/recherche?${qs.toString()}`}
      titre={en ? `All ${total.toLocaleString("en-GB")} matching articles` : `Les ${total.toLocaleString("fr-FR")} articles trouvés`}
      retour={`${BASE_TEXTES[langue]}?${retour.toString()}`}
      apercu={<ResultatsTextes resultats={apercu} langue={langue} nomsPays={nomsPays} />}
      langue={langue}
    >
      {(data) => (
        <div className="space-y-2">
          {data.total > data.resultats.length && (
            <p className="text-sm text-muted-foreground">
              {en ? `${data.resultats.length} best matches shown: narrow the search.` : `Les ${data.resultats.length} meilleurs résultats sont affichés : précisez la recherche.`}
            </p>
          )}
          <ResultatsTextes resultats={data.resultats} langue={langue} nomsPays={nomsPays} />
        </div>
      )}
    </ContenuAbonnes>
  );
}
