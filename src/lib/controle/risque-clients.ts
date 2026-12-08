/**
 * Risque clients — calculs purs à partir des écritures réelles du compte 411.
 *
 * Règle d'honnêteté : aucune valeur forfaitaire. Quand une donnée manque,
 * la fonction renvoie `null` accompagné d'une raison lisible par l'utilisateur.
 *
 * Seules les écritures VALIDE ou CLOTURE sont prises en compte (les brouillons
 * ne sont pas de la comptabilité).
 */

export const STATUTS_COMPTABILISES = ["VALIDE", "CLOTURE"] as const;

/** Une ligne d'écriture sur un compte 411, déjà convertie en nombres. */
export type Ligne411 = {
  accountCode: string;
  /** Libellé de la ligne */
  libelle: string;
  /** Libellé de l'écriture (en-tête) */
  libelleEcriture?: string | null;
  piece?: string | null;
  /** Date de l'écriture, YYYY-MM-DD */
  date: string;
  debit: number;
  credit: number;
};

export type ClientIdentite = {
  id: string;
  code: string;
  nom: string;
};

export type Valeur<T> = { valeur: T; raison: null } | { valeur: null; raison: string };

const ok = <T>(valeur: T): Valeur<T> => ({ valeur, raison: null });
const manque = <T>(raison: string): Valeur<T> => ({ valeur: null, raison });

// ── Rattachement des lignes 411 aux clients ────────────────────────────────

/** Minuscule, sans accents, ponctuation remplacée par des espaces. */
export function normaliserTexte(s: string | null | undefined): string {
  return String(s ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function contientMot(texte: string, motif: string): boolean {
  if (!motif) return false;
  return ` ${texte} `.includes(` ${motif} `);
}

/**
 * Indique si une ligne 411 concerne un client :
 *  - compte auxiliaire 411<CODE> (ex. 411CLI001 pour le client CLI-001) ;
 *  - ou libellé de la ligne / de l'écriture contenant le nom (3 caractères au
 *    moins) ou le code du client, en mots entiers.
 */
export function ligneConcerneClient(ligne: Ligne411, client: ClientIdentite): boolean {
  const codeCompact = normaliserTexte(client.code).replace(/ /g, "");
  const suffixeCompte = normaliserTexte(ligne.accountCode.slice(3)).replace(/ /g, "");
  if (codeCompact && suffixeCompte && suffixeCompte === codeCompact) return true;

  const texte = normaliserTexte(`${ligne.libelle} ${ligne.libelleEcriture ?? ""}`);
  const nom = normaliserTexte(client.nom);
  const code = normaliserTexte(client.code);
  if (nom.length >= 3 && contientMot(texte, nom)) return true;
  if (code.length >= 3 && contientMot(texte, code)) return true;
  return false;
}

export type Rattachement = {
  parClient: Map<string, Ligne411[]>;
  /** Lignes qui ne désignent aucun client référencé */
  nonRattachees: Ligne411[];
  /** Lignes qui désignent plusieurs clients : on ne choisit pas au hasard */
  ambigues: Ligne411[];
};

export function rattacherLignes(lignes: Ligne411[], clients: ClientIdentite[]): Rattachement {
  const parClient = new Map<string, Ligne411[]>();
  const nonRattachees: Ligne411[] = [];
  const ambigues: Ligne411[] = [];
  for (const l of lignes) {
    const trouves = clients.filter((c) => ligneConcerneClient(l, c));
    if (trouves.length === 0) nonRattachees.push(l);
    else if (trouves.length > 1) ambigues.push(l);
    else {
      const id = trouves[0].id;
      const arr = parClient.get(id) ?? [];
      arr.push(l);
      parClient.set(id, arr);
    }
  }
  return { parClient, nonRattachees, ambigues };
}

// ── Encours ────────────────────────────────────────────────────────────────

/** Solde débiteur net (débit − crédit). Négatif = avance / avoir client. */
export function solde411(lignes: Ligne411[]): number {
  let s = 0;
  for (const l of lignes) s += l.debit - l.credit;
  return s;
}

export function encoursClient(lignes: Ligne411[] | undefined): Valeur<number> {
  if (!lignes || lignes.length === 0) {
    return manque(
      "Aucune écriture 411 validée rattachée à ce client (compte auxiliaire 411<code> ou nom du client dans le libellé)",
    );
  }
  return ok(solde411(lignes));
}

// ── Délais de règlement (lettrage FIFO) ────────────────────────────────────

const JOUR_MS = 86_400_000;

function joursEntre(debut: string, fin: string): number {
  const a = Date.parse(`${debut}T00:00:00Z`);
  const b = Date.parse(`${fin}T00:00:00Z`);
  return Math.round((b - a) / JOUR_MS);
}

export type Delais = {
  /** Délai moyen (pondéré par les montants) entre facture et règlement, en jours */
  delaiMoyenReglement: Valeur<number>;
  /** Ancienneté moyenne (pondérée) du solde encore ouvert à la date de référence */
  ancienneteSoldeOuvert: Valeur<number>;
};

/**
 * Lettrage FIFO : chaque crédit 411 (règlement, avoir) solde d'abord les débits
 * (factures) les plus anciens. Le délai de chaque portion soldée est la
 * différence entre la date du règlement et celle de la facture.
 *
 * Il s'agit d'un délai de règlement réel, pas d'un retard par rapport à une
 * échéance : FiscLens ne stocke pas les conditions de paiement.
 */
export function calculerDelais(lignes: Ligne411[], dateReference: string): Delais {
  const tri = [...lignes].sort((a, b) =>
    a.date === b.date ? b.debit - a.debit : a.date < b.date ? -1 : 1,
  );
  const ouverts: { date: string; reste: number }[] = [];
  let sommePonderee = 0;
  let montantRegle = 0;
  let creditNonAffecte = 0;

  for (const l of tri) {
    if (l.debit > 0) {
      let reste = l.debit;
      // Une avance antérieure solde la facture immédiatement (délai 0).
      if (creditNonAffecte > 0) {
        const pris = Math.min(creditNonAffecte, reste);
        creditNonAffecte -= pris;
        reste -= pris;
        montantRegle += pris;
      }
      if (reste > 0) ouverts.push({ date: l.date, reste });
    }
    if (l.credit > 0) {
      let aAffecter = l.credit;
      while (aAffecter > 0 && ouverts.length > 0) {
        const f = ouverts[0];
        const pris = Math.min(f.reste, aAffecter);
        sommePonderee += pris * Math.max(0, joursEntre(f.date, l.date));
        montantRegle += pris;
        f.reste -= pris;
        aAffecter -= pris;
        if (f.reste <= 0) ouverts.shift();
      }
      creditNonAffecte += aAffecter;
    }
  }

  const delaiMoyenReglement =
    montantRegle > 0
      ? ok(Math.round(sommePonderee / montantRegle))
      : lignes.some((l) => l.debit > 0)
        ? manque<number>("Aucun règlement enregistré au crédit du 411 pour ce client")
        : manque<number>("Aucune facture enregistrée au débit du 411 pour ce client");

  const resteTotal = ouverts.reduce((s, f) => s + f.reste, 0);
  const ancienneteSoldeOuvert =
    resteTotal > 0
      ? ok(
          Math.round(
            ouverts.reduce((s, f) => s + f.reste * Math.max(0, joursEntre(f.date, dateReference)), 0) /
              resteTotal,
          ),
        )
      : manque<number>("Aucune facture restant à encaisser");

  return { delaiMoyenReglement, ancienneteSoldeOuvert };
}

// ── Plafond et niveau de risque ────────────────────────────────────────────

/**
 * Le schéma impose une valeur ; 0 (ou moins) signifie « plafond non renseigné ».
 */
export function plafondClient(encoursAutorise: number | null | undefined): Valeur<number> {
  if (encoursAutorise == null || !Number.isFinite(encoursAutorise) || encoursAutorise <= 0) {
    return manque("Plafond d'encours non renseigné pour ce client");
  }
  return ok(encoursAutorise);
}

export type NiveauRisque = "FAIBLE" | "ELEVE" | "CRITIQUE";

export function niveauRisque(encours: Valeur<number>, plafond: Valeur<number>): Valeur<NiveauRisque> {
  if (encours.valeur === null) return manque(encours.raison);
  if (plafond.valeur === null) return manque(`${plafond.raison} : niveau de risque non calculable`);
  if (encours.valeur > plafond.valeur) return ok("CRITIQUE");
  if (encours.valeur > plafond.valeur * 0.8) return ok("ELEVE");
  return ok("FAIBLE");
}

// ── Indicateurs globaux ────────────────────────────────────────────────────

/**
 * DSO = solde 411 / montant facturé (débits 411) sur les 365 jours précédant
 * la date de référence × 365.
 */
export function dsoGlobal(lignes: Ligne411[], dateReference: string): Valeur<number> {
  if (lignes.length === 0) return manque("Aucune écriture 411 validée");
  const debut = new Date(Date.parse(`${dateReference}T00:00:00Z`) - 365 * JOUR_MS)
    .toISOString()
    .slice(0, 10);
  const facture = lignes
    .filter((l) => l.date > debut && l.date <= dateReference)
    .reduce((s, l) => s + l.debit, 0);
  if (facture <= 0) return manque("Aucune facturation au débit du 411 sur les 12 derniers mois");
  const solde = solde411(lignes.filter((l) => l.date <= dateReference));
  if (solde <= 0) return ok(0);
  return ok(Math.round((solde / facture) * 365));
}

export const RAISON_ENCOURS_ECHU =
  "Les échéances de paiement des factures ne sont pas enregistrées : l'encours échu ne peut pas être calculé";

/**
 * Valeur stockée quand le plafond d'encours est inconnu. Le schéma impose
 * une valeur (BigInt non nul) : 0 signifie « non renseigné », jamais un
 * plafond inventé.
 */
export const PLAFOND_NON_RENSEIGNE = 0;

/** Plafond à stocker : la valeur fournie si elle est strictement positive, sinon 0. */
export function plafondAStocker(valeur: number | null | undefined): number {
  return valeur != null && Number.isFinite(valeur) && valeur > 0 ? Math.round(valeur) : PLAFOND_NON_RENSEIGNE;
}
