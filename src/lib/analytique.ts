/**
 * Comptabilité analytique — règles de ventilation (fonctions pures, client et serveur).
 *
 * Une ligne de charge ou de produit (classes 6, 7, 8) peut être répartie sur des
 * sections. Pour chaque axe utilisé, la somme des montants ventilés est égale au
 * montant de la ligne, au franc près. La ventilation est facultative : une ligne
 * non ventilée sur un axe figure en « Non affecté » dans les états.
 */

export const MAX_AXES_PAR_DOSSIER = 3;

export class VentilationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "VentilationError";
  }
}

/** Seuls les comptes de gestion (classes 6, 7 et 8) sont ventilables. */
export function isVentilable(accountCode: string): boolean {
  return /^[678]/.test(accountCode);
}

/** Montant d'une ligne d'écriture (une ligne porte soit un débit, soit un crédit). */
export function montantLigne(debit: number, credit: number): number {
  return Math.max(Number(debit) || 0, Number(credit) || 0);
}

export type PartSaisie = {
  sectionId: string;
  /** Pourcentage 0–100 (2 décimales max). */
  pourcentage?: number;
  /** Montant en FCFA entiers. */
  montant?: number;
};

export type PartCalculee = { sectionId: string; montant: number };

/**
 * Convertit une saisie (pourcentages OU montants) en montants entiers dont la
 * somme est exactement `total`. En pourcentage, l'écart d'arrondi est porté
 * par la dernière section.
 */
export function repartir(total: number, parts: PartSaisie[]): PartCalculee[] {
  if (!Number.isInteger(total) || total <= 0) {
    throw new VentilationError("Le montant de la ligne doit être un entier positif");
  }
  if (parts.length === 0) return [];

  const ids = parts.map((p) => p.sectionId);
  if (new Set(ids).size !== ids.length) {
    throw new VentilationError("Une même section ne peut apparaître qu'une fois par ligne");
  }

  const enMontant = parts.every((p) => p.montant !== undefined && p.montant !== null);
  const enPourcentage = parts.every((p) => p.pourcentage !== undefined && p.pourcentage !== null);
  if (!enMontant && !enPourcentage) {
    throw new VentilationError("Saisissez toutes les parts en pourcentage ou toutes en montant");
  }

  if (enMontant) {
    for (const p of parts) {
      if (!Number.isInteger(p.montant) || (p.montant as number) <= 0) {
        throw new VentilationError("Chaque montant ventilé doit être un entier positif");
      }
    }
    const somme = parts.reduce((s, p) => s + (p.montant as number), 0);
    if (somme !== total) {
      throw new VentilationError(
        `La ventilation (${somme.toLocaleString("fr-FR")} FCFA) doit égaler le montant de la ligne (${total.toLocaleString("fr-FR")} FCFA)`
      );
    }
    return parts.map((p) => ({ sectionId: p.sectionId, montant: p.montant as number }));
  }

  // Pourcentages exprimés en centièmes pour éviter les erreurs de virgule flottante
  const centiemes = parts.map((p) => Math.round((p.pourcentage as number) * 100));
  if (centiemes.some((c) => c <= 0)) {
    throw new VentilationError("Chaque pourcentage doit être strictement positif");
  }
  const sommeC = centiemes.reduce((s, c) => s + c, 0);
  if (sommeC !== 10_000) {
    throw new VentilationError(`Les pourcentages doivent totaliser 100 % (actuellement ${(sommeC / 100).toLocaleString("fr-FR")} %)`);
  }
  const montants = centiemes.map((c) => Math.floor((total * c) / 10_000));
  const ecart = total - montants.reduce((s, m) => s + m, 0);
  montants[montants.length - 1] += ecart;
  if (montants.some((m) => m <= 0)) {
    throw new VentilationError("Une part est trop petite pour ce montant (moins de 1 FCFA)");
  }
  return parts.map((p, i) => ({ sectionId: p.sectionId, montant: montants[i] }));
}

/** Section telle que connue du serveur (pour la validation). */
export type SectionRef = { id: string; axeId: string; archived: boolean };

export type VentilationValidee = { axeId: string; sectionId: string; montant: number };

/**
 * Valide la ventilation complète d'une ligne, éventuellement sur plusieurs axes.
 * `parts` est groupé par axe implicitement via les sections. Pour chaque axe
 * présent, le total doit égaler le montant de la ligne.
 */
export function validerVentilationLigne(params: {
  accountCode: string;
  montant: number;
  parts: PartSaisie[];
  sections: Map<string, SectionRef>;
}): VentilationValidee[] {
  const { accountCode, montant, parts, sections } = params;
  if (parts.length === 0) return [];
  if (!isVentilable(accountCode)) {
    throw new VentilationError(`Le compte ${accountCode} n'est pas ventilable (classes 6, 7 et 8 uniquement)`);
  }

  const parAxe = new Map<string, PartSaisie[]>();
  for (const p of parts) {
    const s = sections.get(p.sectionId);
    if (!s) throw new VentilationError("Section analytique inconnue pour ce dossier");
    if (s.archived) throw new VentilationError("Cette section est archivée");
    parAxe.set(s.axeId, [...(parAxe.get(s.axeId) ?? []), p]);
  }

  const out: VentilationValidee[] = [];
  parAxe.forEach((axeParts, axeId) => {
    for (const r of repartir(montant, axeParts)) out.push({ axeId, sectionId: r.sectionId, montant: r.montant });
  });
  return out;
}

/* ------------------------------------------------------------------------- */
/* Règles de ventilation automatique (lot 2)                                  */
/* ------------------------------------------------------------------------- */

/** Règle stockée : préfixe de compte → section, pourcentage en centièmes (5000 = 50 %). */
export type RegleRef = { accountPrefix: string; sectionId: string; axeId: string; pourcentage: number };

/**
 * Parts à appliquer à un compte d'après les règles du dossier. Axe par axe, on
 * retient le préfixe le plus long qui correspond au compte (« 6052 » l'emporte
 * sur « 605 », qui l'emporte sur « 6 »). Les sections archivées sont ignorées
 * en amont ; un jeu de règles qui ne totalise plus 100 % est écarté.
 */
export function partsDepuisRegles(accountCode: string, regles: RegleRef[]): PartSaisie[] {
  if (!isVentilable(accountCode)) return [];
  const parAxe = new Map<string, RegleRef[]>();
  for (const r of regles) {
    if (!accountCode.startsWith(r.accountPrefix)) continue;
    parAxe.set(r.axeId, [...(parAxe.get(r.axeId) ?? []), r]);
  }
  const out: PartSaisie[] = [];
  parAxe.forEach((rs) => {
    const plusLong = Math.max(...rs.map((r) => r.accountPrefix.length));
    const retenues = rs.filter((r) => r.accountPrefix.length === plusLong);
    if (retenues.reduce((s, r) => s + r.pourcentage, 0) !== 10_000) return;
    for (const r of retenues) out.push({ sectionId: r.sectionId, pourcentage: r.pourcentage / 100 });
  });
  return out;
}

/* ------------------------------------------------------------------------- */
/* Restitution : compte de résultat par section (lot 2)                       */
/* ------------------------------------------------------------------------- */

export const NON_AFFECTE = "__NA__";

export type Nature = "CHARGE" | "PRODUIT";

/** SYSCOHADA : classe 7 et HAO paires (82, 84, 86, 88) = produits ; 6 et 81, 83, 85, 87, 89 = charges. */
export function natureCompte(accountCode: string): Nature {
  return /^7/.test(accountCode) || /^8[2468]/.test(accountCode) ? "PRODUIT" : "CHARGE";
}

/**
 * Montant « dans le sens normal » du compte : une charge au débit ou un produit
 * au crédit compte en positif ; une contre-passation (avoir, annulation) en négatif.
 */
export function montantSigne(accountCode: string, debit: number, credit: number, montant: number): number {
  const auDebit = Number(debit) > 0;
  return natureCompte(accountCode) === "CHARGE" ? (auDebit ? montant : -montant) : auDebit ? -montant : montant;
}

export type LigneAnalytique = {
  accountCode: string;
  debit: number;
  credit: number;
  ventilations: Array<{ axeId: string; sectionId: string; montant: number }>;
};

export type ColonneResultat = { charges: number; produits: number; resultat: number };

export type RubriqueResultat = {
  /** Compte à 2 chiffres (ex. « 60 », « 70 »). */
  compte: string;
  nature: Nature;
  parSection: Record<string, number>;
  total: number;
};

export type ResultatAnalytique = {
  colonnes: string[]; // ids de sections dans l'ordre, puis NON_AFFECTE
  parSection: Record<string, ColonneResultat>;
  rubriques: RubriqueResultat[];
  total: ColonneResultat;
  tauxAffectation: number; // part des montants (en valeur absolue) affectés à une section, 0–1
};

/**
 * Compte de résultat analytique d'un axe : charges, produits et résultat par
 * section, détaillés par compte à 2 chiffres. La part non ventilée sur l'axe
 * apparaît en colonne « Non affecté », si bien que le total égale toujours le
 * résultat de la comptabilité générale sur les mêmes écritures.
 */
export function resultatParSection(
  lignes: LigneAnalytique[],
  axeId: string,
  sectionIds: string[]
): ResultatAnalytique {
  const vide = (): ColonneResultat => ({ charges: 0, produits: 0, resultat: 0 });
  const parSection: Record<string, ColonneResultat> = Object.fromEntries([...sectionIds, NON_AFFECTE].map((c) => [c, vide()]));
  const rubriques = new Map<string, RubriqueResultat>();
  let affecteAbs = 0;
  let totalAbs = 0;

  const ajouter = (col: string, accountCode: string, signe: number) => {
    if (!parSection[col]) parSection[col] = vide(); // section archivée ou hors liste
    const nature = natureCompte(accountCode);
    if (nature === "CHARGE") parSection[col].charges += signe;
    else parSection[col].produits += signe;
    const cle = accountCode.slice(0, 2);
    const r = rubriques.get(cle) ?? { compte: cle, nature, parSection: {}, total: 0 };
    r.parSection[col] = (r.parSection[col] ?? 0) + signe;
    r.total += signe;
    rubriques.set(cle, r);
  };

  for (const l of lignes) {
    if (!isVentilable(l.accountCode)) continue;
    const montant = montantLigne(l.debit, l.credit);
    if (montant <= 0) continue;
    const surAxe = l.ventilations.filter((v) => v.axeId === axeId);
    let ventile = 0;
    for (const v of surAxe) {
      ajouter(v.sectionId, l.accountCode, montantSigne(l.accountCode, l.debit, l.credit, v.montant));
      ventile += v.montant;
    }
    const reste = montant - ventile;
    if (reste !== 0) ajouter(NON_AFFECTE, l.accountCode, montantSigne(l.accountCode, l.debit, l.credit, reste));
    affecteAbs += Math.min(ventile, montant);
    totalAbs += montant;
  }

  const total = vide();
  for (const c of Object.keys(parSection)) {
    const col = parSection[c];
    col.resultat = col.produits - col.charges;
    total.charges += col.charges;
    total.produits += col.produits;
  }
  total.resultat = total.produits - total.charges;

  return {
    // Sections connues, puis sections hors liste (archivées), puis « Non affecté »
    colonnes: [
      ...sectionIds,
      ...Object.keys(parSection).filter((c) => c !== NON_AFFECTE && !sectionIds.includes(c)),
      NON_AFFECTE,
    ],
    parSection,
    rubriques: Array.from(rubriques.values()).sort((a, b) =>
      a.nature === b.nature ? a.compte.localeCompare(b.compte) : a.nature === "PRODUIT" ? -1 : 1
    ),
    total,
    tauxAffectation: totalAbs === 0 ? 0 : affecteAbs / totalAbs,
  };
}

/** Intitulés SYSCOHADA révisé des comptes de gestion à 2 chiffres. */
export const RUBRIQUES_SYSCOHADA: Record<string, string> = {
  "60": "Achats et variations de stocks",
  "61": "Transports",
  "62": "Services extérieurs A",
  "63": "Services extérieurs B",
  "64": "Impôts et taxes",
  "65": "Autres charges",
  "66": "Charges de personnel",
  "67": "Frais financiers et charges assimilées",
  "68": "Dotations aux amortissements",
  "69": "Dotations aux provisions et dépréciations",
  "70": "Ventes",
  "71": "Subventions d'exploitation",
  "72": "Production immobilisée",
  "73": "Variations des stocks de biens et services produits",
  "75": "Autres produits",
  "77": "Revenus financiers et produits assimilés",
  "78": "Transferts de charges",
  "79": "Reprises de provisions et dépréciations",
  "81": "Valeurs comptables des cessions d'immobilisations",
  "82": "Produits des cessions d'immobilisations",
  "83": "Charges hors activités ordinaires",
  "84": "Produits hors activités ordinaires",
  "85": "Dotations HAO",
  "86": "Reprises HAO",
  "87": "Participation des travailleurs",
  "88": "Subventions d'équilibre",
  "89": "Impôts sur le résultat",
};
