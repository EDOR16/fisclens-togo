/**
 * Comptes et dossiers d'essai, à ne pas présenter comme des clients dans l'espace du propriétaire.
 * Rien n'est supprimé : ces comptes continuent de fonctionner. Pour en ajouter ou en retirer un,
 * modifier la liste ci-dessous.
 */
import { DOSSIER_INTERNE } from "@/lib/admin/commercial";

const ADRESSES_ESSAI = new Set([
  "gerant@stcs.tg", // jeu de démonstration (prisma/seed)
  "cabinet@fisclens.tg",
  "admin@autoplus.tg", // ventes générées AutoPlus Togo
  "essay1sarl@gmail.com",
  "edorhonore02@gmail.com", // deuxième compte du propriétaire
]);
/** Domaine utilisé par les tests automatiques d'inscription. */
const DOMAINE_ESSAI = "@fisc-togo.tg";
const DOSSIER_DEMO = "tenant-demo-stcs";

export function estCompteEssai(email: string): boolean {
  const e = email.trim().toLowerCase();
  return ADRESSES_ESSAI.has(e) || e.endsWith(DOMAINE_ESSAI);
}

export type DossierMembres = { id: string; userTenants: Array<{ user: { email: string; isSuperAdmin: boolean } }> };

/**
 * Dossiers qui ne sont pas ceux d'un client : dossier interne, démonstration, et dossiers dont
 * tous les membres sont des comptes d'essai ou le propriétaire. Un dossier sans aucun membre
 * est gardé : il peut venir d'un vrai client dont le compte a été supprimé.
 */
export function dossiersHorsClients(dossiers: DossierMembres[]): string[] {
  return dossiers
    .filter(
      (d) =>
        d.id === DOSSIER_INTERNE ||
        d.id === DOSSIER_DEMO ||
        (d.userTenants.length > 0 && d.userTenants.every(({ user }) => user.isSuperAdmin || estCompteEssai(user.email)))
    )
    .map((d) => d.id);
}
