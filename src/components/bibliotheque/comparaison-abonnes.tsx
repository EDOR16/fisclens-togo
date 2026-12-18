"use client";

import type { Comparaison } from "@/lib/bibliotheque/comparateur";
import { ContenuAbonnes } from "@/components/bibliotheque/acces-abonnes";
import { TableauComparaison } from "@/components/bibliotheque/tableau-comparaison";

export function ComparaisonAbonnes({ theme, pays, titre }: { theme: string; pays: string[]; titre: string }) {
  const qs = new URLSearchParams({ theme });
  if (pays.length) qs.set("pays", pays.join(","));
  return (
    <ContenuAbonnes<Comparaison>
      endpoint={`/bibliotheque/comparer?${qs.toString()}`}
      titre={`La comparaison « ${titre} »`}
      retour={`/bibliotheque/comparer?${qs.toString()}`}
    >
      {(data) => <TableauComparaison data={data} />}
    </ContenuAbonnes>
  );
}
