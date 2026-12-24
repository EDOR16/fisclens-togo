/**
 * Workspace de l'administrateur : analyse des paiements d'abonnement des clients.
 *
 * Seuls des totaux sortent d'ici, jamais le nom, l'email ou le dossier d'un client.
 * L'argent n'est compté qu'une fois le paiement validé, au mois de sa validation.
 */

import { DOSSIER_INTERNE, libelleMois, rangMois, type PaiementBrut } from "@/lib/admin/commercial";
import { abonnementActif } from "@/lib/bibliotheque/acces";
import { DUREES_ABONNEMENT } from "@/lib/paiement-tmoney";
import { normaliserPays } from "@/lib/pays/registre";
import { CODES_PLAN, FORFAITS, revenuMensuelCatalogue, type CodePlan } from "@/lib/plans";

export type PaiementAnalyse = PaiementBrut & { mois: number };
export type DossierAnalyse = { id: string; plan: CodePlan; pays: string; abonnementFin: Date | null };
type NombreMontant = { nombre: number; montant: number };

export type WorkspaceAbonnements = {
  periodeMois: number;
  encaisse: number;
  encaissePrecedent: number;
  /** null si rien n'a été encaissé sur la période précédente */
  variationPourcent: number | null;
  paiements: number;
  montantMoyen: number;
  moisVendus: number;
  /** Délai moyen entre la déclaration du client et la validation, en heures */
  delaiValidationHeures: number | null;
  tendance: Array<{ mois: string; ca: number }>;
  parForfait: Array<{ category: string; ca: number }>;
  parPays: Array<{ category: string; ca: number }>;
  parDuree: Array<{ duree: string; nombre: number; montant: number }>;
  statuts: { valides: NombreMontant; refuses: NombreMontant; enAttente: NombreMontant };
  fidelite: {
    clientsPayants: number;
    abonnesAJour: number;
    abonnementsExpires: number;
    ontRenouvele: number;
    parMois: Array<{ mois: string; nouveaux: number; renouvellements: number }>;
  };
  revenuMensuelActif: number;
  aRenouveler: Array<{ delai: string; nombre: number; revenuMensuel: number }>;
};

const JOUR = 86_400_000;

export function analyserAbonnements(
  brut: { paiements: PaiementAnalyse[]; dossiers: DossierAnalyse[] },
  periodeMois: number,
  maintenant: Date = new Date()
): WorkspaceAbonnements {
  const dossiers = brut.dossiers.filter((d) => d.id !== DOSSIER_INTERNE);
  const parId = new Map(dossiers.map((d) => [d.id, d]));
  const dateDe = (p: PaiementAnalyse) => p.traiteLe ?? p.createdAt;
  const paiements = brut.paiements
    .filter((p) => parId.has(p.tenantId))
    .map((p) => ({ ...p, rang: rangMois(dateDe(p)) }))
    .sort((a, b) => dateDe(a).getTime() - dateDe(b).getTime());
  const bilan = (l: Array<{ montant: number }>): NombreMontant => ({ nombre: l.length, montant: l.reduce((t, p) => t + p.montant, 0) });

  const actuel = rangMois(maintenant);
  const debut = actuel - periodeMois + 1;
  const rangs = Array.from({ length: periodeMois }, (_, i) => debut + i);
  const dansPeriode = (p: { rang: number }) => p.rang >= debut && p.rang <= actuel;

  // Le premier paiement validé d'un client est une arrivée, les suivants sont des renouvellements.
  const nombreParClient = new Map<string, number>();
  const valides = paiements
    .filter((p) => p.statut === "VALIDE")
    .map((p) => {
      const deja = nombreParClient.get(p.tenantId) ?? 0;
      nombreParClient.set(p.tenantId, deja + 1);
      return { ...p, renouvellement: deja > 0 };
    });
  const periode = valides.filter(dansPeriode);
  const total = bilan(periode);
  const precedent = bilan(valides.filter((p) => p.rang >= debut - periodeMois && p.rang < debut)).montant;
  const delais = periode.filter((p) => p.traiteLe).map((p) => (p.traiteLe!.getTime() - p.createdAt.getTime()) / 3_600_000);

  const repartir = (cle: (p: (typeof periode)[number]) => string) => {
    const m = new Map<string, number>();
    for (const p of periode) m.set(cle(p), (m.get(cle(p)) ?? 0) + p.montant);
    return m;
  };
  const forfaits = repartir((p) => p.plan);
  const pays = repartir((p) => normaliserPays(parId.get(p.tenantId)!.pays).nom);

  const payants = [...nombreParClient.keys()].map((id) => parId.get(id)!);
  const actifs = dossiers.filter((d) => abonnementActif(d.abonnementFin, maintenant));
  const revenu = (l: DossierAnalyse[]) => revenuMensuelCatalogue(l.map((d) => d.plan)).montant;
  const finDans = (min: number, max: number) =>
    actifs.filter((d) => {
      const jours = (d.abonnementFin!.getTime() - maintenant.getTime()) / JOUR;
      return jours > min && jours <= max;
    });

  return {
    periodeMois,
    encaisse: total.montant,
    encaissePrecedent: precedent,
    variationPourcent: precedent > 0 ? ((total.montant - precedent) / precedent) * 100 : null,
    paiements: total.nombre,
    montantMoyen: total.nombre ? total.montant / total.nombre : 0,
    moisVendus: periode.reduce((t, p) => t + p.mois, 0),
    delaiValidationHeures: delais.length ? delais.reduce((t, h) => t + h, 0) / delais.length : null,
    tendance: rangs.map((r) => ({ mois: libelleMois(r), ca: bilan(periode.filter((p) => p.rang === r)).montant })),
    parForfait: CODES_PLAN.filter((c) => forfaits.has(c)).map((c) => ({ category: FORFAITS[c].nom, ca: forfaits.get(c)! })),
    parPays: [...pays].map(([category, ca]) => ({ category, ca })).sort((a, b) => b.ca - a.ca),
    parDuree: DUREES_ABONNEMENT.map((n) => ({ duree: `${n} mois`, ...bilan(periode.filter((p) => p.mois === n)) })),
    statuts: {
      valides: total,
      refuses: bilan(paiements.filter((p) => p.statut === "REFUSE" && dansPeriode(p))),
      enAttente: bilan(paiements.filter((p) => p.statut === "EN_ATTENTE")),
    },
    fidelite: {
      clientsPayants: payants.length,
      abonnesAJour: payants.filter((d) => abonnementActif(d.abonnementFin, maintenant)).length,
      abonnementsExpires: payants.filter((d) => !abonnementActif(d.abonnementFin, maintenant)).length,
      ontRenouvele: [...nombreParClient.values()].filter((n) => n > 1).length,
      parMois: rangs.map((r) => {
        const l = periode.filter((p) => p.rang === r);
        const renouvellements = l.filter((p) => p.renouvellement).length;
        return { mois: libelleMois(r), nouveaux: l.length - renouvellements, renouvellements };
      }),
    },
    revenuMensuelActif: revenu(actifs),
    aRenouveler: ([["0 à 7 jours", -1, 7], ["8 à 30 jours", 7, 30], ["31 à 60 jours", 30, 60], ["61 à 90 jours", 60, 90]] as const).map(([delai, min, max]) => {
      const l = finDans(min, max);
      return { delai, nombre: l.length, revenuMensuel: revenu(l) };
    }),
  };
}
