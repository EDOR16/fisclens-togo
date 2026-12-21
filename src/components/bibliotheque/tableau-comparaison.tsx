import type { Comparaison, Divergence, LigneComparaison } from "@/lib/bibliotheque/comparateur";
import { paysParCode } from "@/lib/pays/registre";
import { NOMS_ANGLAIS } from "@/lib/bibliotheque/noms-anglais";
import { DrapeauPays } from "@/components/ui/selecteur-pays";

const LIBELLE_DIVERGENCE: Record<Divergence, { texte: string; classe: string }> = {
  CONFORME: { texte: "Valeur la plus courante de la zone", classe: "text-success" },
  AU_DESSUS: { texte: "Au-dessus de la zone", classe: "text-warning" },
  EN_DESSOUS: { texte: "En dessous de la zone", classe: "text-primary" },
  HORS_NORME: { texte: "Hors de la fourchette communautaire", classe: "text-destructive" },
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
  fr: {
    zones: { UEMOA: "UEMOA", CEMAC: "CEMAC", HORS_ZONE: "Autres États OHADA" },
    de: "De", a: "à", pays: "États", courante: "Valeur la plus courante", et: " et ", fourchette: "Fourchette communautaire",
    bareme: "Voir le barème", detail: "Voir le détail", valider: "À valider par un professionnel local",
  },
  en: {
    zones: { UEMOA: "WAEMU", CEMAC: "CEMAC", HORS_ZONE: "Other OHADA States" },
    de: "From", a: "to", pays: "States", courante: "Most common value", et: " and ", fourchette: "Community range",
    bareme: "Show the brackets (in French)", detail: "Show the breakdown (in French)", valider: "Not yet reviewed by a local professional",
  },
};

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

/** Le nombre comparé, seul : la même forme pour tous les États. */
function valeurCourte(l: LigneComparaison, mesure: Comparaison["theme"]["mesure"], langue: "fr" | "en"): string {
  if (l.valeur === null) return "—";
  return mesure === "MONTANT" ? montant(l.valeur, l.pays.code, langue) : pct(l.valeur, langue);
}

/** Ce que la valeur enregistrée dit de plus que ce nombre : tranches du barème, détail des cotisations. */
function detailValeur(l: LigneComparaison, mesure: Comparaison["theme"]["mesure"]): string[] {
  if (l.valeur === null || mesure === "MONTANT" || l.affichage === pct(l.valeur, "fr")) return [];
  const court = pct(l.valeur, "fr");
  const reste = l.affichage.replace(`dernière tranche ${court} · `, "");
  const liste = reste.startsWith(`${court} (`) && reste.endsWith(")") ? reste.slice(court.length + 2, -1) : reste;
  return liste.split(" ; ");
}

/** Comparaison État par État, regroupée par zone ; utilisable côté serveur comme côté client. */
export function TableauComparaison({ data, langue = "fr" }: { data: Comparaison; langue?: "fr" | "en" }) {
  const en = langue === "en";
  const t = TEXTES[langue];
  const mesure = data.theme.mesure;
  const fmt = (v: number) => (mesure === "MONTANT" ? montant(v, null, langue) : pct(v, langue));
  const deux = en ? ": " : " : ";
  return (
    <div className="space-y-6">
      {(["UEMOA", "CEMAC", "HORS_ZONE"] as const).map((zone) => {
        const lignes = data.lignes.filter((l) => l.pays.zone === zone);
        if (lignes.length === 0) return null;
        const z = data.zones.find((x) => x.zone === zone);
        return (
          <section key={zone} className="space-y-3">
            <div>
              <h2 className="text-xl font-semibold">{t.zones[zone]}</h2>
              {z && z.nombre > 0 && (
                <p className="text-sm text-muted-foreground">
                  {z.min === z.max ? fmt(z.min!) : `${t.de} ${fmt(z.min!)} ${t.a} ${fmt(z.max!)}`} ({z.nombre} {t.pays}). {t.courante}
                  {deux}
                  {z.courantes.map(fmt).join(t.et)}.
                  {z.norme && ` ${t.fourchette}${deux}${fmt(z.norme.min)} ${t.a} ${fmt(z.norme.max)} (${z.norme.reference}).`}
                </p>
              )}
            </div>
            <ul className="grid gap-2 lg:grid-cols-2">
              {lignes.map((l) => {
                const d = LIBELLE_DIVERGENCE[l.divergence];
                const detail = detailValeur(l, mesure);
                return (
                  <li key={l.pays.code} className="space-y-2 rounded-xl border bg-card p-3 text-sm">
                    <div className="flex items-center gap-3">
                      <DrapeauPays code={l.pays.code} className="h-6 w-9 shrink-0 rounded-sm" />
                      <div className="min-w-0 flex-1">
                        <p className="font-medium leading-snug">{en ? (NOMS_ANGLAIS[l.pays.code] ?? l.pays.nom) : l.pays.nom}</p>
                        <p className={`text-xs ${d.classe}`}>{en ? DIVERGENCE_EN[l.divergence] : d.texte}</p>
                      </div>
                      <p className="shrink-0 whitespace-nowrap text-lg font-semibold tabular-nums">{valeurCourte(l, mesure, langue)}</p>
                    </div>
                    {l.note && l.valeur !== null && (
                      <p className="text-xs">
                        {en && l.centimes !== null
                          ? `plus ${pct(l.centimes, "en")} additional surcharge (centimes additionnels), ${pct(Math.round(l.valeur * (1 + l.centimes) * 1e6) / 1e6, "en")} in total`
                          : l.note}
                      </p>
                    )}
                    {detail.length > 0 && (
                      <details>
                        <summary className="cursor-pointer py-1 text-xs font-medium text-primary">{mesure === "TAUX_MARGINAL" ? t.bareme : t.detail}</summary>
                        <ul className="mt-1 space-y-1 border-l-2 pl-3" lang="fr">
                          {detail.map((x) => (
                            <li key={x}>{x}</li>
                          ))}
                        </ul>
                      </details>
                    )}
                    {l.reference && (
                      <p className="text-xs text-muted-foreground">
                        <span lang="fr">{l.reference}</span>
                        {l.valeur !== null && !l.valide && `. ${t.valider}`}
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
