import type { Comparaison, Divergence } from "@/lib/bibliotheque/comparateur";
import { DrapeauPays } from "@/components/ui/selecteur-pays";
import { Badge } from "@/components/ui/badge";

const LIBELLE_DIVERGENCE: Record<Divergence, { texte: string; classe: string }> = {
  CONFORME: { texte: "Valeur la plus courante de la zone", classe: "border-success/40 text-success" },
  AU_DESSUS: { texte: "Au-dessus de la zone", classe: "border-warning/50 text-warning" },
  EN_DESSOUS: { texte: "En dessous de la zone", classe: "border-primary/40 text-primary" },
  HORS_NORME: { texte: "Hors de la fourchette communautaire", classe: "border-destructive/50 text-destructive" },
  HORS_UNION: { texte: "Hors union : pas de valeur de zone", classe: "text-muted-foreground" },
  ABSENT: { texte: "Non prévu ou non enregistré", classe: "text-muted-foreground" },
};

const pct = (t: number) => `${(Math.round(t * 1e6) / 1e4).toLocaleString("fr-FR", { maximumFractionDigits: 4 })} %`;
const mt = (n: number) => `${n.toLocaleString("fr-FR").replace(/\u202f/g, " ")} F CFA`;

/** Tableau d'une comparaison ; utilisable côté serveur comme côté client. */
export function TableauComparaison({ data }: { data: Comparaison }) {
  const fmt = (v: number) => (data.theme.mesure === "MONTANT" ? mt(v) : pct(v));
  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-2">
        {data.zones.map((z) => (
          <div key={z.zone} className="rounded-lg border p-4 text-sm">
            <p className="font-semibold">{z.zone}</p>
            {z.nombre === 0 ? (
              <p className="text-muted-foreground">Aucune valeur enregistrée.</p>
            ) : (
              <ul className="mt-1 space-y-0.5 text-muted-foreground">
                <li>
                  De {fmt(z.min!)} à {fmt(z.max!)} ({z.nombre} pays)
                </li>
                <li>Valeur la plus courante : {z.courantes.map(fmt).join(" et ")}</li>
                {z.norme && (
                  <li>
                    Fourchette communautaire : {fmt(z.norme.min)} à {fmt(z.norme.max)} ({z.norme.reference})
                  </li>
                )}
              </ul>
            )}
          </div>
        ))}
      </div>

      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full text-sm">
          <thead className="bg-muted/40">
            <tr className="text-left">
              <th className="p-3 font-medium">État</th>
              <th className="p-3 font-medium">Valeur</th>
              <th className="p-3 font-medium">Position</th>
              <th className="p-3 font-medium">Référence</th>
            </tr>
          </thead>
          <tbody>
            {data.lignes.map((l) => {
              const d = LIBELLE_DIVERGENCE[l.divergence];
              return (
                <tr key={l.pays.code} className="border-t align-top">
                  <td className="whitespace-nowrap p-3">
                    <span className="flex items-center gap-2 font-medium">
                      <DrapeauPays code={l.pays.code} className="h-3.5 w-5 rounded-sm" />
                      {l.pays.nom}
                    </span>
                    <span className="text-xs text-muted-foreground">{l.pays.zone}</span>
                  </td>
                  <td className="p-3">
                    {l.affichage}
                    {l.note && <p className="mt-1 text-xs text-muted-foreground">{l.note}</p>}
                  </td>
                  <td className="p-3">
                    <Badge variant="outline" className={d.classe}>
                      {d.texte}
                    </Badge>
                  </td>
                  <td className="p-3 text-xs text-muted-foreground">
                    {l.reference ?? "—"}
                    {l.valeur !== null && !l.valide && <span className="block">À valider par un professionnel local</span>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
