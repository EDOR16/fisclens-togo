import type { LigneTarif } from "@/lib/bibliotheque/douane";

const pct = (t: number, langue: "fr" | "en") =>
  langue === "fr" ? `${(Math.round(t * 1e4) / 100).toLocaleString("fr-FR")} %` : `${(Math.round(t * 1e4) / 100).toLocaleString("en-GB")}%`;

export function TableauTarif({ lignes, langue = "fr" }: { lignes: LigneTarif[]; langue?: "fr" | "en" }) {
  const en = langue === "en";
  return (
    <div className="overflow-x-auto rounded-lg border">
      <table className="w-full text-sm">
        <thead className="bg-muted/40">
          <tr className="text-left">
            <th className="p-3 font-medium">Code</th>
            <th className="p-3 font-medium">{en ? "Description (official French text)" : "Désignation"}</th>
            <th className="p-3 font-medium">{en ? "Customs duty" : "Droit de douane"}</th>
          </tr>
        </thead>
        <tbody>
          {lignes.map((l) => (
            <tr key={l.code} className="border-t align-top">
              <td className="whitespace-nowrap p-3 font-mono text-xs">{l.code}</td>
              <td className="p-3" lang="fr">
                <span className="block text-xs text-muted-foreground">
                  {l.position} · {l.libellePosition}
                  {l.contexte && ` · ${l.contexte}`}
                </span>
                {l.designation || <span className="text-muted-foreground" lang={langue}>{en ? "see the official tariff" : "voir le tarif officiel"}</span>}
              </td>
              <td className="whitespace-nowrap p-3 font-medium">{pct(l.droit, langue)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
