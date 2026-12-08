/**
 * Formatage monétaire intelligent pour les grandes valeurs FCFA.
 * Ex: 278238700000 → "278,2 Mds FCFA"
 *     1234567      → "1,23 M FCFA"
 *     45600        → "45 600 FCFA"
 */
export function formatFcfaSmart(value: number | undefined | null): string {
  if (value === undefined || value === null || !Number.isFinite(value)) return "0 FCFA";
  const abs = Math.abs(value);
  const sign = value < 0 ? "-" : "";

  if (abs >= 1_000_000_000) {
    return `${sign}${(abs / 1_000_000_000).toFixed(1).replace(".", ",")} Mds FCFA`;
  }
  if (abs >= 1_000_000) {
    return `${sign}${(abs / 1_000_000).toFixed(2).replace(".", ",")} M FCFA`;
  }
  if (abs >= 1_000) {
    return `${sign}${Math.round(abs).toLocaleString("fr-FR")} FCFA`;
  }
  return `${sign}${Math.round(abs)} FCFA`;
}

/**
 * Formatage compact sans unité (pour les axes de graphiques), à la française :
 * 800000000 → "800 M", 1250000000 → "1,3 Mds". Valeur absente → "—".
 * L'espace avant l'unité est insécable : les graphiques (recharts) coupent les
 * libellés d'axe sur les espaces ordinaires, ce qui mettait « Mds » à la ligne.
 */
export function formatFcfaCompact(value: number | undefined | null): string {
  if (value === undefined || value === null || !Number.isFinite(value)) return "—";
  const abs = Math.abs(value);
  const sign = value < 0 ? "-" : "";
  const fr = (n: number, dec: number) => n.toLocaleString("fr-FR", { maximumFractionDigits: dec });
  const nbsp = String.fromCharCode(0xa0); // espace insécable
  if (abs >= 1_000_000_000) return `${sign}${fr(abs / 1_000_000_000, 1)}${nbsp}Mds`;
  if (abs >= 1_000_000) return `${sign}${fr(abs / 1_000_000, 1)}${nbsp}M`;
  if (abs >= 1_000) return `${sign}${fr(Math.round(abs / 1_000), 0)}${nbsp}k`;
  return `${sign}${Math.round(abs)}`;
}
