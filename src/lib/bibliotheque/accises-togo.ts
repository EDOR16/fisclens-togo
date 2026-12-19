type Bi = { fr: string; en: string };

/** Article 243 du CGI (LF 2025). L'article nomme des produits, pas des codes : le rattachement aux codes est le nôtre. */
const ACCISES: Array<{ prefixes: string[]; taux: number; produit: Bi }> = [
  { prefixes: ["2202.91", "2203", "2206.00.10"], taux: 0.2, produit: { fr: "bières", en: "beer" } },
  { prefixes: ["2204", "2205", "2206.00.9", "2208"], taux: 0.6, produit: { fr: "autres boissons alcoolisées", en: "other alcoholic beverages" } },
  { prefixes: ["2202.10", "2202.99"], taux: 0.1, produit: { fr: "boissons gazeuses, énergisantes ou sucrées", en: "fizzy, energy or sweetened drinks" } },
  { prefixes: ["2009"], taux: 0.05, produit: { fr: "autres boissons non alcoolisées", en: "other non-alcoholic beverages" } },
  { prefixes: ["2402", "2403", "2404"], taux: 0.5, produit: { fr: "tabacs", en: "tobacco" } },
  { prefixes: ["1101"], taux: 0.01, produit: { fr: "farine de blé", en: "wheat flour" } },
  { prefixes: ["1507", "1508", "1509", "1510", "1511", "1512", "1513", "1514", "1515", "1516", "1517"], taux: 0.01, produit: { fr: "huiles et corps gras alimentaires", en: "edible oils and fats" } },
  { prefixes: ["3303", "3304", "3305", "3306", "3307"], taux: 0.15, produit: { fr: "parfumerie et cosmétiques", en: "perfumery and cosmetics" } },
  { prefixes: ["0901"], taux: 0.1, produit: { fr: "café", en: "coffee" } },
  { prefixes: ["0902"], taux: 0.1, produit: { fr: "thé", en: "tea" } },
  { prefixes: ["2104.10"], taux: 0.15, produit: { fr: "bouillons alimentaires", en: "stock cubes and broths" } },
  { prefixes: ["3923.21", "3923.29"], taux: 0.05, produit: { fr: "sachets en plastique", en: "plastic bags" } },
  { prefixes: ["7102", "7103", "7106", "7108", "7110"], taux: 0.15, produit: { fr: "pierres et métaux précieux", en: "precious stones and metals" } },
];
export function acciseTogo(code: string) {
  return ACCISES.find((a) => a.prefixes.some((p) => code.startsWith(p))) ?? null;
}
