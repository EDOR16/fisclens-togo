type Bi = { fr: string; en: string };
type Taxe = { prefixes: string[]; sauf?: string[]; taux: number; produit: Bi; article: string; codesOfficiels?: boolean };

/**
 * Taxes spécifiques du CGI du Sénégal (art. 411 à 444 quinquies, lois jusqu'à la loi n° 2025-17).
 * Les codes des cosmétiques viennent de la note de service de la DGD de février 2024. Pour les autres
 * produits, la loi les nomme sans donner de code : le rattachement est le nôtre, à valider.
 */
const TAXES: Taxe[] = [
  { prefixes: ["2203", "2204", "2205", "2206", "2207.10", "2208"], sauf: ["2206.00.91", "2207.10.10"], taux: 0.65, produit: { fr: "alcools et liquides alcoolisés", en: "alcohol and alcoholic liquids" }, article: "413" },
  { prefixes: ["2202", "2009"], taux: 0.05, produit: { fr: "boissons non alcoolisées", en: "non-alcoholic beverages" }, article: "413" },
  { prefixes: ["0901", "2101.11", "2101.12"], taux: 0.05, produit: { fr: "café", en: "coffee" }, article: "426" },
  { prefixes: ["0902", "2101.20"], taux: 0.05, produit: { fr: "thé", en: "tea" }, article: "428" },
  { prefixes: ["0401.50", "0405"], taux: 0.15, produit: { fr: "beurres et crèmes de lait", en: "butter and cream" }, article: "431" },
  { prefixes: ["1507", "1509", "1510", "1511", "1512", "1513", "1514", "1515", "1516", "1517", "1601", "1602"], taux: 0.1, produit: { fr: "corps gras alimentaires et charcuteries", en: "edible fats and processed meats" }, article: "431" },
  { prefixes: ["2401", "2402", "2403", "2404"], taux: 1, produit: { fr: "tabacs", en: "tobacco" }, article: "434" },
  { prefixes: ["8703"], taux: 0.1, produit: { fr: "véhicules", en: "vehicles" }, article: "440" },
  {
    prefixes: ["3303", "3304", "3305", "3306", "3307", "3401.11.90", "3401.19.20", "3401.19.90"],
    sauf: ["3306.20", "3307.41", "3307.49", "3307.90"],
    taux: 0.1,
    produit: { fr: "produits cosmétiques", en: "cosmetics" },
    article: "442",
    codesOfficiels: true,
  },
  { prefixes: ["2104.10"], taux: 0.15, produit: { fr: "bouillons alimentaires", en: "stock cubes and broths" }, article: "442 quater" },
  {
    prefixes: ["5007", "5111", "5112", "5113", "5208", "5209", "5210", "5211", "5212", "5309", "5310", "5311", "5407", "5408", "5512", "5513", "5514", "5515", "5516", "5801", "60", "61", "62", "63"],
    sauf: ["6305", "6306", "6307", "6310"],
    taux: 0.05,
    produit: { fr: "produits textiles", en: "textiles" },
    article: "444 quinquies",
  },
];

export function taxeSpecifiqueSenegal(code: string): Taxe | null {
  const dans = (l: string[] | undefined) => l?.some((p) => code.startsWith(p)) ?? false;
  return TAXES.find((t) => dans(t.prefixes) && !dans(t.sauf)) ?? null;
}

/** Farine de blé : TVA à 6 % depuis le 1er avril 2024 (note de service n° 02858 de la DGD). */
export const tvaSenegal = (code: string) => (code.startsWith("1101.00") ? 0.06 : 0.18);

/** Produits alimentaires non transformés que l'arrêté n° 3517 de 2013 exonère de TVA : chapitres où la question se pose. */
export const alimentPeutEtreExonere = (code: string) => /^(02|03|07|10|12)|^040[17]/.test(code);
