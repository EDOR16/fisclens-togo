/**
 * Inventaire des impôts, taxes et droits prévus par chaque code des impôts.
 *
 * Données produites par `scripts/textes/inventaire_impots.py` à partir des codes
 * découpés article par article (`src/data/textes`) : chaque libellé est
 * l'intitulé du code lui-même, chaque entrée renvoie à ses articles. Le
 * classement par famille est automatique (mots de l'intitulé) et ne sert qu'à
 * rapprocher les États entre eux.
 */
import donnees from "@/data/impots-codes.json";
import { CODES_ARTICLES, type CodeArticles } from "@/lib/bibliotheque/textes-articles";

export type Langue = "fr" | "en";

export type FamilleImpot =
  | "societes"
  | "minimum"
  | "revenu"
  | "salaires"
  | "salaires-employeur"
  | "capitaux-mobiliers"
  | "revenus-fonciers"
  | "plus-values"
  | "retenues"
  | "synthetique"
  | "patente"
  | "foncier"
  | "tva"
  | "accises"
  | "financier"
  | "transport"
  | "jeux-tourisme"
  | "telecom"
  | "environnement"
  | "enregistrement"
  | "timbre"
  | "foncier-publicite"
  | "autres";

/** Familles, dans l'ordre d'affichage. */
export const FAMILLES: ReadonlyArray<{ code: FamilleImpot; fr: string; en: string }> = [
  { code: "societes", fr: "Impôt sur les sociétés", en: "Corporate income tax" },
  { code: "minimum", fr: "Minimum d'imposition", en: "Minimum tax" },
  { code: "revenu", fr: "Impôt sur le revenu et bénéfices des entreprises individuelles", en: "Personal income tax and sole-trader profits" },
  { code: "salaires", fr: "Impôt sur les salaires (retenu au salarié)", en: "Tax on wages (withheld from employees)" },
  { code: "salaires-employeur", fr: "Taxes sur les salaires à la charge de l'employeur", en: "Payroll taxes borne by the employer" },
  { code: "capitaux-mobiliers", fr: "Revenus de capitaux mobiliers", en: "Investment income (dividends, interest)" },
  { code: "revenus-fonciers", fr: "Revenus fonciers et locatifs", en: "Rental income" },
  { code: "plus-values", fr: "Plus-values", en: "Capital gains" },
  { code: "retenues", fr: "Retenues, précomptes et acomptes", en: "Withholding taxes and prepayments" },
  { code: "synthetique", fr: "Régime synthétique des petites entreprises", en: "Simplified regime for small businesses" },
  { code: "patente", fr: "Patente, licences et contribution économique", en: "Business licence tax" },
  { code: "foncier", fr: "Taxes foncières et d'habitation", en: "Property and residence taxes" },
  { code: "tva", fr: "TVA et taxes sur le chiffre d'affaires", en: "VAT and turnover taxes" },
  { code: "accises", fr: "Droits d'accises et taxes sur certains produits", en: "Excise duties and product taxes" },
  { code: "financier", fr: "Activités financières et assurances", en: "Financial services and insurance" },
  { code: "transport", fr: "Véhicules et transport", en: "Vehicles and transport" },
  { code: "jeux-tourisme", fr: "Jeux, spectacles et tourisme", en: "Gaming, entertainment and tourism" },
  { code: "telecom", fr: "Télécommunications et audiovisuel", en: "Telecoms and broadcasting" },
  { code: "environnement", fr: "Environnement et ressources naturelles", en: "Environment and natural resources" },
  { code: "enregistrement", fr: "Droits d'enregistrement", en: "Registration duties" },
  { code: "timbre", fr: "Droits de timbre", en: "Stamp duties" },
  { code: "foncier-publicite", fr: "Publicité et conservation foncières", en: "Land registry duties" },
  { code: "autres", fr: "Autres impôts et taxes", en: "Other taxes" },
];

export function libelleFamille(code: FamilleImpot, langue: Langue): string {
  const f = FAMILLES.find((x) => x.code === code);
  return f ? f[langue] : code;
}

/** Plage d'articles : index du premier et du dernier article dans le code, et leurs numéros. */
export type Plage = { premier: number; dernier: number; numeroPremier: string; numeroDernier: string };

export type ImpotDuCode = {
  code: CodeArticles;
  libelle: string;
  famille: FamilleImpot;
  /** Intitulés au-dessus de l'impôt dans le code (livre, titre…). */
  groupe: string;
  articles: number;
  plages: Plage[];
};

type Brut = { libelle: string; famille: string; groupe: string; articles: number; plages: [number, number, string, string][] };
const BRUT = donnees as unknown as Record<string, Brut[]>;

function convertir(c: CodeArticles, e: Brut): ImpotDuCode {
  return {
    code: c,
    libelle: e.libelle,
    famille: (FAMILLES.some((f) => f.code === e.famille) ? e.famille : "autres") as FamilleImpot,
    groupe: e.groupe,
    articles: e.articles,
    plages: e.plages.map(([premier, dernier, numeroPremier, numeroDernier]) => ({ premier, dernier, numeroPremier, numeroDernier })),
  };
}

/** Impôts recensés dans les codes d'un État (tous ses codes : le Congo en a deux tomes). */
export function inventaireDuPays(pays: string): ImpotDuCode[] {
  return CODES_ARTICLES.filter((c) => c.pays === pays).flatMap((c) => (BRUT[c.id] ?? []).map((e) => convertir(c, e)));
}

/** États dont au moins un code est recensé, dans l'ordre des codes. */
export function paysInventories(): string[] {
  return Array.from(new Set(CODES_ARTICLES.filter((c) => (BRUT[c.id] ?? []).length > 0).map((c) => c.pays)));
}

/** Impôts d'un État regroupés par famille, familles dans l'ordre d'affichage. */
export function parFamille(impots: ImpotDuCode[]): { famille: FamilleImpot; impots: ImpotDuCode[] }[] {
  return FAMILLES.map((f) => ({ famille: f.code, impots: impots.filter((i) => i.famille === f.code) })).filter((g) => g.impots.length > 0);
}

/** Tableau famille × État : pour chaque famille, les impôts de chaque État. */
export function matriceFamilles(): { famille: FamilleImpot; parPays: Record<string, ImpotDuCode[]> }[] {
  const pays = paysInventories();
  const tous = Object.fromEntries(pays.map((p) => [p, inventaireDuPays(p)]));
  return FAMILLES.map((f) => ({
    famille: f.code,
    parPays: Object.fromEntries(pays.map((p) => [p, tous[p].filter((i) => i.famille === f.code)])),
  }));
}
