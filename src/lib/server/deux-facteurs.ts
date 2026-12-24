/** Champs du compte qui décident de la double authentification. */
type Compte = { require2fa: boolean; twoFaSecret: string | null; backupCodes: string | null };

export type EtatDoubleAuth = "ACTIVE" | "A_CONFIGURER" | "INACTIVE";

/**
 * Faut-il demander un code à la connexion ? Oui dès qu'il existe de quoi le
 * vérifier. Un compte Cabinet dont la 2FA est exigée mais jamais configurée n'a
 * aucun code possible : le lui demander le bloquerait définitivement.
 */
export function codeExige(c: Compte): boolean {
  return c.require2fa && !!(c.twoFaSecret || c.backupCodes);
}

/**
 * État affiché à l'utilisateur. Les codes de secours ne sont créés qu'à la
 * confirmation du premier code : sans eux, la configuration n'est pas terminée.
 */
export function etatDoubleAuth(c: Compte): EtatDoubleAuth {
  if (!c.require2fa) return "INACTIVE";
  return c.backupCodes ? "ACTIVE" : "A_CONFIGURER";
}
