"use client";

import type { Comparaison } from "@/lib/bibliotheque/comparateur";
import { ContenuAbonnes } from "@/components/bibliotheque/acces-abonnes";
import { TableauComparaison } from "@/components/bibliotheque/tableau-comparaison";

export function ComparaisonAbonnes({ theme, pays, titre, langue = "fr" }: { theme: string; pays: string[]; titre: string; langue?: "fr" | "en" }) {
  const qs = new URLSearchParams({ theme });
  if (pays.length) qs.set("pays", pays.join(","));
  return (
    <ContenuAbonnes<Comparaison>
      endpoint={`/bibliotheque/comparer?${qs.toString()}`}
      titre={langue === "en" ? `The “${titre}” comparison` : `La comparaison « ${titre} »`}
      retour={`${langue === "en" ? "/library/compare" : "/bibliotheque/comparer"}?${qs.toString()}`}
      langue={langue}
    >
      {(data) => <TableauComparaison data={data} langue={langue} />}
    </ContenuAbonnes>
  );
}
