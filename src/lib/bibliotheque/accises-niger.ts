type Bi = { fr: string; en: string };
type Taxe = { prefixes: string[]; sauf?: string[]; taux: number; produit: Bi; note?: Bi };

const commence = (code: string, prefixes: readonly string[] = []) => prefixes.some((p) => code.startsWith(p));

const CODE_ANCIEN: Bi = {
  fr: "Le CGI donne un code d'une ancienne nomenclature : le code 2022 retenu ici est notre équivalent, à confirmer.",
  en: "The tax code gives a code from an older nomenclature: the 2022 code used here is our equivalent, to be confirmed.",
};
const SANS_CODE: Bi = {
  fr: "La loi nomme ce produit sans donner son code : le rattachement de ce code est à confirmer.",
  en: "The law names this product without giving its code: the match for this code needs confirming.",
};

/** Huiles végétales alimentaires : la loi ne donne pas de code (« Ex chapitre 15 », « huile alimentaire »). */
const HUILES = ["1507", "1508", "1509", "1510", "1511", "1512", "1513", "1514", "1515.21", "1515.29", "1515.50", "1515.90"];
const HUILES_NON_ALIMENTAIRES = ["1511.90.10"];

/** Droits d'accises : CGI 2026, art. 369. */
const ACCISES: Taxe[] = [
  { prefixes: ["2202.99.10"], taux: 0.2, produit: { fr: "boissons énergisantes", en: "energy drinks" }, note: SANS_CODE },
  { prefixes: ["2202.10"], taux: 0.15, produit: { fr: "boissons non alcoolisées", en: "non-alcoholic beverages" } },
  { prefixes: ["2202.91", "2202.99.90"], taux: 0.15, produit: { fr: "boissons non alcoolisées", en: "non-alcoholic beverages" }, note: CODE_ANCIEN },
  { prefixes: ["2201.10"], taux: 0.15, produit: { fr: "eau minérale importée", en: "imported mineral water" }, note: SANS_CODE },
  { prefixes: ["2203", "2204", "2205", "2206"], taux: 0.45, produit: { fr: "bières, vins et autres boissons fermentées", en: "beer, wine and other fermented beverages" } },
  { prefixes: ["2208"], taux: 0.5, produit: { fr: "eaux-de-vie, liqueurs et spiritueux", en: "spirits and liqueurs" } },
  {
    prefixes: ["2402", "2403", "2404"],
    taux: 0.5,
    produit: { fr: "tabacs et cigarettes", en: "tobacco and cigarettes" },
    note: {
      fr: "Cigarettes : la base de l'accise ne peut pas être inférieure à 500 FCFA par paquet de 20, 100 FCFA par tige hors paquet de 20 ou 1 000 FCFA par kg en vrac (CGI, art. 372). Ce minimum n'est pas vérifié ici.",
      en: "Cigarettes: the excise base cannot be lower than 500 FCFA per pack of 20, 100 FCFA per stick outside packs of 20, or 1,000 FCFA per kg in bulk (tax code, art. 372). This minimum is not checked here.",
    },
  },
  { prefixes: ["8543.40.10"], taux: 0.5, produit: { fr: "cigarettes électroniques", en: "electronic cigarettes" } },
  { prefixes: [...HUILES, "1516.20", "1517"], sauf: HUILES_NON_ALIMENTAIRES, taux: 0.15, produit: { fr: "huiles et corps gras alimentaires", en: "edible oils and fats" }, note: SANS_CODE },
  { prefixes: ["0802.70"], taux: 0.2, produit: { fr: "noix de cola", en: "kola nuts" } },
  { prefixes: ["3303", "3304", "3305", "3307"], taux: 0.2, produit: { fr: "parfumerie et cosmétiques", en: "perfumery and cosmetics" } },
  { prefixes: ["0901"], taux: 0.2, produit: { fr: "café", en: "coffee" } },
  { prefixes: ["2101.12"], taux: 0.2, produit: { fr: "préparations à base d'extraits de café", en: "preparations based on coffee extracts" } },
  { prefixes: ["2101.11", "2101.30"], taux: 0.15, produit: { fr: "extraits et succédanés de café", en: "coffee extracts and substitutes" } },
  { prefixes: ["0902", "2101.20"], taux: 0.15, produit: { fr: "thé", en: "tea" } },
  { prefixes: ["8703"], taux: 0.05, produit: { fr: "véhicules de tourisme", en: "passenger vehicles" } },
  { prefixes: ["3923.21", "3923.29"], taux: 0.1, produit: { fr: "sachets en matière plastique", en: "plastic bags" }, note: SANS_CODE },
];
export const acciseNiger = (code: string): Taxe | null => ACCISES.find((t) => commence(code, t.prefixes) && !commence(code, t.sauf)) ?? null;

/** Produits exonérés de TVA à l'importation : CGI, art. 322, rédaction du 21/08/2026. */
const EXONERES = [
  ...["0401", "0701", "0714", "10", "1106.20", "1901.10", "2207.10.10", "2501", "2705", "2710.19.12", "2711.13", "2936", "2939.20", "2941", "30"],
  ...["3701.10", "3702.10", "3808.92", "4014", "4015.12", "4206", "4901.99.10", "4902", "4907", "8413.91.20", "8413.91.90", "8413.92", "8419.20"],
  ...["8701.10", "8713", "8714.20", "9011", "9012", "9018", "9019", "9020", "9021", "9022.12", "9022.13", "9022.14", "9022.21", "9402.10.10", "9402.90"],
];
/** Riz autre que paddy : exonéré, sauf le « riz de luxe », que la loi ne définit pas. */
const RIZ = ["1006.20", "1006.30", "1006.40"];
/** Codes dont une partie seulement est exonérée. */
const EXONERES_EN_PARTIE = ["8424.90", "9022.30", "9022.90", "9402.10.90"];
/** TVA à 5 % : CGI, art. 336. La loi nomme les produits sans code. */
const REDUITS = ["1701", ...HUILES, "2309.90", "0402", "1101", "1102.20", "1102.90"];
const REDUITS_PEUT_ETRE = ["0403", "0404", "1901.90.10", "1901.90.20", "2302", "2303", "2304", "2305", "2306", "2308"];

export type RegimeTvaNiger = "riz" | "exonere" | "partiel" | "reduit" | "reduit-partiel" | "normal";
export function regimeTvaNiger(code: string): RegimeTvaNiger {
  if (commence(code, RIZ)) return "riz";
  if (commence(code, EXONERES)) return "exonere";
  if (commence(code, EXONERES_EN_PARTIE)) return "partiel";
  if (commence(code, REDUITS) && !commence(code, HUILES_NON_ALIMENTAIRES)) return "reduit";
  return commence(code, REDUITS_PEUT_ETRE) ? "reduit-partiel" : "normal";
}
export const tvaNiger = (code: string): number => {
  const r = regimeTvaNiger(code);
  return r === "riz" || r === "exonere" ? 0 : r === "reduit" ? 0.05 : 0.19;
};

/** Taxe intérieure sur les produits pétroliers importés : CGI, art. 384, codes ramenés à la nomenclature 2022. */
const TIPP: Array<{ prefixes: string[]; montant: number; unite: "l" | "kg" }> = [
  { prefixes: ["2710.12.40"], montant: 75, unite: "l" },
  { prefixes: ["2710.19.21"], montant: 29, unite: "l" },
  { prefixes: ["2710.19.11"], montant: 30, unite: "l" },
  { prefixes: ["2710.12.30"], montant: 85, unite: "l" },
  { prefixes: ["2710.19.33"], montant: 480, unite: "kg" },
  { prefixes: ["2710.19.31", "2710.19.32", "2710.19.39"], montant: 450, unite: "kg" },
];
export const tippNiger = (code: string) => TIPP.find((t) => commence(code, t.prefixes)) ?? null;

/** Neuf ou usagé : le tarif réserve un code à chaque cas pour les véhicules de transport. */
const TRANSPORT_NEUF = [
  ...["21", "22", "23", "24", "29"].map((n) => `8701.${n}.10`),
  ...["10", "20", "30", "40", "90"].map((n) => `8702.${n}.1`),
  ...["21", "22", "23", "31", "32", "41", "42", "43", "51", "52", "60"].map((n) => `8704.${n}.1`),
];
export const estTransportNeuf = (code: string) => commence(code, TRANSPORT_NEUF);

const A_MONTER = /démonté|non monté/;
/** Prélèvement du FSSP (ordonnance n° 2025-35) : catégories et taux publiés par GTAI, agence publique allemande. Codes : notre rattachement. */
const FSSP: Taxe[] = [
  { prefixes: ["2203", "2204", "2205", "2206", "2207", "2208", "2202.91", "2202.99.10", "3303", "3304", "3305", "3307"], taux: 0.12, produit: { fr: "boissons alcoolisées, bière sans alcool, boissons énergisantes, cosmétiques et parfums", en: "alcoholic beverages, alcohol-free beer, energy drinks, cosmetics and perfume" } },
  { prefixes: ["2009", "2104", "8418.10", "8418.2", "8418.30", "8418.40", "8418.50"], taux: 0.1, produit: { fr: "jus de fruits, soupes et bouillons, réfrigérateurs", en: "fruit juice, soups and stock, refrigerators" } },
  { prefixes: ["2402", "2403", "2404", "8543.40.10"], taux: 0.07, produit: { fr: "tabacs et cigarettes", en: "tobacco and cigarettes" } },
  { prefixes: [...TRANSPORT_NEUF, "2201.10", "9401", "9403"], taux: 0.05, produit: { fr: "véhicules neufs, eaux minérales et gazeuses, meubles", en: "new vehicles, mineral and sparkling water, furniture" } },
  { prefixes: ["8703", "3923.10", "3923.2", "3923.30", "3923.50", "3923.90"], taux: 0.03, produit: { fr: "voitures de tourisme, sachets et emballages en plastique", en: "passenger cars, plastic bags and packaging" } },
];
export const prelevementFssp = (code: string, libelle: string): Taxe | null => (A_MONTER.test(libelle) ? null : FSSP.find((t) => commence(code, t.prefixes)) ?? null);

/** Emballages plastiques : taxe de protection de l'environnement de 40 % (CGI, art. 430) ; liste des produits fixée par un texte non trouvé. */
export const emballagePlastique = (code: string) => commence(code, ["3923.10", "3923.2", "3923.30", "3923.50", "3923.90"]);
/** Matériel agricole : exonération de la LF 2023, art. 47, selon une liste réglementaire non trouvée. */
export const materielAgricole = (code: string) => commence(code, ["8432", "8433", "8434", "8436", "8437", "8413", "8424.41", "8424.49", "8424.82", "8701.10", "8701.91", "8701.92", "8701.93", "8701.94", "8701.95"]);

export const PREFIXES_NIGER = { ACCISES, EXONERES, RIZ, EXONERES_EN_PARTIE, REDUITS, REDUITS_PEUT_ETRE, TIPP, FSSP };
