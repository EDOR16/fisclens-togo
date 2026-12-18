"use client";

import type { LigneTarif } from "@/lib/bibliotheque/douane";
import { ContenuAbonnes } from "@/components/bibliotheque/acces-abonnes";
import { TableauTarif } from "@/components/bibliotheque/tableau-tarif";

export function TarifAbonnes({ q, total, apercu, langue = "fr" }: { q: string; total: number; apercu: LigneTarif[]; langue?: "fr" | "en" }) {
  const qs = new URLSearchParams({ q, complet: "1" });
  const en = langue === "en";
  return (
    <ContenuAbonnes<{ total: number; lignes: LigneTarif[] }>
      endpoint={`/bibliotheque/douane/tarif?${qs.toString()}`}
      titre={en ? `All ${total.toLocaleString("en-GB")} lines found` : `Les ${total.toLocaleString("fr-FR")} lignes trouvées`}
      retour={`${en ? "/library/customs" : "/bibliotheque/douane"}?q=${encodeURIComponent(q)}`}
      apercu={<TableauTarif lignes={apercu} langue={langue} />}
      langue={langue}
    >
      {(data) => (
        <div className="space-y-2">
          <p className="text-sm text-muted-foreground">
            {en
              ? `${data.total.toLocaleString("en-GB")} lines${data.total > data.lignes.length ? `, ${data.lignes.length} shown: narrow the search` : ""}.`
              : `${data.total.toLocaleString("fr-FR")} lignes${data.total > data.lignes.length ? `, ${data.lignes.length} affichées : précisez la recherche` : ""}.`}
          </p>
          <TableauTarif lignes={data.lignes} langue={langue} />
        </div>
      )}
    </ContenuAbonnes>
  );
}
