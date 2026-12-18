import type { LigneTarif } from "@/lib/bibliotheque/douane";

const pct = (t: number) => `${(Math.round(t * 1e4) / 100).toLocaleString("fr-FR")} %`;

export function TableauTarif({ lignes }: { lignes: LigneTarif[] }) {
  return (
    <div className="overflow-x-auto rounded-lg border">
      <table className="w-full text-sm">
        <thead className="bg-muted/40">
          <tr className="text-left">
            <th className="p-3 font-medium">Code</th>
            <th className="p-3 font-medium">Désignation</th>
            <th className="p-3 font-medium">Droit de douane</th>
          </tr>
        </thead>
        <tbody>
          {lignes.map((l) => (
            <tr key={l.code} className="border-t align-top">
              <td className="whitespace-nowrap p-3 font-mono text-xs">{l.code}</td>
              <td className="p-3">
                <span className="block text-xs text-muted-foreground">
                  {l.position} · {l.libellePosition}
                  {l.contexte && ` · ${l.contexte}`}
                </span>
                {l.designation || <span className="text-muted-foreground">voir le tarif officiel</span>}
              </td>
              <td className="whitespace-nowrap p-3 font-medium">{pct(l.droit)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
