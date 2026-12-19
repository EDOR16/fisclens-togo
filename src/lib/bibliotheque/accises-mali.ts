import tva from "@/data/douane/tva-ml.json";

type Bi = { fr: string; en: string };
type Taxe = { prefixes: string[]; taux: number; produit: Bi; note?: Bi };

const CODE_ANCIEN: Bi = {
  fr: "Le décret donne un code d'une ancienne nomenclature (2202.90) : le code 2022 retenu ici est notre équivalent, à confirmer.",
  en: "The decree gives a code from an older nomenclature (2202.90): the 2022 code used here is our equivalent, to be confirmed.",
};

/**
 * Impôt spécial sur certains produits (ISCP) : codes et taux écrits dans l'annexe du
 * décret n° 2025-0732/PT-RM du 29 octobre 2025 (JO du Mali n° 31 bis, p. 1351 à 1355).
 */
const TAXES: Taxe[] = [
  { prefixes: ["0802.70"], taux: 0.2, produit: { fr: "noix de cola", en: "kola nuts" } },
  {
    prefixes: ["0901.11.19", "0901.11.21", "0901.11.28", "0901.11.29", "0901.11.34", "0901.11.44", "0901.12.90", "0901.21.10", "0901.21.20", "0901.22.20", "0901.90"],
    taux: 0.1,
    produit: { fr: "café", en: "coffee" },
  },
  {
    prefixes: [
      ...["11", "12", "19", "21", "29", "31", "39", "41", "49", "50", "61", "69", "71", "79", "81", "90"].map((n) => `2009.${n}.90`),
      ...["19", "29", "39", "99"].map((n) => `2009.89.${n}`),
    ],
    taux: 0.12,
    produit: { fr: "jus de fruits ou de légumes", en: "fruit or vegetable juice" },
  },
  { prefixes: ["2104"], taux: 0.1, produit: { fr: "bouillons et soupes", en: "stock cubes and soups" } },
  {
    prefixes: ["2106.90.10", "2106.90.94", "2106.90.95", "2106.90.96", "2106.90.99"],
    taux: 0.12,
    produit: { fr: "sirops, poudres pour boissons et autres préparations", en: "syrups, drink powders and other preparations" },
  },
  { prefixes: ["2202.10"], taux: 0.1, produit: { fr: "eaux sucrées ou aromatisées", en: "sweetened or flavoured water" } },
  { prefixes: ["2202.99.10"], taux: 0.15, produit: { fr: "boissons énergisantes", en: "energy drinks" }, note: CODE_ANCIEN },
  { prefixes: ["2202.91", "2202.99.90"], taux: 0.15, produit: { fr: "autres boissons non alcoolisées", en: "other non-alcoholic beverages" }, note: CODE_ANCIEN },
  { prefixes: ["2203", "2204", "2205", "2206", "2207", "2208"], taux: 0.5, produit: { fr: "boissons alcoolisées et alcools", en: "alcoholic beverages and spirits" } },
  {
    prefixes: ["2402"],
    taux: 0.45,
    produit: { fr: "cigares et cigarettes", en: "cigars and cigarettes" },
    note: { fr: "Taux retenu : 45 %. Les cigarettes de la gamme 3 sont taxées à 30 %.", en: "Rate used: 45%. Range 3 cigarettes are taxed at 30%." },
  },
  { prefixes: ["2403.91", "2403.99.90"], taux: 0.45, produit: { fr: "autres tabacs", en: "other tobacco" } },
  { prefixes: ["2515"], taux: 0.05, produit: { fr: "marbres", en: "marble" } },
  { prefixes: ["3303", "3304", "3305", "3307"], taux: 0.1, produit: { fr: "parfumerie et cosmétiques", en: "perfumery and cosmetics" } },
  { prefixes: ["3923.21", "3923.29"], taux: 0.1, produit: { fr: "sachets en plastique", en: "plastic bags" } },
  {
    prefixes: [
      ...["7102", "7103.10", "7103.91", "7103.99"],
      ...["7108.13.10", "7106.10", "7106.91", "7801.10", "7901.11", "7901.12", "7402", "7403", "8102", "2530.90"],
      ...["2610", "7502", "2605", "2615.90", "2609", "8108.20", "2615.10", "7110.49"],
      ...["2601.11.10", "2602", "2606", "2510", "2520.10", "2529.21", "2529.22", "2501.00.90", "2839.90", "2511.10"],
      ...["2612.10", "2612.20", "2703", "2702", "2701.12", "2701.19", "2701.20", "2714.10"],
    ],
    taux: 0.05,
    produit: { fr: "produits miniers", en: "mining products" },
  },
  {
    prefixes: ["8703"],
    taux: 0.1,
    produit: { fr: "véhicules de tourisme", en: "passenger vehicles" },
    note: {
      fr: "Le décret vise une partie du 87.03 (« EX ») sans dire laquelle : l'impôt est appliqué ici à tous les codes du 87.03, à confirmer.",
      en: "The decree covers part of heading 87.03 (“EX”) without saying which: the tax is applied here to every code in that heading, to be confirmed.",
    },
  },
  {
    prefixes: ["9302", "9303", "9304", "9305.10", "9305.20", "9305.99", "9306.21", "9306.29", "9306.30"],
    taux: 0.4,
    produit: { fr: "armes et munitions", en: "arms and ammunition" },
  },
];

export const taxeMali = (code: string): Taxe | null => TAXES.find((t) => t.prefixes.some((p) => code.startsWith(p))) ?? null;

const REGIMES = ["oui", "nom", "petrole", "reduit", "solaire", "partiel", "solaire5"] as const;
export type RegimeTvaMali = (typeof REGIMES)[number];
const PAR_CODE = new Map<string, RegimeTvaMali>(REGIMES.flatMap((r) => tva[r].map((c): [string, RegimeTvaMali] => [c, r])));

/**
 * Régime de TVA d'un code au Mali (CGI, art. 195 et annexe D ; ordonnance n° 2020-012).
 * Le sens de chaque régime est écrit dans `tva-ml.json` ; null : taux normal.
 */
export const regimeTvaMali = (code: string): RegimeTvaMali | null => PAR_CODE.get(code.replace(/\D/g, "")) ?? null;

/** Taux de TVA affiché dans le tarif. Les équipements solaires restent au taux normal : l'avantage dépend de leur usage. */
export const tvaMali = (code: string): number => {
  const r = regimeTvaMali(code);
  return r === "oui" || r === "nom" || r === "petrole" ? 0 : r === "reduit" ? 0.05 : 0.18;
};
