type Bi = { fr: string; en: string };
/** `code2022` : ce que prévoit, pour le même produit, la table du code de l'IEC (loi n° 6/2022). */
type Taxe = { prefixes: string[]; taux: number; produit: Bi; note?: Bi; code2022?: { taux: number; minimum?: Bi } };

const commence = (code: string, prefixes: readonly string[] = []) => prefixes.some((p) => code.startsWith(p));

const parLitre = (n: string): Bi => ({ fr: `${n} FCFA par litre`, en: `${n.replace(" ", ",")} FCFA per litre` });
const VEHICULE_MIN: Bi = {
  fr: "150 000, 750 000 ou 1 500 000 FCFA par voiture, selon la ligne et la cylindrée",
  en: "150,000, 750,000 or 1,500,000 FCFA per car, depending on the line and engine size",
};
const TABAC_MIN: Bi = { fr: "650 FCFA (cigarettes) ou 3 000 FCFA (cigares) par 20 unités", en: "650 FCFA (cigarettes) or 3,000 FCFA (cigars) per 20 units" };
const SPIRITUEUX: Bi = { fr: "eaux-de-vie, liqueurs et spiritueux", en: "spirits and liqueurs" };

/**
 * IEC appliqué par la douane depuis le 01/05/2022 : ordre de service GDGA 7/22, qui reprend
 * la loi n° 1/2022, art. 22. Quand la page de l'ordre est illisible (bière, spiritueux, chasse),
 * le taux vient du tableau de la loi.
 */
const IEC: Taxe[] = [
  { prefixes: ["2009"], taux: 0.2, produit: { fr: "jus de fruits", en: "fruit juice" } },
  { prefixes: ["2202"], taux: 0.2, produit: { fr: "eaux gazéifiées et autres boissons non alcooliques", en: "aerated waters and other non-alcoholic beverages" }, code2022: { taux: 0.15, minimum: parLitre("275") } },
  { prefixes: ["2203", "2206"], taux: 0.4, produit: { fr: "bières et autres boissons fermentées", en: "beer and other fermented beverages" }, code2022: { taux: 0.3, minimum: parLitre("500") } },
  { prefixes: ["2204.10"], taux: 0.4, produit: { fr: "vins mousseux", en: "sparkling wine" }, code2022: { taux: 0.35, minimum: parLitre("1 500") } },
  { prefixes: ["2204.2"], taux: 0.4, produit: { fr: "vins", en: "wine" }, code2022: { taux: 0.35, minimum: parLitre("500") } },
  { prefixes: ["2205"], taux: 0.4, produit: { fr: "vermouths", en: "vermouth" }, code2022: { taux: 0.5, minimum: parLitre("3 000") } },
  { prefixes: ["2208.40"], taux: 0.4, produit: { fr: "rhum et eaux-de-vie de canne", en: "rum and cane spirits" }, code2022: { taux: 0.5, minimum: parLitre("5 000") } },
  { prefixes: ["2208"], taux: 0.45, produit: SPIRITUEUX, code2022: { taux: 0.5, minimum: parLitre("5 000") } },
  {
    prefixes: ["2207.20"],
    taux: 0.45,
    produit: SPIRITUEUX,
    note: {
      fr: "La douane classe ce code avec les spiritueux, mais le taux est illisible sur la page de l'ordre de service ; la loi n° 1/2022 ne cite que la position 22.08. Taux de 45 % à confirmer.",
      en: "Customs groups this code with spirits, but the rate is unreadable on the page of the service order; Law No. 1/2022 only names heading 22.08. The 45% rate needs confirming.",
    },
  },
  { prefixes: ["2401", "2403", "2404"], taux: 0.8, produit: { fr: "tabacs et produits du tabac", en: "tobacco and tobacco products" } },
  { prefixes: ["2402"], taux: 0.8, produit: { fr: "cigares et cigarettes", en: "cigars and cigarettes" }, code2022: { taux: 0.65, minimum: TABAC_MIN } },
  { prefixes: ["8703"], taux: 0.1, produit: { fr: "voitures de tourisme", en: "passenger cars" }, code2022: { taux: 0.1, minimum: VEHICULE_MIN } },
  { prefixes: ["3301", "3302", "3303", "3304", "3305", "3306", "3307"], taux: 0.25, produit: { fr: "parfumerie et cosmétiques", en: "perfumery and cosmetics" }, code2022: { taux: 0.15 } },
  { prefixes: ["9302", "9303", "9304", "9305", "9306.2", "9306.30"], taux: 0.4, produit: { fr: "armes et munitions", en: "arms and ammunition" }, code2022: { taux: 0.4, minimum: { fr: "10 000 FCFA par unité", en: "10,000 FCFA per unit" } } },
  { prefixes: ["3923.21", "3923.29"], taux: 0.1, produit: { fr: "sacs en matière plastique", en: "plastic bags" } },
  { prefixes: ["0901", "0902"], taux: 0.05, produit: { fr: "café et thé", en: "coffee and tea" } },
];
export const iecGuineeBissau = (code: string): Taxe | null => IEC.find((t) => commence(code, t.prefixes)) ?? null;

/** Produits taxés par le seul code de l'IEC (loi n° 6/2022) : absents de l'ordre de service de la douane. Codes : sauf l'eau, notre rattachement. */
const IEC_CODE_SEUL: Taxe[] = [
  { prefixes: ["2201.10"], taux: 0.15, produit: { fr: "eau minérale gazeuse", en: "sparkling mineral water" } },
  { prefixes: ["3601", "3602", "3603", "3604"], taux: 0.25, produit: { fr: "poudres, explosifs et articles de pyrotechnie", en: "powders, explosives and pyrotechnics" } },
  { prefixes: ["7108"], taux: 0.1, produit: { fr: "lingots d'or", en: "gold bars" } },
  { prefixes: ["7102", "7103"], taux: 0.1, produit: { fr: "pierres précieuses", en: "precious stones" } },
];
export const iecCodeSeul = (code: string): Taxe | null => IEC_CODE_SEUL.find((t) => commence(code, t.prefixes)) ?? null;

/** Essence et gasoil : ordre de service GDGA 12/25 (arrêté conjoint du 01/09/2025). Base en FCFA par litre. */
const CARBURANTS: Array<{ prefixes: string[]; iec: number; base: number; fonds: number }> = [
  { prefixes: ["2710.12.40", "2710.12.50"], iec: 0.15, base: 420.85, fonds: 0.04 },
  { prefixes: ["2710.19.21"], iec: 0.1, base: 429.04, fonds: 0.04 },
  { prefixes: ["2710.12.90"], iec: 0, base: 20.02, fonds: 0 },
];
export const carburantGuineeBissau = (code: string) => CARBURANTS.find((t) => commence(code, t.prefixes)) ?? null;

/** Taxe de développement urbain durable, 2 % : loi n° 1/2022, art. 21 ; codes de l'ordre de service GDGA 11/21. */
const TDUS = [
  ...["2523", "6904.10", "6905", "6906", "6907", "6910", "7210.41", "7215", "7216", "7222", "7228", "7307", "7314"],
  ...["2522", "3208", "3209", "3917", "3922", "3925", "6810", "7317", "8301.40", "8302"],
];
const TDUS_PEUT_ETRE = ["8544.42", "8544.49"];
export const tdusGuineeBissau = (code: string): "oui" | "peut-etre" | "non" => (commence(code, TDUS) ? "oui" : commence(code, TDUS_PEUT_ETRE) ? "peut-etre" : "non");

/** Exonérés d'IVA : code de l'IVA, annexe II et art. 13 ; codes ramenés à la nomenclature 2022. */
const EXONERES = [
  ...["2936", "2937", "2938.10", "2939.11", "2939.19", "2939.20", "2939.30", "2939.4", "2939.5", "2939.6", "2940", "2941", "2942", "30"],
  ...["3701.10", "3702.10", "3821", "3822", "4014.10", "4014.90.20", "4015.12", "6304.20", "7015.10", "9012.90", "9018", "9021", "9022.12", "9022.13", "9022.14", "2711.13"],
];
/** Exonérés en partie, ou exonérés avant l'IVA (ordre de service GDGA 37/18) et absents de l'annexe imprimée, qui a des trous. */
const EXONERES_PEUT_ETRE = [
  ...["2711.12", "2711.19", "3923.90", "3924.90", "6304.91", "2938.90", "2939.7", "2939.80", "4014.90.10", "7017.10", "7017.20", "8419.20"],
  ...["8713", "8714.20", "9011", "9012.10", "9022.21", "9022.30", "9022.90", "9025.11"],
];
/** IVA à 10 % : code de l'IVA, annexe I, qui ne donne pas de codes. Rattachement : ordre de service GDGA 37/18, et le nôtre. */
const REDUITS = [
  ...["1006", "1101", "1102", "1905.10", "31", "01", "3808", "1209", "0601", "8701.10", "8432", "8433", "8434", "8435", "8436", "8424.41", "8424.49", "8424.82"],
  ...["8541.42", "8541.43", "8419.12", "8471", "8473.30", "8443.3", "8528.42", "8528.52", "8528.62", "4901", "4902", "4903", "8424.10", "8705.30"],
];
const REDUITS_PEUT_ETRE = [
  ...["1103", "1104", "1105", "1106", "1208", "1214.10", "1901", "1905.40", "1905.90", "0602", "1201.10", "1202.30", "8701.9", "4904", "4905", "4906", "4907"],
  ...["8501.7", "8501.80", "8443.9", "8517.62", "3215.11", "3215.19", "8531.10"],
];

export type RegimeIva = "exonere" | "exonere-peut-etre" | "reduit" | "reduit-peut-etre" | "normal";
export function regimeIvaGuineeBissau(code: string): RegimeIva {
  if (commence(code, EXONERES)) return "exonere";
  if (commence(code, EXONERES_PEUT_ETRE)) return "exonere-peut-etre";
  if (commence(code, REDUITS)) return "reduit";
  return commence(code, REDUITS_PEUT_ETRE) ? "reduit-peut-etre" : "normal";
}
export const ivaGuineeBissau = (code: string): number => {
  const r = regimeIvaGuineeBissau(code);
  return r === "exonere" ? 0 : r === "reduit" ? 0.1 : 0.19;
};

/** Valeurs de référence retenues par la douane, en FCFA par kg : ordres de service GDGA 22/23 (riz) et 5/21. */
const VALEURS_REFERENCE: Array<{ prefixes: string[]; parKg: number; source: string }> = [
  { prefixes: ["1006.30", "1006.40"], parKg: 100, source: "GDGA 22/23" },
  { prefixes: ["1101"], parKg: 200, source: "GDGA 5/21" },
  { prefixes: ["1701"], parKg: 330, source: "GDGA 5/21" },
];
export const valeurReference = (code: string) => VALEURS_REFERENCE.find((t) => commence(code, t.prefixes)) ?? null;

export const PREFIXES_GUINEE_BISSAU = { IEC, IEC_CODE_SEUL, CARBURANTS, TDUS, TDUS_PEUT_ETRE, EXONERES, EXONERES_PEUT_ETRE, REDUITS, REDUITS_PEUT_ETRE, VALEURS_REFERENCE };
