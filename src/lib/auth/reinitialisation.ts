/**
 * Réinitialisation du mot de passe — règles pures (sans base ni réseau).
 */

/** Même exigence qu'à l'inscription (route /api/v1/auth/register). */
export const MOT_DE_PASSE_MIN = 10;

/** Durée de validité d'un lien de réinitialisation. */
export const DUREE_LIEN_MS = 15 * 60 * 1000;

/** Message d'erreur, ou null si le nouveau mot de passe est acceptable. */
export function erreurNouveauMotDePasse(motDePasse: string, confirmation: string): string | null {
  if (motDePasse.length < MOT_DE_PASSE_MIN) {
    return `Le mot de passe doit contenir au moins ${MOT_DE_PASSE_MIN} caractères.`;
  }
  if (motDePasse !== confirmation) return "Les deux mots de passe ne correspondent pas.";
  return null;
}

/** Le jeton enregistré existe-t-il et n'a-t-il pas expiré ? */
export function jetonEncoreValide(
  jetonEnregistre: string | null | undefined,
  expiration: Date | null | undefined,
  maintenant: Date = new Date(),
): boolean {
  return Boolean(jetonEnregistre) && expiration instanceof Date && expiration.getTime() > maintenant.getTime();
}

/** URL de base de l'application : variable d'environnement, sinon l'origine de la requête. */
export function urlApplication(variable: string | undefined, origineRequete: string): string {
  const base = (variable && variable.trim()) || origineRequete;
  return base.replace(/\/+$/, "");
}

export function lienReinitialisation(base: string, jeton: string, userId: string): string {
  const params = new URLSearchParams({ token: jeton, uid: userId });
  return `${base}/reset-password?${params.toString()}`;
}
