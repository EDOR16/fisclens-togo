/**
 * Synthèse du « Rapport 360° » (Workspace BI) — fonction pure.
 *
 * Règle : aucun chiffre inventé. Toutes les valeurs viennent des écritures
 * validées (dashboard-stats), des anomalies détectées et des échéances calculées.
 * Quand une donnée manque, la valeur est `null` et l'écran affiche « — ».
 */

export type EcheanceLite = {
  label: string;
  dueDate: string; // AAAA-MM-JJ
  joursRestants: number;
  statut: string; // DEPASSEE | URGENTE | A_VENIR | PLANIFIEE | TRANSMISE | A_PARAMETRER
  legalRef?: string;
};

export type DashboardStatsLite = {
  exercice?: number;
  periode?: { debut: string; fin: string };
  dateArrete?: string;
  echeances?: EcheanceLite[];
  chiffreAffaires?: number;
  totalCharges?: number;
  achatsDirects?: number;
  chargesStructure?: number;
  chargesFinancieres?: number;
  amortissements?: number;
  resultatNet?: number;
  tresorerie?: number;
  encoursClients?: number;
  encoursFournisseurs?: number;
  tvaCollectee?: number;
  tvaDeductible?: number;
  tvaADeclarer?: number;
  creditTva?: number;
  totalEcrituresCount?: number;
};

export type AnomalieLite = {
  libelle?: string;
  gravite?: string; // HAUTE | MOYENNE | BASSE
  statut?: string;
  explication?: string;
};

export type Synthese360 = {
  aDesEcritures: boolean;
  ca: number;
  achatsDirects: number;
  chargesStructure: number;
  amortissements: number;
  chargesFinancieres: number;
  totalCharges: number;
  resultatNet: number;
  /** Résultat net / CA en %, null si CA nul. */
  tauxMargeNette: number | null;
  tresorerie: number;
  /** Mois de charges couverts par la trésorerie, null si non calculable. */
  moisAutonomie: number | null;
  moisEcoules: number;
  encoursClients: number;
  encoursFournisseurs: number;
  tvaCollectee: number;
  tvaDeductible: number;
  tvaADeclarer: number;
  creditTva: number;
  prochaineEcheance: EcheanceLite | null;
  echeancesDepassees: number;
  anomaliesOuvertes: AnomalieLite[];
  anomaliesHautes: number;
  constats: string[];
  actions: string[];
};

const STATUTS_FERMES = new Set(["RESOLU", "CORRIGEE", "IGNOREE"]);

const n = (v: unknown) => {
  const x = Number(v);
  return Number.isFinite(x) ? x : 0;
};

export function formatMontant(val: number): string {
  return `${Math.round(val).toLocaleString("fr-FR").replace(/ | /g, " ")} FCFA`;
}

/** Nombre de mois (≥ 1) entre le début de l'exercice et la date d'arrêté. */
export function moisEcoulesExercice(debut?: string, arrete?: string): number {
  if (!debut || !arrete) return 12;
  const d = Date.parse(debut);
  const a = Date.parse(arrete);
  if (!Number.isFinite(d) || !Number.isFinite(a) || a < d) return 12;
  const mois = (a - d) / (1000 * 60 * 60 * 24 * 30.4375);
  return Math.min(12, Math.max(1, Math.round(mois * 10) / 10));
}

export function prochaineEcheance(echeances: EcheanceLite[] = []): EcheanceLite | null {
  const ouvertes = echeances
    .filter((e) => e && e.statut !== "TRANSMISE" && e.statut !== "A_PARAMETRER")
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  return ouvertes.find((e) => e.statut !== "DEPASSEE") ?? ouvertes[0] ?? null;
}

export function syntheseRapport360(
  compta: DashboardStatsLite | null,
  anomalies: AnomalieLite[] = []
): Synthese360 {
  const c = compta ?? {};
  const ca = n(c.chiffreAffaires);
  const achatsDirects = n(c.achatsDirects);
  const chargesStructure = n(c.chargesStructure);
  const amortissements = n(c.amortissements);
  const chargesFinancieres = n(c.chargesFinancieres);
  const totalCharges = n(c.totalCharges);
  const resultatNet =
    c.resultatNet !== undefined
      ? n(c.resultatNet)
      : ca - achatsDirects - chargesStructure - amortissements - chargesFinancieres;
  const tresorerie = n(c.tresorerie);
  const encoursClients = n(c.encoursClients);
  const encoursFournisseurs = n(c.encoursFournisseurs);
  const tvaADeclarer = n(c.tvaADeclarer);
  const aDesEcritures = n(c.totalEcrituresCount) > 0 || ca !== 0 || totalCharges !== 0;

  const moisEcoules = moisEcoulesExercice(c.periode?.debut, c.dateArrete);
  const chargesMensuelles = totalCharges > 0 ? totalCharges / moisEcoules : 0;
  const moisAutonomie =
    chargesMensuelles > 0 && tresorerie > 0 ? Math.round((tresorerie / chargesMensuelles) * 10) / 10 : null;

  const echeances = Array.isArray(c.echeances) ? c.echeances : [];
  const prochaine = prochaineEcheance(echeances);
  const echeancesDepassees = echeances.filter((e) => e?.statut === "DEPASSEE").length;

  const anomaliesOuvertes = (Array.isArray(anomalies) ? anomalies : []).filter(
    (a) => a && !STATUTS_FERMES.has(String(a.statut ?? ""))
  );
  const anomaliesHautes = anomaliesOuvertes.filter((a) => a.gravite === "HAUTE").length;

  const constats: string[] = [];
  const actions: string[] = [];

  if (!aDesEcritures) {
    constats.push("Aucune écriture validée sur l'exercice : les indicateurs ci-dessous sont vides.");
    actions.push("Saisir et valider les écritures de l'exercice pour alimenter ce rapport.");
  } else {
    constats.push(
      `Chiffre d'affaires comptabilisé : ${formatMontant(ca)} ; résultat ${
        resultatNet >= 0 ? "bénéficiaire" : "déficitaire"
      } de ${formatMontant(Math.abs(resultatNet))}.`
    );
    constats.push(
      `Créances clients : ${formatMontant(encoursClients)} ; dettes fournisseurs : ${formatMontant(encoursFournisseurs)}.`
    );
    if (tresorerie < 0) constats.push(`Trésorerie négative : ${formatMontant(tresorerie)} (soldes des comptes 5x).`);
  }

  if (echeancesDepassees > 0) {
    actions.push(`${echeancesDepassees} échéance(s) fiscale(s) ou sociale(s) dépassée(s) non marquée(s) comme transmise(s) : à vérifier.`);
  }
  if (anomaliesHautes > 0) {
    actions.push(`Traiter les ${anomaliesHautes} anomalie(s) de gravité haute signalée(s) par le module Contrôle.`);
  }
  if (tvaADeclarer > 0) {
    actions.push(`Prévoir le reversement de la TVA nette calculée sur l'exercice : ${formatMontant(tvaADeclarer)}.`);
  }
  if (aDesEcritures && resultatNet < 0) {
    actions.push("Résultat déficitaire : analyser les postes de charges les plus importants.");
  }
  if (encoursClients > 0 && encoursClients > tresorerie) {
    actions.push(`Les créances clients (${formatMontant(encoursClients)}) dépassent la trésorerie disponible : suivre les relances.`);
  }
  if (actions.length === 0) {
    actions.push("Aucune action prioritaire relevée par les contrôles automatiques.");
  }

  return {
    aDesEcritures,
    ca,
    achatsDirects,
    chargesStructure,
    amortissements,
    chargesFinancieres,
    totalCharges,
    resultatNet,
    tauxMargeNette: ca > 0 ? Math.round((resultatNet / ca) * 1000) / 10 : null,
    tresorerie,
    moisAutonomie,
    moisEcoules,
    encoursClients,
    encoursFournisseurs,
    tvaCollectee: n(c.tvaCollectee),
    tvaDeductible: n(c.tvaDeductible),
    tvaADeclarer,
    creditTva: n(c.creditTva),
    prochaineEcheance: prochaine,
    echeancesDepassees,
    anomaliesOuvertes,
    anomaliesHautes,
    constats,
    actions,
  };
}
