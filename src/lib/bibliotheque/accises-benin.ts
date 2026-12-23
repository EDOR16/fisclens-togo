type Bi = { fr: string; en: string };

/**
 * Bénin : taxe sur les produits spécifiques (CGI, art. 276 et 277, LF 2025).
 * L'article nomme des produits, pas des codes : le rattachement aux codes est le nôtre.
 */
const PRODUITS_SPECIFIQUES: Array<{ prefixes: string[]; taux: number; produit: Bi }> = [
  { prefixes: ["2402", "2403"], taux: 0.4, produit: { fr: "tabacs et cigarettes", en: "tobacco and cigarettes" } },
  { prefixes: ["2203", "2204", "2205", "2206", "2208"], taux: 0.15, produit: { fr: "boissons alcoolisées", en: "alcoholic beverages" } },
  { prefixes: ["2201.10"], taux: 0.2, produit: { fr: "eau minérale importée", en: "imported mineral water" } },
  { prefixes: ["2009"], taux: 0.2, produit: { fr: "jus de fruits importé", en: "imported fruit juice" } },
  { prefixes: ["2202"], taux: 0.07, produit: { fr: "boissons non alcoolisées", en: "non-alcoholic beverages" } },
  { prefixes: ["1101"], taux: 0.01, produit: { fr: "farine de blé", en: "wheat flour" } },
  { prefixes: ["1902"], taux: 0.05, produit: { fr: "pâtes alimentaires importées", en: "imported pasta" } },
  { prefixes: ["2104"], taux: 0.1, produit: { fr: "préparations pour soupes ou bouillons", en: "soup and stock preparations" } },
  { prefixes: ["1507", "1508", "1509", "1510", "1511", "1512", "1513", "1514", "1515", "1516", "1517"], taux: 0.01, produit: { fr: "huiles et corps gras alimentaires", en: "edible oils and fats" } },
  { prefixes: ["0901", "0902", "2101.1", "2101.2"], taux: 0.1, produit: { fr: "café, thé", en: "coffee, tea" } },
  { prefixes: ["3303", "3304", "3305", "3306", "3307"], taux: 0.15, produit: { fr: "parfumerie et cosmétiques", en: "perfumery and cosmetics" } },
  { prefixes: ["3923.21", "3923.29"], taux: 0.05, produit: { fr: "sachets en matière plastique", en: "plastic bags" } },
  { prefixes: ["2515.1", "7102", "7103", "7108.1"], taux: 0.1, produit: { fr: "marbre, or et pierres précieuses", en: "marble, gold and precious stones" } },
];

export function produitSpecifiqueBenin(code: string) {
  return PRODUITS_SPECIFIQUES.find((a) => a.prefixes.some((p) => code.startsWith(p))) ?? null;
}

/** CGI, art. 229-2-a : produits médicaux exonérés, codes tels qu'imprimés dans le code (zéros finaux retirés). */
const MEDICAUX = [
  "2801.2", "2804.4", "2918.22", "2930.4", "2932.21", "2936", "2937.1", "2937.21", "2937.22", "2937.29", "2937.91", "2937.92",
  "2938.1", "2939.1", "2939.21", "2939.41", "2939.42", "2939.5", "2939.61", "2939.62", "2939.63", "2939.7", "2940", "2941", "2942",
  "3001", "3002", "3003", "3004", "3005", "3006.1", "3006.2", "3006.3", "3006.4", "3006.5", "3006.6", "3701.10.1", "3702.1", "3821",
  "3822", "3924.90.1", "3924.90.2", "4014.1", "4014.90.2", "4015.11", "6304.91.00.1", "7015.1", "7017.1", "7017.2", "8419.2", "8713",
  "8714.2", "9011", "9012", "9018", "9021", "9022", "9025.11",
];
/** CGI, art. 229-2-b, 5, 6, 7, 17 et 18 : produits nommés sans code ; rattachement aux codes le nôtre. */
const NOMMES: Array<{ prefixes: string[]; produit: Bi }> = [
  { prefixes: ["1001", "1002", "1003", "1004", "1005", "1007", "1008"], produit: { fr: "céréales autres que le riz", en: "cereals other than rice" } },
  { prefixes: ["0701", "0714"], produit: { fr: "tubercules et racines", en: "tubers and roots" } },
  { prefixes: ["0713", "1201", "1202", "1207.40"], produit: { fr: "légumineuses, soja, arachide, sésame", en: "pulses, soya, groundnuts, sesame" } },
  { prefixes: ["0702", "0703", "0704", "0705", "0706", "0707", "0708", "0709"], produit: { fr: "légumes frais", en: "fresh vegetables" } },
  { prefixes: ["0407"], produit: { fr: "œufs en coquille", en: "eggs in shell" } },
  { prefixes: ["0302", "0303", "0305"], produit: { fr: "poisson non transformé", en: "unprocessed fish" } },
  { prefixes: ["0401"], produit: { fr: "lait non transformé", en: "unprocessed milk" } },
  { prefixes: ["4901"], produit: { fr: "livres", en: "books" } },
  { prefixes: ["4902"], produit: { fr: "journaux et périodiques", en: "newspapers and periodicals" } },
  { prefixes: ["4907"], produit: { fr: "timbres et valeurs similaires", en: "stamps and similar items" } },
  { prefixes: ["8541.4"], produit: { fr: "dispositifs photosensibles, cellules photovoltaïques et diodes émettrices de lumière", en: "photosensitive devices, photovoltaic cells and light-emitting diodes" } },
];
/** Exonérés sous condition, ou dont le code n'est pas sûr : l'utilisateur coche la case. */
const PEUT_ETRE: Array<{ prefixes: string[]; produit: Bi }> = [
  { prefixes: ["3923.9", "3924.90.9", "7013.99"], produit: { fr: "certains articles médicaux (poches d'urine, bassins, biberons)", en: "some medical items (urine bags, bedpans, feeding bottles)" } },
  { prefixes: ["0201", "0203", "0204", "0206", "0207"], produit: { fr: "viande, seulement à l'état frais", en: "meat, only when fresh" } },
  { prefixes: ["0304"], produit: { fr: "filets de poisson, si non transformés", en: "fish fillets, if unprocessed" } },
  { prefixes: ["1905"], produit: { fr: "pain", en: "bread" } },
  { prefixes: ["2711.12", "2711.13", "2711.19"], produit: { fr: "gaz, s'il est à usage domestique", en: "gas, if for household use" } },
  { prefixes: ["0102", "0103", "0104", "0105"], produit: { fr: "animaux, s'ils sont reproducteurs", en: "animals, if for breeding" } },
  { prefixes: ["2302", "2303", "2304", "2305", "2306", "2307", "2308"], produit: { fr: "déchets des industries alimentaires", en: "food industry waste" } },
];

export type RegimeTvaBenin = { regime: "exonere" | "peut-etre"; produit: Bi } | null;

export function regimeTvaBenin(code: string): RegimeTvaBenin {
  if (MEDICAUX.some((p) => code.startsWith(p))) return { regime: "exonere", produit: { fr: "produit médical", en: "medical product" } };
  const nomme = NOMMES.find((n) => n.prefixes.some((p) => code.startsWith(p)));
  if (nomme) return { regime: "exonere", produit: nomme.produit };
  const pe = PEUT_ETRE.find((n) => n.prefixes.some((p) => code.startsWith(p)));
  return pe ? { regime: "peut-etre", produit: pe.produit } : null;
}
