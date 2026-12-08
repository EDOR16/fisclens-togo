// Module pur (sans Prisma) : utilisable côté client.

/**
 * Date de retour à un solde positif, ou la raison de son absence.
 * Ne renvoie jamais une date inventée.
 */
export function retourSoldePositif(
  soldeInitial: number | null | undefined,
  breakEvenDate: string | null | undefined,
  joursProjetes = 90
): { date: string | null; raison: string | null } {
  if (breakEvenDate) return { date: breakEvenDate, raison: null };
  if (soldeInitial === null || soldeInitial === undefined) {
    return { date: null, raison: "Aucun solde bancaire comptabilisé : pas de point de départ" };
  }
  if (soldeInitial >= 0) return { date: null, raison: "Le solde de départ est déjà positif" };
  return { date: null, raison: `Le solde projeté reste négatif sur les ${joursProjetes} jours` };
}
