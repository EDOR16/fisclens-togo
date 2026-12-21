export const SIGLES_SN: Record<string, { fr: string; en: string }> = {
  TSP: { fr: "taxe spécifique (CGI du Sénégal, art. 411 à 444 quinquies)", en: "specific tax (Senegal tax code, art. 411 to 444 quinquies)" },
};
export const SIGLES_BF: Record<string, { fr: string; en: string }> = {
  TS: { fr: "taxe sur le produit (CGI du Burkina Faso, art. 354 à 382-1)", en: "tax on the product (Burkina Faso tax code, art. 354 to 382-1)" },
};
export const SIGLES_GW: Record<string, { fr: string; en: string }> = {
  IEC: { fr: "accise, « imposto especial de consumo » (Guinée-Bissau)", en: "excise duty, “imposto especial de consumo” (Guinea-Bissau)" },
  TDUS: { fr: "taxe de développement urbain durable (Guinée-Bissau)", en: "sustainable urban development tax (Guinea-Bissau)" },
};
export const SIGLES_NE: Record<string, { fr: string; en: string }> = {
  TIPP: { fr: "taxe intérieure sur les produits pétroliers (Niger, par litre ou par kg)", en: "domestic tax on petroleum products (Niger, per litre or kg)" },
};
export const SIGLES_ML: Record<string, { fr: string; en: string }> = {
  ISCP: { fr: "impôt spécial sur certains produits (décret n° 2025-0732 du Mali)", en: "special tax on certain products (Mali, Decree No. 2025-0732)" },
};
export const SIGLES_TG: Record<string, { fr: string; en: string }> = {
  ACC: { fr: "droit d'accise (CGI du Togo, art. 243)", en: "excise duty (Togo tax code, art. 243)" },
};

/**
 * Sigles des taxes ivoiriennes dont le sens a été trouvé dans un texte officiel.
 * Les autres restent affichés par leur sigle seul : le tarif n'a pas de légende.
 */
export const SIGLES_CI: Record<string, { fr: string; en: string }> = {
  TUB: { fr: "taxe spécifique unique", en: "single specific tax" },
  TUF: { fr: "taxe spécifique unique, Fonds d'entretien routier", en: "single specific tax, Road Maintenance Fund" },
  TSB: { fr: "taxe spéciale sur les boissons", en: "special tax on beverages" },
  PSV: { fr: "prélèvement sur les viandes", en: "levy on meat" },
  TCI: { fr: "taxe conjoncturelle à l'importation", en: "cyclical import tax" },
};
