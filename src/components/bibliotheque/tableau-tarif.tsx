import type { LigneTarif } from "@/lib/bibliotheque/douane";
import { SIGLES_BF, SIGLES_CI, SIGLES_GW, SIGLES_ML, SIGLES_NE, SIGLES_SN, SIGLES_TG } from "@/lib/bibliotheque/sigles-douane";

const pct = (t: number, langue: "fr" | "en") =>
  langue === "fr" ? `${(Math.round(t * 1e4) / 100).toLocaleString("fr-FR")} %` : `${(Math.round(t * 1e4) / 100).toLocaleString("en-GB")}%`;

const libelleSigle = (sigle: string) =>
  SIGLES_CI[sigle] ?? SIGLES_TG[sigle] ?? SIGLES_SN[sigle] ?? SIGLES_BF[sigle] ?? SIGLES_ML[sigle] ?? SIGLES_NE[sigle] ?? SIGLES_GW[sigle];

/** Lignes d'un tarif : le produit, son droit de douane, puis les autres taxes quand le tarif national les donne. */
export function TableauTarif({ lignes, langue = "fr" }: { lignes: LigneTarif[]; langue?: "fr" | "en" }) {
  const en = langue === "en";
  return (
    <ul className="space-y-2">
      {lignes.map((l) => (
        <li key={l.code} className="space-y-2 rounded-xl border bg-card p-3 text-sm">
          <div className="flex items-start gap-3">
            <div className="min-w-0 flex-1 space-y-1">
              <p className="font-semibold tabular-nums">{l.code}</p>
              <p lang="fr">{l.designation || <span className="text-muted-foreground" lang={langue}>{en ? "see the official tariff" : "voir le tarif officiel"}</span>}</p>
              <p className="text-xs text-muted-foreground" lang="fr">
                {l.position}, {l.libellePosition}
                {l.contexte && ` · ${l.contexte}`}
              </p>
            </div>
            <div className="max-w-[8rem] shrink-0 rounded-lg bg-secondary px-3 py-1.5 text-center">
              <p className="text-[11px] leading-tight text-muted-foreground">{en ? "Customs duty" : "Droit de douane"}</p>
              {l.droit === null ? (
                <p className="text-xs">{en ? "not read: see the official tariff" : "non lu : voir le tarif officiel"}</p>
              ) : (
                <p className="text-lg font-semibold tabular-nums">{pct(l.droit, langue)}</p>
              )}
            </div>
          </div>
          {(l.droitPortail !== undefined || l.droitCommun !== undefined) && (
            <p className="text-xs text-muted-foreground">
              {l.droitPortail !== undefined && <span className="block">{en ? `2022 ECOWAS tariff: ${pct(l.droitPortail, langue)}` : `Tarif CEDEAO de 2022 : ${pct(l.droitPortail, langue)}`}</span>}
              {l.droitCommun !== undefined && <span className="block">{en ? `WAEMU tariff: ${pct(l.droitCommun, langue)}` : `Tarif UEMOA : ${pct(l.droitCommun, langue)}`}</span>}
            </p>
          )}
          {l.autres !== undefined && (
            <ul className="flex flex-wrap gap-1.5 text-xs">
              <li className="rounded-lg border px-2 py-1">
                <span className="font-semibold">{en ? "VAT" : "TVA"}</span> {l.tva === undefined || l.tva === null ? "—" : pct(l.tva, langue)}
              </li>
              {l.autres.map((a) => (
                <li key={a.sigle} className="rounded-lg border px-2 py-1" title={libelleSigle(a.sigle)?.[langue]}>
                  <span className="font-semibold">{a.sigle}</span> {a.valeur}
                </li>
              ))}
            </ul>
          )}
        </li>
      ))}
    </ul>
  );
}
