import type { Comparaison, Divergence, LigneComparaison } from "@/lib/bibliotheque/comparateur";
import { paysParCode } from "@/lib/pays/registre";
import { NOMS_ANGLAIS } from "@/lib/bibliotheque/noms-anglais";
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

const DIVERGENCE_EN: Record<Divergence, string> = {
  CONFORME: "Most common value in the zone",
  AU_DESSUS: "Above the zone",
  EN_DESSOUS: "Below the zone",
  HORS_NORME: "Outside the community range",
  HORS_UNION: "No union: no zone value",
  ABSENT: "Not provided for or not recorded",
};

const TEXTES = {
  fr: { aucune: "Aucune valeur enregistrée.", de: "De", a: "à", pays: "pays", courante: "Valeur la plus courante", et: " et ", fourchette: "Fourchette communautaire", etat: "État", valeur: "Valeur", position: "Position", reference: "Référence", valider: "À valider par un professionnel local" },
  en: { aucune: "No value recorded.", de: "From", a: "to", pays: "States", courante: "Most common value", et: " and ", fourchette: "Community range", etat: "State", valeur: "Value", position: "Position", reference: "Legal reference", valider: "Not yet reviewed by a local professional" },
};

const ZONE_EN: Record<string, string> = { UEMOA: "WAEMU", CEMAC: "CEMAC", HORS_ZONE: "outside WAEMU and CEMAC" };

function pct(t: number, langue: "fr" | "en") {
  const n = (Math.round(t * 1e6) / 1e4).toLocaleString(langue === "fr" ? "fr-FR" : "en-GB", { maximumFractionDigits: 4 });
  return langue === "fr" ? `${n} %` : `${n}%`;
}

/** Montant dans la monnaie du pays (franc CFA pour l'UEMOA et la CEMAC). */
function montant(n: number, codePays: string | null, langue: "fr" | "en") {
  const monnaie = codePays ? paysParCode(codePays)?.monnaie : null;
  const unite = !monnaie || monnaie === "XOF" || monnaie === "XAF" ? (langue === "fr" ? "F CFA" : "CFA francs") : monnaie;
  return `${n.toLocaleString(langue === "fr" ? "fr-FR" : "en-GB").replace(/\u202f/g, " ")} ${unite}`;
}

/** Valeur d'une ligne en anglais, reformulée à partir du nombre enregistré. */
function valeurEn(l: LigneComparaison, mesure: Comparaison["theme"]["mesure"]): string {
  if (l.valeur === null) return "not provided for or not recorded";
  if (mesure === "MONTANT") return montant(l.valeur, l.pays.code, "en");
  if (mesure === "TAUX_MARGINAL") return `top bracket ${pct(l.valeur, "en")}`;
  return pct(l.valeur, "en");
}

/** Tableau d'une comparaison ; utilisable côté serveur comme côté client. */
export function TableauComparaison({ data, langue = "fr" }: { data: Comparaison; langue?: "fr" | "en" }) {
  const en = langue === "en";
  const t = TEXTES[langue];
  const fmt = (v: number) => (data.theme.mesure === "MONTANT" ? montant(v, null, langue) : pct(v, langue));
  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-2">
        {data.zones.map((z) => (
          <div key={z.zone} className="rounded-lg border p-4 text-sm">
            <p className="font-semibold">{en ? ZONE_EN[z.zone] : z.zone}</p>
            {z.nombre === 0 ? (
              <p className="text-muted-foreground">{t.aucune}</p>
            ) : (
              <ul className="mt-1 space-y-0.5 text-muted-foreground">
                <li>
                  {t.de} {fmt(z.min!)} {t.a} {fmt(z.max!)} ({z.nombre} {t.pays})
                </li>
                <li>
                  {t.courante}
                  {en ? ": " : " : "}
                  {z.courantes.map(fmt).join(t.et)}
                </li>
                {z.norme && (
                  <li>
                    {t.fourchette}
                    {en ? ": " : " : "}
                    {fmt(z.norme.min)} {t.a} {fmt(z.norme.max)} ({z.norme.reference})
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
              <th className="p-3 font-medium">{t.etat}</th>
              <th className="p-3 font-medium">{t.valeur}</th>
              <th className="p-3 font-medium">{t.position}</th>
              <th className="p-3 font-medium">{t.reference}</th>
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
                      {en ? (NOMS_ANGLAIS[l.pays.code] ?? l.pays.nom) : l.pays.nom}
                    </span>
                    <span className="text-xs text-muted-foreground">{en ? ZONE_EN[l.pays.zone] : l.pays.zone}</span>
                  </td>
                  <td className="p-3">
                    {en ? valeurEn(l, data.theme.mesure) : l.affichage}
                    {en && l.valeur !== null && l.affichage !== pct(l.valeur, "fr") && data.theme.mesure !== "MONTANT" && (
                      <p className="mt-1 text-xs text-muted-foreground" lang="fr">
                        Detail (French): {l.affichage}
                      </p>
                    )}
                    {en && l.valeur !== null && l.centimes !== null && (
                      <p className="mt-1 text-xs text-muted-foreground">
                        plus {pct(l.centimes, "en")} additional surcharge (centimes additionnels), {pct(Math.round(l.valeur * (1 + l.centimes) * 1e6) / 1e6, "en")} in total
                      </p>
                    )}
                    {!en && l.note && <p className="mt-1 text-xs text-muted-foreground">{l.note}</p>}
                  </td>
                  <td className="p-3">
                    <Badge variant="outline" className={d.classe}>
                      {en ? DIVERGENCE_EN[l.divergence] : d.texte}
                    </Badge>
                  </td>
                  <td className="p-3 text-xs text-muted-foreground">
                    <span lang="fr">{l.reference ?? "—"}</span>
                    {l.valeur !== null && !l.valide && <span className="block">{t.valider}</span>}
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
