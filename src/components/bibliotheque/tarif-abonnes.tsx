"use client";

import type { LigneTarif } from "@/lib/bibliotheque/douane";
import { ContenuAbonnes } from "@/components/bibliotheque/acces-abonnes";
import { TableauTarif } from "@/components/bibliotheque/tableau-tarif";

export function TarifAbonnes({ q, total, apercu }: { q: string; total: number; apercu: LigneTarif[] }) {
  const qs = new URLSearchParams({ q, complet: "1" });
  return (
    <ContenuAbonnes<{ total: number; lignes: LigneTarif[] }>
      endpoint={`/bibliotheque/douane/tarif?${qs.toString()}`}
      titre={`Les ${total.toLocaleString("fr-FR")} lignes trouvées`}
      retour={`/bibliotheque/douane?q=${encodeURIComponent(q)}`}
      apercu={<TableauTarif lignes={apercu} />}
    >
      {(data) => (
        <div className="space-y-2">
          <p className="text-sm text-muted-foreground">
            {data.total.toLocaleString("fr-FR")} lignes{data.total > data.lignes.length && `, ${data.lignes.length} affichées : précisez la recherche`}.
          </p>
          <TableauTarif lignes={data.lignes} />
        </div>
      )}
    </ContenuAbonnes>
  );
}
