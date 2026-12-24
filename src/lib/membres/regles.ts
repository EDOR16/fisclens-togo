/** Règles des membres d'un dossier, partagées par le serveur et la page. */
import { z } from "zod";

/** ADMIN_SYS n'est jamais attribuable depuis un dossier. */
export const ROLES_MEMBRE = ["GERANT", "COMPTABLE", "CABINET", "LECTURE"] as const;
export type RoleMembre = (typeof ROLES_MEMBRE)[number];

export const LIBELLES_ROLE: Record<RoleMembre, { nom: string; droits: string }> = {
  GERANT: { nom: "Gérant", droits: "Tout, y compris les membres et l'abonnement" },
  COMPTABLE: { nom: "Comptable", droits: "Saisit les écritures et prépare les déclarations" },
  CABINET: { nom: "Cabinet", droits: "Tout, sauf la gestion des membres" },
  LECTURE: { nom: "Lecture seule", droits: "Consulte sans rien modifier" },
};

export const DUREE_INVITATION_JOURS = 7;

const email = z.string().trim().toLowerCase().email("Adresse email invalide").max(200);
export const InvitationSchema = z.object({ email, role: z.enum(ROLES_MEMBRE) });
export const AnnulationSchema = z.object({ annuler: email });
export const RoleSchema = z.object({ role: z.enum(ROLES_MEMBRE) });

/** Un dossier garde toujours au moins un gérant. */
export function laisseSansGerant(membres: Array<{ userId: string; role: string }>, userId: string, nouveauRole: RoleMembre | null): boolean {
  const vise = membres.find((m) => m.userId === userId);
  if (vise?.role !== "GERANT" || nouveauRole === "GERANT") return false;
  return !membres.some((m) => m.userId !== userId && m.role === "GERANT");
}
