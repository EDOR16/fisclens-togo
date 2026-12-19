import exonerations from "@/data/douane/tva-bf-exonerations.json";

type Bi = { fr: string; en: string };
type Taxe = { prefixes: string[]; sauf?: string[]; taux: number; produit: Bi; article: string; note?: Bi };

const FORTS: Bi = {
  fr: "Taux retenu : 70 %, pour 35° d'alcool et plus. Sous 35°, le taux est de 50 %.",
  en: "Rate used: 70%, for 35% alcohol and above. Below 35%, the rate is 50%.",
};

/**
 * Taxes du CGI du Burkina Faso perçues à l'importation (art. 354 à 382-1). La loi nomme les
 * produits sans donner de code : le rattachement aux codes du tarif est le nôtre, à valider.
 */
const TAXES: Taxe[] = [
  {
    prefixes: ["2203"],
    taux: 0.3,
    produit: { fr: "bières", en: "beer" },
    article: "359",
    note: { fr: "Taux retenu : 30 %, pour une bière de moins de 8°. À partir de 8°, le taux est de 40 %.", en: "Rate used: 30%, for beer below 8% alcohol. From 8%, the rate is 40%." },
  },
  { prefixes: ["2204", "2205"], taux: 0.7, produit: { fr: "vins", en: "wine" }, article: "359" },
  { prefixes: ["2206"], taux: 0.5, produit: { fr: "autres boissons alcoolisées de moins de 35°", en: "other alcoholic beverages below 35%" }, article: "359" },
  { prefixes: ["2207.10", "2208"], sauf: ["2207.10.10"], taux: 0.7, produit: { fr: "boissons alcoolisées de 35° et plus", en: "alcoholic beverages of 35% and above" }, article: "359", note: FORTS },
  {
    prefixes: ["2202", "2009"],
    taux: 0.15,
    produit: { fr: "boissons non alcoolisées", en: "non-alcoholic beverages" },
    article: "359",
    note: { fr: "Une boisson énergisante est taxée à 50 %, et non à 15 %.", en: "An energy drink is taxed at 50%, not 15%." },
  },
  {
    prefixes: ["2401", "2402", "2403"],
    taux: 0.55,
    produit: { fr: "tabacs", en: "tobacco" },
    article: "365",
    note: { fr: "La base de la taxe ne peut être inférieure à 300 FCFA pour 20 cigarettes.", en: "The tax base cannot be below 300 FCFA per 20 cigarettes." },
  },
  { prefixes: ["3303", "3304", "3305", "3307.10", "3307.20", "3307.30"], taux: 0.15, produit: { fr: "parfumerie et cosmétiques", en: "perfumery and cosmetics" }, article: "371" },
  { prefixes: ["3923.10", "3923.21", "3923.29", "3923.30", "3923.50", "3923.90"], taux: 0.05, produit: { fr: "emballages et sachets plastiques", en: "plastic packaging and bags" }, article: "377" },
  { prefixes: ["0901", "0902", "2101.11", "2101.12", "2101.20"], taux: 0.12, produit: { fr: "café et thé", en: "coffee and tea" }, article: "380" },
  { prefixes: ["0802.70"], taux: 0.1, produit: { fr: "noix de cola", en: "kola nuts" }, article: "381" },
  { prefixes: ["9301", "9302", "9303", "9306"], taux: 0.4, produit: { fr: "armes et munitions", en: "arms and ammunition" }, article: "382-1" },
];

const dans = (code: string, l: string[] | undefined) => l?.some((p) => code.startsWith(p)) ?? false;

export const taxeBurkina = (code: string): Taxe | null => TAXES.find((t) => dans(code, t.prefixes) && !dans(code, t.sauf)) ?? null;

/** Exonération de TVA selon la liste de codes de l'article 308 du CGI. */
export function exonerationTvaBurkina(code: string): "oui" | "partiel" | "solaire" | null {
  const c = code.replace(/\D/g, "");
  const trouve = (l: string[]) => l.some((p) => c.startsWith(p));
  return trouve(exonerations.oui) ? "oui" : trouve(exonerations.partiel) ? "partiel" : trouve(exonerations.solaire) ? "solaire" : null;
}
