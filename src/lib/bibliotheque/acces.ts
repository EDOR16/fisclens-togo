/**
 * Accès à la bibliothèque : une partie ouverte à tous, le reste aux abonnés.
 *
 * Ouvert : liste des États, fiche « en bref » (administration, impôts, TVA et IS,
 * textes de référence) et comparateur sur les thèmes gratuits.
 * Abonnés : tous les thèmes du comparateur et le détail des règles de chaque pays.
 */

/** Un abonnement est actif tant que sa date de fin payée n'est pas passée. */
export function abonnementActif(abonnementFin: Date | string | null | undefined, maintenant: Date = new Date()): boolean {
  if (!abonnementFin) return false;
  const fin = abonnementFin instanceof Date ? abonnementFin : new Date(abonnementFin);
  return !Number.isNaN(fin.getTime()) && fin.getTime() >= maintenant.getTime();
}

/** L'utilisateur a-t-il accès à la partie abonnés ? Un seul dossier abonné suffit. */
export function accesBibliothequeComplet(
  dossiers: ReadonlyArray<{ abonnementFin: Date | string | null }>,
  superAdmin = false,
  maintenant: Date = new Date()
): boolean {
  return superAdmin || dossiers.some((d) => abonnementActif(d.abonnementFin, maintenant));
}
