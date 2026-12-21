import type { LigneTarif } from "@/lib/bibliotheque/douane";
import { SIGLES_BF, SIGLES_CI, SIGLES_GW, SIGLES_ML, SIGLES_NE, SIGLES_SN, SIGLES_TG } from "@/lib/bibliotheque/sigles-douane";

const pct = (t: number, langue: "fr" | "en") =>
  langue === "fr" ? `${(Math.round(t * 1e4) / 100).toLocaleString("fr-FR")} %` : `${(Math.round(t * 1e4) / 100).toLocaleString("en-GB")}%`;

export function TableauTarif({ lignes, langue = "fr" }: { lignes: LigneTarif[]; langue?: "fr" | "en" }) {
  const en = langue === "en";
  const national = lignes.some((l) => l.autres !== undefined);
  return (
    <div className="overflow-x-auto rounded-lg border">
      <table className="w-full text-sm">
        <thead className="bg-muted/40">
          <tr className="text-left">
            <th className="p-3 font-medium">Code</th>
            <th className="p-3 font-medium">{en ? "Description (official French text)" : "Désignation"}</th>
            <th className="p-3 font-medium">{en ? "Customs duty" : "Droit de douane"}</th>
            {national && <th className="p-3 font-medium">{en ? "VAT" : "TVA"}</th>}
            {national && <th className="p-3 font-medium">{en ? "Other taxes" : "Autres taxes"}</th>}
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
              <td className="p-3 font-medium">
                {l.droit === null ? <span className="text-xs font-normal text-muted-foreground">{en ? "not read: see the official tariff" : "non lu : voir le tarif officiel"}</span> : pct(l.droit, langue)}
                {l.droitPortail !== undefined && (
                  <span className="block text-xs font-normal text-muted-foreground">
                    {en ? `2022 ECOWAS tariff: ${pct(l.droitPortail, langue)}` : `tarif CEDEAO de 2022 : ${pct(l.droitPortail, langue)}`}
                  </span>
                )}
                {l.droitCommun !== undefined && (
                  <span className="block text-xs font-normal text-muted-foreground">
                    {en ? `WAEMU tariff: ${pct(l.droitCommun, langue)}` : `tarif UEMOA : ${pct(l.droitCommun, langue)}`}
                  </span>
                )}
              </td>
              {national && <td className="whitespace-nowrap p-3">{l.tva === undefined || l.tva === null ? "—" : pct(l.tva, langue)}</td>}
              {national && (
                <td className="p-3 text-xs">
                  {l.autres?.length
                    ? l.autres.map((a) => (
                        <span key={a.sigle} className="block whitespace-nowrap" title={(SIGLES_CI[a.sigle] ?? SIGLES_TG[a.sigle] ?? SIGLES_SN[a.sigle] ?? SIGLES_BF[a.sigle] ?? SIGLES_ML[a.sigle] ?? SIGLES_NE[a.sigle] ?? SIGLES_GW[a.sigle])?.[langue]}>
                          <span className="font-medium">{a.sigle}</span> {a.valeur}
                        </span>
                      ))
                    : "—"}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
