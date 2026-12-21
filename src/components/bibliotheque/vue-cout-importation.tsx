import { coutImportation, estVehicule, estVehiculeSenegal, lireDemande, PAYS_COUT, type LigneCout, type PaysCout } from "@/lib/bibliotheque/cout-importation";

type Langue = "fr" | "en";
const CHAMP = "w-full rounded-md border bg-background px-3 py-2 text-sm";

const PAYS: Array<{ code: PaysCout; fr: string; en: string }> = [
  { code: "BF", fr: "Burkina Faso", en: "Burkina Faso" },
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
  const montant = (n: number) => `${n.toLocaleString(locale)} FCFA`;
  const pct = (t: number) => `${(Math.round(t * 1e4) / 100).toLocaleString(locale)}${en ? "" : " "}%`;
  const lire = (cle: string) => (typeof params[cle] === "string" ? (params[cle] as string).slice(0, 40) : "");
  const pays: PaysCout = PAYS_COUT.find((p) => p === params.pays) ?? "TG";
  const ml = pays === "ML";
  const aes = pays === "BF" || ml || pays === "NE";
  /** Ni origine, ni transport, ni état du véhicule dans le calcul. */
  const simple = aes || pays === "GW";
  const sn = pays === "SN";
  const nom = PAYS.find((p) => p.code === pays)![langue];
  const soumis = params.code !== undefined;
  const demande = lireDemande({ get: (cle) => lire(cle) || null });
  const r = demande && coutImportation(demande);

  const ligne = (l: LigneCout) => (
    <tr key={l.sigle} className="border-t align-top">
      <td className="p-3">
        <span className="font-medium">{l.sigle}</span> <span className="text-muted-foreground">{l.libelle[langue]}</span>
        <span className="block text-xs text-muted-foreground" lang="fr">
          {l.source}
        </span>
      </td>
      <td className="whitespace-nowrap p-3 text-right">{l.taux === null ? "—" : pct(l.taux)}</td>
      <td className="whitespace-nowrap p-3 text-right">{montant(l.montant)}</td>
    </tr>
  );
  const total = (libelle: string, n: number) => (
    <tr className="border-t bg-muted/40 font-semibold">
      <td className="p-3" colSpan={2}>
        {libelle}
      </td>
      <td className="whitespace-nowrap p-3 text-right">{montant(n)}</td>
    </tr>
  );

  return (
    <section id="cout" className="scroll-mt-20 space-y-4">
      <div className="space-y-1">
        <h2 className="text-xl font-semibold">{en ? `Estimate import duties and taxes: ${nom}` : `Estimer les droits et taxes d'une importation : ${nom}`}</h2>
        <p className="max-w-3xl text-sm text-muted-foreground">
          {en
            ? `Rates ${aes ? "mostly " : ""}read in official texts, still to be validated by a local customs professional. Goods released for home use and originating outside ${aes ? "WAEMU and the AES" : "ECOWAS"}.`
            : `Taux lus ${aes ? "surtout " : ""}dans les textes officiels, encore à valider par un professionnel local de la douane. Marchandises mises à la consommation et originaires d'un pays hors ${aes ? "UEMOA et hors AES" : "CEDEAO"}.`}
        </p>
      </div>
      <nav aria-label={en ? "Country" : "Pays"} className="flex flex-wrap gap-2 text-sm">
        {PAYS.map((p) => (
          <a key={p.code} href={`?pays=${p.code}#cout`} aria-current={p.code === pays ? "true" : undefined} className={`rounded-full border px-3 py-1 ${p.code === pays ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`}>
            {p[langue]}
          </a>
        ))}
      </nav>
      <form method="get" action="#cout" className="grid max-w-3xl gap-3 sm:grid-cols-2">
        <input type="hidden" name="pays" value={pays} />
        <label className="space-y-1 text-sm">
          <span>{en ? "Product code (10 digits)" : "Code du produit (10 chiffres)"}</span>
          <input name="code" required defaultValue={lire("code")} placeholder="1006.30.90.00" className={CHAMP} />
        </label>
        <label className="space-y-1 text-sm">
          <span>{en ? "Customs value, in FCFA" : "Valeur en douane, en FCFA"}</span>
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
            <label className="space-y-1 text-sm">
              <span>{en ? "Gross weight in kg (optional)" : "Poids brut en kg (facultatif)"}</span>
              <input name="poids" inputMode="numeric" defaultValue={lire("poids")} className={CHAMP} />
            </label>
          </>
        )}
        {!simple && (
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
          {!sn && !ml && pays !== "NE" && pays !== "GW" && (
            <label className="flex items-center gap-2">
              <input type="checkbox" name="cv" value="1" defaultChecked={lire("cv") === "1"} />
              {en ? "Passenger car of 13 fiscal horsepower or more" : "Véhicule de tourisme de 13 chevaux ou plus"}
            </label>
          )}
          <label className="flex items-center gap-2">
            <input type="checkbox" name="exo" value="1" defaultChecked={lire("exo") === "1"} />
            {en ? "VAT-exempt product" : "Produit exonéré de TVA"}
          </label>
        </div>
        <div className="sm:col-span-2">
          <button type="submit" className="rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground">
            {en ? "Estimate" : "Estimer"}
          </button>
        </div>
      </form>

      {soumis && !r && (
        <p className="text-sm" role="alert">
          {en
            ? "No estimate: check that the code has 10 digits and is in the tariff, and that the value is a positive amount."
            : "Pas d'estimation : vérifiez que le code a 10 chiffres et figure au tarif, et que la valeur est un montant positif."}
        </p>
      )}
      {r && (
        <div className="max-w-3xl space-y-4">
          <p className="text-sm">
            <span className="font-mono text-xs">{r.code}</span> · <span lang="fr">{r.designation}</span>
          </p>
          {!simple && (sn ? estVehiculeSenegal(r.code) && !r.lignes.some((l) => l.sigle === "DE") : estVehicule(r.code) && !demande?.etat) && (
            <p className="text-sm" role="alert">
              {en ? "This code is a vehicle: choose its condition, as the amount depends on it." : "Ce code est un véhicule : choisissez son état, car le montant en dépend."}
            </p>
          )}
          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full text-sm">
              <thead className="bg-muted/40">
                <tr className="text-left">
                  <th className="p-3 font-medium">{en ? "Duty or tax" : "Droit ou taxe"}</th>
                  <th className="p-3 text-right font-medium">{en ? "Rate" : "Taux"}</th>
                  <th className="p-3 text-right font-medium">{en ? "Amount" : "Montant"}</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-t">
                  <td className="p-3" colSpan={2}>
                    {r.valeurRetenue === r.valeur ? (en ? "Customs value" : "Valeur en douane") : en ? "Customs value after reduction" : "Valeur en douane après abattement"}
                  </td>
                  <td className="whitespace-nowrap p-3 text-right">{montant(r.valeurRetenue)}</td>
                </tr>
                {r.lignes.map(ligne)}
                {total(en ? "Duties and taxes" : "Droits et taxes", r.totalTaxes)}
                {r.acompte && ligne(r.acompte)}
                {r.acompte && total(en ? "Payable to customs, with the tax advance" : "À payer à la douane, acompte compris", r.aPayer)}
              </tbody>
            </table>
          </div>
          <div className="space-y-2">
            <h3 className="font-semibold">{en ? "Not included in the total" : "Non compris dans le total"}</h3>
            <p className="text-sm text-muted-foreground">
              {r.texteAConfirmer[langue]}
            </p>
            <div className="overflow-x-auto rounded-lg border">
              <table className="w-full text-sm">
                <tbody>{r.aConfirmer.map(ligne)}</tbody>
              </table>
            </div>
          </div>
          <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
            {r.notes.map((n) => (
              <li key={n.fr}>{n[langue]}</li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
