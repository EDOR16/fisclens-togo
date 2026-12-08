/**
 * Forfaits commerciaux — source unique pour la page Tarifs et l'administration.
 *
 * Les codes (STARTER, PRO, PREMIUM) sont ceux de l'enum Prisma `SubscriptionPlan` ;
 * les noms et prix sont ceux affichés aux clients. Un forfait « sur devis » n'a
 * pas de prix catalogue : il n'entre pas dans le revenu mensuel calculé.
 */

export type CodePlan = "STARTER" | "PRO" | "PREMIUM";

export type Forfait = {
  code: CodePlan;
  nom: string;
  /** Prix mensuel HT en FCFA, ou null si le forfait est sur devis */
  prixMensuel: number | null;
};

export const FORFAITS: Record<CodePlan, Forfait> = {
  STARTER: { code: "STARTER", nom: "Active", prixMensuel: 45_000 },
  PRO: { code: "PRO", nom: "Pro", prixMensuel: 75_000 },
  PREMIUM: { code: "PREMIUM", nom: "Cabinet", prixMensuel: null },
};

export const CODES_PLAN: CodePlan[] = ["STARTER", "PRO", "PREMIUM"];

/** « 45 000 F » ou « sur devis » */
export function prixAffiche(code: CodePlan): string {
  const p = FORFAITS[code].prixMensuel;
  return p === null ? "sur devis" : `${p.toLocaleString("fr-FR")} F`;
}

export type RevenuMensuel = {
  /** Somme des prix catalogue des dossiers dont le forfait a un prix */
  montant: number;
  /** Dossiers sur devis, non comptés dans le montant */
  dossiersSurDevis: number;
};

/**
 * Revenu mensuel au prix catalogue. Les dossiers sur devis ne sont pas valorisés :
 * leur prix réel n'est pas enregistré dans l'application.
 */
export function revenuMensuelCatalogue(plans: CodePlan[]): RevenuMensuel {
  let montant = 0;
  let dossiersSurDevis = 0;
  for (const code of plans) {
    const prix = FORFAITS[code]?.prixMensuel ?? null;
    if (prix === null) dossiersSurDevis++;
    else montant += prix;
  }
  return { montant, dossiersSurDevis };
}
