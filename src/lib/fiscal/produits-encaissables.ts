/**
 * Produits encaissables d'un exercice : base du minimum d'IS au Bénin (CGI art. 47-2).
 *
 * « L'ensemble des produits ayant effectivement donné lieu à un flux financier ou
 * monétaire ou étant susceptibles d'en donner lieu ». Le CGI exclut la production
 * immobilisée, la production stockée, les transferts de charges et les reprises
 * de provisions et d'amortissements.
 *
 * Correspondance SYSCOHADA retenue (à faire valider) :
 *   retenus : 70 ventes, 71 subventions d'exploitation, 75 autres produits,
 *             77 revenus financiers, 82 produits des cessions, 84 produits HAO,
 *             88 subventions d'équilibre ;
 *   exclus  : 72 production immobilisée, 73 variation des stocks, 78 et 79
 *             (transferts de charges, reprises), 86 reprises HAO, et les reprises
 *             de charges provisionnées 759, 779 et 849.
 */

const RETENUS = ["70", "71", "75", "77", "82", "84", "88"];
const EXCLUS = ["759", "779", "849"];

export function estProduitEncaissable(accountCode: string): boolean {
  return RETENUS.some((p) => accountCode.startsWith(p)) && !EXCLUS.some((p) => accountCode.startsWith(p));
}

/** Solde créditeur des comptes de produits encaissables (crédit − débit). */
export function produitsEncaissables(lignes: ReadonlyArray<{ accountCode: string; debit: number | string | { toString(): string }; credit: number | string | { toString(): string } }>): number {
  const total = lignes.filter((l) => estProduitEncaissable(l.accountCode)).reduce((s, l) => s + (Number(l.credit) - Number(l.debit)), 0);
  return Math.max(0, total);
}
