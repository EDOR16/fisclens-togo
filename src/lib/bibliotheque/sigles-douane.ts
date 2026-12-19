export const SIGLES_SN: Record<string, { fr: string; en: string }> = {
  TSP: { fr: "taxe spécifique (CGI du Sénégal, art. 411 à 444 quinquies)", en: "specific tax (Senegal tax code, art. 411 to 444 quinquies)" },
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
