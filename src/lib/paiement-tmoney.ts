/**
 * Paiement d'abonnement par T-Money, validé à la main par l'administrateur.
 *
 * Le client envoie l'argent depuis SON téléphone (code USSD T-Money) et confirme
 * avec son code secret sur ce téléphone. FiscLens ne demande et ne reçoit JAMAIS
 * le code secret : le client déclare seulement le numéro payeur et la référence
 * de la transaction lue dans le SMS de confirmation. L'administrateur compare avec
 * la notification reçue sur son propre téléphone, puis valide ou refuse.
 */

import { FORFAITS, type CodePlan } from "./plans";

export const DUREES_ABONNEMENT = [1, 3, 6, 12] as const;
export type DureeAbonnement = (typeof DUREES_ABONNEMENT)[number];

export type StatutPaiement = "EN_ATTENTE" | "VALIDE" | "REFUSE";

export class PaiementError extends Error {}

/** Forfaits payables par T-Money : ceux qui ont un prix catalogue (pas « sur devis »). */
export function forfaitsPayables(): CodePlan[] {
  return (Object.keys(FORFAITS) as CodePlan[]).filter((c) => FORFAITS[c].prixMensuel !== null);
}

/** Montant à payer, calculé par le serveur : prix mensuel du catalogue × nombre de mois. */
export function montantAbonnement(plan: string, mois: number): number {
  const forfait = FORFAITS[plan as CodePlan];
  if (!forfait) throw new PaiementError("Forfait inconnu");
  if (forfait.prixMensuel === null) throw new PaiementError("Ce forfait est sur devis : contactez-nous");
  if (!DUREES_ABONNEMENT.includes(mois as DureeAbonnement)) throw new PaiementError("Durée non proposée");
  return forfait.prixMensuel * mois;
}

/**
 * Numéro togolais au format +228XXXXXXXX. Accepte « 90 00 00 00 », « 0022890000000 »,
 * « +228 90-00-00-00 ». Renvoie null si ce n'est pas un numéro à 8 chiffres.
 */
export function normaliserNumeroTogo(saisie: string | null | undefined): string | null {
  let chiffres = String(saisie ?? "").replace(/[\s.\-()]/g, "");
  if (chiffres.startsWith("+")) chiffres = chiffres.slice(1);
  else if (chiffres.startsWith("00")) chiffres = chiffres.slice(2);
  if (!/^\d+$/.test(chiffres)) return null;
  if (chiffres.length === 11 && chiffres.startsWith("228")) chiffres = chiffres.slice(3);
  if (chiffres.length !== 8) return null;
  return `+228${chiffres}`;
}

/** Référence de transaction lue dans le SMS : lettres, chiffres, points et tirets, 4 à 40 signes. */
export function normaliserReference(saisie: string | null | undefined): string | null {
  const r = String(saisie ?? "").trim().replace(/\s+/g, "").toUpperCase();
  return /^[A-Z0-9.\-_]{4,40}$/.test(r) ? r : null;
}

/** Ajoute des mois calendaires (le 31 janvier + 1 mois donne le dernier jour de février). */
export function ajouterMois(date: Date, mois: number): Date {
  const d = new Date(date.getTime());
  const jour = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + mois);
  const dernier = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(jour, dernier));
  return d;
}

/**
 * Nouvelle fin d'abonnement après validation : la période payée s'ajoute à la fin
 * actuelle si elle est encore à venir, sinon elle part d'aujourd'hui.
 */
export function nouvelleFinAbonnement(finActuelle: Date | null | undefined, maintenant: Date, mois: number): Date {
  const depart = finActuelle && finActuelle.getTime() > maintenant.getTime() ? finActuelle : maintenant;
  return ajouterMois(depart, mois);
}

export type DemandePaiement = { plan: string; mois: number; numeroPayeur: string; reference: string };
export type DemandeValidee = { plan: CodePlan; mois: DureeAbonnement; montant: number; numeroPayeur: string; reference: string };

export function validerDemande(d: DemandePaiement): DemandeValidee {
  const montant = montantAbonnement(d.plan, Number(d.mois));
  const numeroPayeur = normaliserNumeroTogo(d.numeroPayeur);
  if (!numeroPayeur) throw new PaiementError("Numéro T-Money invalide (8 chiffres)");
  const reference = normaliserReference(d.reference);
  if (!reference) throw new PaiementError("Référence de transaction invalide : recopiez-la depuis le SMS T-Money");
  return { plan: d.plan as CodePlan, mois: Number(d.mois) as DureeAbonnement, montant, numeroPayeur, reference };
}

/** « +22890000000 » → « +228 90 00 00 00 » */
export function formaterNumero(n: string): string {
  const m = /^\+228(\d{2})(\d{2})(\d{2})(\d{2})$/.exec(n);
  return m ? `+228 ${m[1]} ${m[2]} ${m[3]} ${m[4]}` : n;
}
