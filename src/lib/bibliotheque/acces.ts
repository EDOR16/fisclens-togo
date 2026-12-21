/**
 * Accès à la bibliothèque. Pour le moment, tout est ouvert à tous, sans compte ni
 * abonnement : ABONNEMENT_BIBLIOTHEQUE est à false. Le remettre à true rétablit
 * la partie réservée aux abonnés décrite ci-dessous (serveur et affichage).
 *
 * Ouvert : liste des États, fiche « en bref » (administration, impôts, TVA et IS,
 * textes de référence) et comparateur sur les thèmes gratuits.
 * Abonnés : tous les thèmes du comparateur et le détail des règles de chaque pays.
 */

/** Interrupteur de l'abonnement dans la bibliothèque (décision du 21/12/2026 : suspendu). */
export const ABONNEMENT_BIBLIOTHEQUE: boolean = false;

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
