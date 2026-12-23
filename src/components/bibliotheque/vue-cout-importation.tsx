import { coutImportation, estVehicule, estVehiculeSenegal, lireDemande, PAYS_COUT, type LigneCout, type PaysCout } from "@/lib/bibliotheque/cout-importation";
import { ChoixFiche } from "@/components/bibliotheque/choix";

type Langue = "fr" | "en";
const BASE = { fr: "/bibliotheque/douane", en: "/library/customs" } as const;
const CHAMP = "min-h-11 w-full rounded-lg border bg-background px-3 py-2 text-base";

const PAYS: Array<{ code: PaysCout; fr: string; en: string }> = [
  { code: "BJ", fr: "Bénin", en: "Benin" },
  { code: "BF", fr: "Burkina Faso", en: "Burkina Faso" },
  { code: "CI", fr: "Côte d'Ivoire", en: "Côte d'Ivoire" },
  { code: "GN", fr: "Guinée", en: "Guinea" },
  { code: "GW", fr: "Guinée-Bissau", en: "Guinea-Bissau" },
  { code: "ML", fr: "Mali", en: "Mali" },
  { code: "NE", fr: "Niger", en: "Niger" },
  { code: "SN", fr: "Sénégal", en: "Senegal" },
  { code: "TG", fr: "Togo", en: "Togo" },
];

/** Estimation des droits et taxes d'une importation, pays par pays. Formulaire simple, sans script. */
export function VueCoutImportation({ langue, params }: { langue: Langue; params: Record<string, string | undefined> }) {
  const en = langue === "en";
  const locale = en ? "en-GB" : "fr-FR";

  const pct = (t: number) => `${(Math.round(t * 1e4) / 100).toLocaleString(locale)}${en ? "" : " "}%`;
  const lire = (cle: string) => (typeof params[cle] === "string" ? (params[cle] as string).slice(0, 40) : "");
  const pays: PaysCout = PAYS_COUT.find((p) => p === params.pays) ?? "TG";
  /** La Guinée paie en francs guinéens, les autres pays en francs CFA. */
  const devise = pays === "GN" ? "GNF" : "FCFA";
  const montant = (n: number) => `${n.toLocaleString(locale)} ${devise}`;
  const ml = pays === "ML";
  const aes = pays === "BF" || ml || pays === "NE";
  /** Ni origine, ni transport, ni état du véhicule dans le calcul. */
  const simple = aes || pays === "GW" || pays === "GN";
  const sn = pays === "SN";
  /** Bénin et Côte d'Ivoire : origine, sans poids ni état du véhicule ; 13 chevaux au Bénin seulement. */
  const bj = pays === "BJ" || pays === "CI";
  const nom = PAYS.find((p) => p.code === pays)![langue];
  const soumis = params.code !== undefined;
  const demande = lireDemande({ get: (cle) => lire(cle) || null });
  const r = demande && coutImportation(demande);

  const ligne = (l: LigneCout) => (
    <li key={l.sigle} className="flex items-start gap-3 p-3">
      <div className="min-w-0 flex-1">
        <p>
          <span className="font-semibold">{l.sigle}</span> {l.libelle[langue]}
        </p>
        <p className="text-xs text-muted-foreground" lang="fr">
          {l.source}
        </p>
      </div>
      <div className="shrink-0 whitespace-nowrap text-right tabular-nums">
        <p className="font-medium">{montant(l.montant)}</p>
        <p className="text-xs text-muted-foreground">{l.taux === null ? "—" : pct(l.taux)}</p>
      </div>
    </li>
  );
  const total = (libelle: string, n: number) => (
    <li className="flex items-center justify-between gap-3 bg-secondary p-3 font-semibold">
      <span>{libelle}</span>
      <span className="whitespace-nowrap tabular-nums">{montant(n)}</span>
    </li>
  );
  /** Un autre pays garde le produit et la valeur déjà saisis. */
  const autrePays = (code: string) => {
    const p = new URLSearchParams({ vue: "cout", pays: code });
    for (const cle of ["code", "valeur"]) if (lire(cle)) p.set(cle, lire(cle));
    return `${BASE[langue]}?${p.toString()}`;
  };

  return (
    <section className="max-w-3xl space-y-4">
      <ChoixFiche
        langue={langue}
        titre={en ? "Country of import" : "Pays d'importation"}
        filtrer={en ? "Name of the State" : "Nom de l'État"}
        pays={pays}
        choisi={pays}
        nom={nom}
        detail={en ? "Import duties and taxes" : "Droits et taxes à l'importation"}
        groupes={[{ options: PAYS.map((p) => ({ id: p.code, href: autrePays(p.code), label: p[langue], pays: p.code })) }]}
      />
      {soumis && !r && (
        <p className="text-sm" role="alert">
          {en
            ? "No estimate: check that the code has 10 digits and is in the tariff, and that the value is a positive amount."
            : "Pas d'estimation : vérifiez que le code a 10 chiffres et figure au tarif, et que la valeur est un montant positif."}
        </p>
      )}
      {r && (
        <div className="space-y-4">
          <div className="space-y-1 rounded-xl border bg-card p-4">
            <p className="text-sm text-muted-foreground">{en ? "Estimated amount payable to customs" : "Estimation à payer à la douane"}</p>
            <p className="text-3xl font-semibold tabular-nums">{montant(r.acompte ? r.aPayer : r.totalTaxes)}</p>
            <p className="text-sm">
              <span className="font-medium tabular-nums">{r.code}</span> <span lang="fr">{r.designation}</span>
            </p>
          </div>
          {!simple && !bj && (sn ? estVehiculeSenegal(r.code) && !r.lignes.some((l) => l.sigle === "DE") : estVehicule(r.code) && !demande?.etat) && (
            <p className="text-sm text-warning" role="alert">
              {en ? "This code is a vehicle: choose its condition, as the amount depends on it." : "Ce code est un véhicule : choisissez son état, car le montant en dépend."}
            </p>
          )}
          <ul className="divide-y overflow-hidden rounded-xl border bg-card text-sm">
            <li className="flex items-center justify-between gap-3 p-3">
              <span>
                {r.valeurRetenue === r.valeur ? (en ? "Customs value" : "Valeur en douane") : en ? "Customs value after reduction" : "Valeur en douane après abattement"}
              </span>
              <span className="whitespace-nowrap font-medium tabular-nums">{montant(r.valeurRetenue)}</span>
            </li>
            {r.lignes.map(ligne)}
            {total(en ? "Duties and taxes" : "Droits et taxes", r.totalTaxes)}
            {r.acompte && ligne(r.acompte)}
            {r.acompte && total(en ? "Payable to customs, with the tax advance" : "À payer à la douane, acompte compris", r.aPayer)}
          </ul>
          {r.aConfirmer.length > 0 && (
          <div className="space-y-2">
            <h2 className="text-lg font-semibold">{en ? "Not included in the total" : "Non compris dans le total"}</h2>
            <p className="text-sm text-muted-foreground">{r.texteAConfirmer[langue]}</p>
            <ul className="divide-y overflow-hidden rounded-xl border bg-card text-sm">{r.aConfirmer.map(ligne)}</ul>
          </div>
          )}
          <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
            {r.notes.map((n) => (
              <li key={n.fr}>{n[langue]}</li>
            ))}
          </ul>
        </div>
      )}
      <form method="get" action={BASE[langue]} className="grid gap-4 rounded-xl border bg-card p-4 sm:grid-cols-2">
        <input type="hidden" name="vue" value="cout" />
        <input type="hidden" name="pays" value={pays} />
        <label className="space-y-1 text-sm">
          <span>{en ? "Product code (10 digits)" : "Code du produit (10 chiffres)"}</span>
          <input name="code" required defaultValue={lire("code")} placeholder="1006.30.90.00" className={CHAMP} />
        </label>
        <label className="space-y-1 text-sm">
          <span>{en ? `Customs value, in ${devise}` : `Valeur en douane, en ${devise}`}</span>
          <input name="valeur" required inputMode="numeric" defaultValue={lire("valeur")} placeholder="1 000 000" className={CHAMP} />
        </label>
        {simple ? null : sn ? (
          <label className="space-y-1 text-sm">
            <span>Transport</span>
            <select name="transport" defaultValue={lire("transport") || "MER"} className={CHAMP}>
              <option value="MER">{en ? "By sea" : "Par voie maritime"}</option>
              <option value="AUTRE">{en ? "By land or air" : "Par la route ou par avion"}</option>
            </select>
          </label>
        ) : (
          <>
            <label className="space-y-1 text-sm">
              <span>{en ? "Origin of the goods" : "Origine de la marchandise"}</span>
              <select name="origine" defaultValue={lire("origine") || "HORS_AFRIQUE"} className={CHAMP}>
                <option value="HORS_AFRIQUE">{en ? "Outside the African Union" : "Hors Union africaine"}</option>
                <option value="AFRIQUE_HORS_CEDEAO">{en ? "African Union, outside ECOWAS" : "Union africaine, hors CEDEAO"}</option>
              </select>
            </label>
            {!bj && (
              <label className="space-y-1 text-sm">
                <span>{en ? "Gross weight in kg (optional)" : "Poids brut en kg (facultatif)"}</span>
                <input name="poids" inputMode="numeric" defaultValue={lire("poids")} className={CHAMP} />
              </label>
            )}
          </>
        )}
        {!simple && !bj && (
          <label className="space-y-1 text-sm">
            <span>{en ? "Vehicles only: condition" : "Véhicules seulement : état"}</span>
            <select name="etat" defaultValue={lire("etat")} className={CHAMP}>
              <option value="">{en ? "Not a vehicle" : "Ce n'est pas un véhicule"}</option>
              {sn ? (
                <>
                  <option value="NEUF">{en ? "New" : "Neuf"}</option>
                  <option value="USAGE">{en ? "Used" : "Usagé"}</option>
                </>
              ) : (
                <>
                  <option value="ELECTRIQUE_NEUF">{en ? "New, electric or hybrid" : "Neuf, électrique ou hybride"}</option>
                  <option value="NEUF">{en ? "New" : "Neuf"}</option>
                  <option value="1_2_ANS">{en ? "1 to 2 years old" : "1 à 2 ans"}</option>
                  <option value="3_5_ANS">{en ? "3 to 5 years old" : "3 à 5 ans"}</option>
                  <option value="PLUS_5_ANS">{en ? "Over 5 years old" : "Plus de 5 ans"}</option>
                </>
              )}
            </select>
          </label>
        )}
        <div className="space-y-2 self-end text-sm">
          {!sn && !ml && pays !== "NE" && pays !== "GW" && pays !== "CI" && pays !== "GN" && (
            <label className="flex min-h-10 items-center gap-3">
              <input type="checkbox" className="h-5 w-5 accent-primary" name="cv" value="1" defaultChecked={lire("cv") === "1"} />
              {en ? "Passenger car of 13 fiscal horsepower or more" : "Véhicule de tourisme de 13 chevaux ou plus"}
            </label>
          )}
          <label className="flex min-h-10 items-center gap-3">
            <input type="checkbox" className="h-5 w-5 accent-primary" name="exo" value="1" defaultChecked={lire("exo") === "1"} />
            {en ? "VAT-exempt product" : "Produit exonéré de TVA"}
          </label>
        </div>
        <div className="sm:col-span-2">
          <button type="submit" className="min-h-11 w-full rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground sm:w-auto">
            {en ? "Estimate" : "Estimer"}
          </button>
        </div>
      </form>
      <p className="text-sm text-muted-foreground">
        {en
          ? `Rates ${aes ? "mostly " : ""}read in official texts, still to be validated by a local customs professional. Goods released for home use and originating outside ${aes ? "WAEMU and the AES" : "ECOWAS"}.`
          : `Taux lus ${aes ? "surtout " : ""}dans les textes officiels, encore à valider par un professionnel local de la douane. Marchandises mises à la consommation et originaires d'un pays hors ${aes ? "UEMOA et hors AES" : "CEDEAO"}.`}
      </p>
    </section>
  );
}
