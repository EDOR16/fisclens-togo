/**
 * Système comptable du dossier (fonctions pures, sans base de données).
 *
 * L'Acte uniforme OHADA relatif au droit comptable (AUDCIF révisé) prévoit
 * plusieurs référentiels selon la taille et la nature de l'entité :
 *   - NORMAL  : SYSCOHADA, système normal (bilan, compte de résultat, TFT, notes) ;
 *   - SMT     : SYSCOHADA, système minimal de trésorerie (très petites entités,
 *               comptabilité de recettes et de dépenses) ;
 *   - SYCEBNL : système comptable des entités à but non lucratif
 *               (associations, ONG, fondations).
 *
 * Le régime FISCAL (réel, RSI, TPU) est un choix distinct, gardé dans `Tenant.regime`.
 */

export type SystemeComptable = "NORMAL" | "SMT" | "SYCEBNL";

export const SYSTEMES_COMPTABLES: ReadonlyArray<{
  value: SystemeComptable;
  label: string;
  description: string;
}> = [
  {
    value: "NORMAL",
    label: "SYSCOHADA, système normal",
    description: "PME et grandes entreprises : bilan, compte de résultat, tableau des flux et notes annexes.",
  },
  {
    value: "SMT",
    label: "SYSCOHADA, système minimal de trésorerie (SMT)",
    description: "Très petites entreprises sous les seuils de chiffre d'affaires : livre des recettes et des dépenses.",
  },
  {
    value: "SYCEBNL",
    label: "SYCEBNL, entités à but non lucratif",
    description: "Associations, ONG, fondations : terminologie excédent / déficit et fonds propres associatifs.",
  },
];

export function normaliserSysteme(v: unknown): SystemeComptable {
  return v === "SMT" || v === "SYCEBNL" ? v : "NORMAL";
}

export function libelleSysteme(v: unknown): string {
  const s = normaliserSysteme(v);
  return SYSTEMES_COMPTABLES.find((x) => x.value === s)!.label;
}

// ---------------------------------------------------------------------------
// Seuils du système minimal de trésorerie
// ---------------------------------------------------------------------------

export type CategorieSmt = "NEGOCE" | "ARTISANAT" | "SERVICES";

/**
 * Chiffre d'affaires annuel maximal pour tenir un SMT (F CFA), d'après l'article 13
 * de l'AUDCIF révisé. Les États peuvent fixer d'autres seuils : à faire valider
 * par un expert-comptable avant tout usage officiel.
 */
export const SEUILS_SMT: Record<CategorieSmt, number> = {
  NEGOCE: 60_000_000,
  ARTISANAT: 40_000_000,
  SERVICES: 30_000_000,
};

export const LIBELLES_CATEGORIE_SMT: Record<CategorieSmt, string> = {
  NEGOCE: "négoce (achat-revente)",
  ARTISANAT: "artisanat et production",
  SERVICES: "services",
};

/**
 * Déduit la catégorie de seuil à partir du secteur saisi dans la fiche entreprise.
 * Commerce → négoce ; industrie, agroalimentaire, agriculture → artisanat et production ;
 * tout le reste (y compris un secteur vide) → services, le seuil le plus bas, par prudence.
 */
export function categorieSmt(secteurActivite: string | null | undefined): CategorieSmt {
  const s = (secteurActivite || "").toLowerCase();
  if (s.includes("commerce") || s.includes("distribution") || s.includes("négoce")) return "NEGOCE";
  if (s.includes("industrie") || s.includes("agro") || s.includes("agricult") || s.includes("artisan")) return "ARTISANAT";
  return "SERVICES";
}

export type EligibiliteSmt = {
  categorie: CategorieSmt;
  seuil: number;
  chiffreAffaires: number;
  eligible: boolean;
  /** Montant au-delà du seuil (0 si le seuil est respecté). */
  depassement: number;
};

export function verifierEligibiliteSmt(chiffreAffaires: number, secteurActivite?: string | null): EligibiliteSmt {
  const categorie = categorieSmt(secteurActivite);
  const seuil = SEUILS_SMT[categorie];
  const ca = Math.max(0, Math.round(chiffreAffaires || 0));
  return { categorie, seuil, chiffreAffaires: ca, eligible: ca <= seuil, depassement: Math.max(0, ca - seuil) };
}

// ---------------------------------------------------------------------------
// Livre des recettes et des dépenses (SMT)
// ---------------------------------------------------------------------------

export type SensSmt = "RECETTE" | "DEPENSE";
export type MoyenSmt = "CAISSE" | "BANQUE" | "TMONEY";

export type NatureSmt = {
  code: string;
  sens: SensSmt;
  libelle: string;
  /** Compte de contrepartie : il existe dans le plan créé pour chaque dossier. */
  compte: string;
  /** false pour les mouvements qui ne sont pas du résultat (apport, emprunt, matériel). */
  exploitation: boolean;
};

export const NATURES_SMT: ReadonlyArray<NatureSmt> = [
  { code: "VENTE_MARCHANDISES", sens: "RECETTE", libelle: "Ventes de marchandises", compte: "701100", exploitation: true },
  { code: "PRESTATIONS", sens: "RECETTE", libelle: "Prestations de services, consultations", compte: "706100", exploitation: true },
  { code: "PRODUITS_ACCESSOIRES", sens: "RECETTE", libelle: "Autres recettes d'activité", compte: "707100", exploitation: true },
  { code: "APPORT", sens: "RECETTE", libelle: "Apport de l'exploitant", compte: "101000", exploitation: false },
  { code: "EMPRUNT_RECU", sens: "RECETTE", libelle: "Emprunt reçu", compte: "162000", exploitation: false },
  { code: "ACHAT_MARCHANDISES", sens: "DEPENSE", libelle: "Achats de marchandises", compte: "601100", exploitation: true },
  { code: "FOURNITURES", sens: "DEPENSE", libelle: "Fournitures et petits consommables", compte: "605100", exploitation: true },
  { code: "TRANSPORT", sens: "DEPENSE", libelle: "Transports", compte: "612100", exploitation: true },
  { code: "LOYER", sens: "DEPENSE", libelle: "Loyer et charges locatives", compte: "622100", exploitation: true },
  { code: "ENTRETIEN", sens: "DEPENSE", libelle: "Entretien et réparations", compte: "624100", exploitation: true },
  { code: "TELECOM", sens: "DEPENSE", libelle: "Téléphone et internet", compte: "628100", exploitation: true },
  { code: "FRAIS_BANCAIRES", sens: "DEPENSE", libelle: "Frais bancaires", compte: "631100", exploitation: true },
  { code: "IMPOTS", sens: "DEPENSE", libelle: "Impôts et taxes (patente, TPU…)", compte: "641100", exploitation: true },
  { code: "SALAIRES", sens: "DEPENSE", libelle: "Salaires", compte: "661100", exploitation: true },
  { code: "CHARGES_SOCIALES", sens: "DEPENSE", libelle: "Cotisations sociales (CNSS, AMU)", compte: "664100", exploitation: true },
  { code: "MATERIEL", sens: "DEPENSE", libelle: "Achat de matériel durable", compte: "241000", exploitation: false },
  { code: "REMBOURSEMENT_EMPRUNT", sens: "DEPENSE", libelle: "Remboursement d'emprunt", compte: "162000", exploitation: false },
];

/**
 * Comptes de trésorerie du SMT. T-Money (Togocom) est de la monnaie électronique :
 * compte 552 « Monnaie électronique téléphone portable » du SYSCOHADA révisé.
 */
export const COMPTES_TRESORERIE_SMT: Record<MoyenSmt, string> = {
  CAISSE: "571100",
  BANQUE: "521100",
  TMONEY: "552100",
};

export const LIBELLES_MOYEN_SMT: Record<MoyenSmt, string> = {
  CAISSE: "Caisse (espèces)",
  BANQUE: "Banque",
  TMONEY: "T-Money",
};

/** Le journal reste BANQUE pour T-Money : la liste des journaux de FiscLens est fixe. */
export const JOURNAL_MOYEN_SMT: Record<MoyenSmt, "CAISSE" | "BANQUE"> = {
  CAISSE: "CAISSE",
  BANQUE: "BANQUE",
  TMONEY: "BANQUE",
};

const LIBELLES_COMPTES_TRESORERIE: Record<string, string> = {
  "571100": "Caisse principale",
  "521100": "Banque",
  "552100": "T-Money (monnaie électronique)",
};

export type CompteRequisSmt = { code: string; libelle: string; classe: number };

/** Tous les comptes dont le livre SMT a besoin : à créer dans le plan du dossier s'ils manquent. */
export function comptesRequisSmt(): CompteRequisSmt[] {
  const map = new Map<string, string>();
  for (const [code, libelle] of Object.entries(LIBELLES_COMPTES_TRESORERIE)) map.set(code, libelle);
  for (const n of NATURES_SMT) if (!map.has(n.compte)) map.set(n.compte, n.libelle);
  return [...map.entries()].map(([code, libelle]) => ({ code, libelle, classe: Number(code[0]) }));
}

export function natureSmt(code: string): NatureSmt | undefined {
  return NATURES_SMT.find((n) => n.code === code);
}

export type MouvementSmt = {
  nature: string;
  moyen: MoyenSmt;
  montant: number;
  date: string; // YYYY-MM-DD
  libelle: string;
  piece: string;
};

export type LigneEcriture = { accountCode: string; libelle: string; debit: number; credit: number };
export type EcritureSmt = { journal: "CAISSE" | "BANQUE"; date: string; piece: string; lines: LigneEcriture[] };

export class MouvementSmtError extends Error {}

/**
 * Transforme une recette ou une dépense en écriture équilibrée.
 *   Recette : débit caisse/banque, crédit compte de la nature.
 *   Dépense : débit compte de la nature, crédit caisse/banque.
 */
export function construireEcritureSmt(m: MouvementSmt): EcritureSmt {
  const nature = natureSmt(m.nature);
  if (!nature) throw new MouvementSmtError("Nature de recette ou de dépense inconnue");
  const montant = Math.round(Number(m.montant));
  if (!Number.isFinite(montant) || montant <= 0) throw new MouvementSmtError("Le montant doit être supérieur à zéro");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(m.date || "")) throw new MouvementSmtError("Date invalide (AAAA-MM-JJ)");
  if (!m.piece?.trim()) throw new MouvementSmtError("Le numéro de reçu ou de pièce est obligatoire");
  if (!Object.prototype.hasOwnProperty.call(COMPTES_TRESORERIE_SMT, m.moyen)) throw new MouvementSmtError("Moyen de paiement inconnu");

  const libelle = (m.libelle || "").trim() || nature.libelle;
  const tresorerie = COMPTES_TRESORERIE_SMT[m.moyen];
  const lignes: LigneEcriture[] =
    nature.sens === "RECETTE"
      ? [
          { accountCode: tresorerie, libelle, debit: montant, credit: 0 },
          { accountCode: nature.compte, libelle, debit: 0, credit: montant },
        ]
      : [
          { accountCode: nature.compte, libelle, debit: montant, credit: 0 },
          { accountCode: tresorerie, libelle, debit: 0, credit: montant },
        ];
  return { journal: JOURNAL_MOYEN_SMT[m.moyen], date: m.date, piece: m.piece.trim(), lines: lignes };
}

// ---------------------------------------------------------------------------
// Synthèse du livre de trésorerie
// ---------------------------------------------------------------------------

export type EcritureLue = {
  id: string;
  date: string;
  piece: string;
  libelle?: string | null;
  lines: Array<{ accountCode: string; libelle?: string | null; debit: number; credit: number }>;
};

export type LigneLivre = {
  id: string;
  date: string;
  piece: string;
  libelle: string;
  moyen: MoyenSmt | "AUTRE";
  compte: string;
  categorie: string;
  recette: number;
  depense: number;
};

export type TotalCategorie = { categorie: string; compte: string; recette: number; depense: number };

export type SyntheseTresorerie = {
  soldeOuverture: number;
  totalRecettes: number;
  totalDepenses: number;
  soldeCloture: number;
  /** Recettes - dépenses d'exploitation, sans apports, emprunts ni matériel. */
  resultatTresorerie: number;
  chiffreAffaires: number;
  lignes: LigneLivre[];
  parCategorie: TotalCategorie[];
};

const estTresorerie = (code: string) => code.startsWith("52") || code.startsWith("53") || code.startsWith("55") || code.startsWith("57");

function categorieDeCompte(code: string): { libelle: string; exploitation: boolean } {
  const exact = NATURES_SMT.find((n) => n.compte === code);
  if (exact) {
    const memeCompte = NATURES_SMT.filter((n) => n.compte === code);
    // 162000 sert à la fois pour l'emprunt reçu et son remboursement.
    return memeCompte.length > 1
      ? { libelle: "Emprunts", exploitation: false }
      : { libelle: exact.libelle, exploitation: exact.exploitation };
  }
  const classe = code[0];
  if (classe === "7") return { libelle: "Autres recettes", exploitation: true };
  if (classe === "6") return { libelle: "Autres dépenses", exploitation: true };
  return { libelle: "Autres mouvements", exploitation: false };
}

/**
 * Construit le livre des recettes et des dépenses d'un exercice.
 * `avant` : écritures antérieures à l'exercice (pour le solde d'ouverture).
 * `exercice` : écritures de l'exercice.
 * Un virement caisse → banque (uniquement des comptes de trésorerie) n'est ni une
 * recette ni une dépense : il est ignoré dans les totaux.
 */
export function syntheseTresorerie(avant: EcritureLue[], exercice: EcritureLue[]): SyntheseTresorerie {
  const n = (x: unknown) => Number(x) || 0;

  let soldeOuverture = 0;
  for (const e of avant)
    for (const l of e.lines) if (estTresorerie(l.accountCode)) soldeOuverture += n(l.debit) - n(l.credit);

  const lignes: LigneLivre[] = [];
  const cat = new Map<string, TotalCategorie>();
  let resultatTresorerie = 0;
  let chiffreAffaires = 0;

  const tri = [...exercice].sort((a, b) => a.date.localeCompare(b.date) || a.piece.localeCompare(b.piece));
  for (const e of tri) {
    for (const l of e.lines) if (l.accountCode.startsWith("70")) chiffreAffaires += n(l.credit) - n(l.debit);

    const treso = e.lines.filter((l) => estTresorerie(l.accountCode));
    if (treso.length === 0) continue;
    const contreparties = e.lines.filter((l) => !estTresorerie(l.accountCode));
    if (contreparties.length === 0) continue; // virement interne

    const moyenCode = treso[0].accountCode;
    const moyen: LigneLivre["moyen"] = moyenCode.startsWith("57")
      ? "CAISSE"
      : moyenCode.startsWith("52")
        ? "BANQUE"
        : moyenCode.startsWith("552")
          ? "TMONEY"
          : "AUTRE";

    for (const c of contreparties) {
      const net = n(c.credit) - n(c.debit); // > 0 : recette ; < 0 : dépense
      if (net === 0) continue;
      const { libelle, exploitation } = categorieDeCompte(c.accountCode);
      const recette = net > 0 ? net : 0;
      const depense = net < 0 ? -net : 0;
      lignes.push({
        id: e.id,
        date: e.date,
        piece: e.piece,
        libelle: (c.libelle || e.libelle || libelle) as string,
        moyen,
        compte: c.accountCode,
        categorie: libelle,
        recette,
        depense,
      });
      const t = cat.get(libelle) ?? { categorie: libelle, compte: c.accountCode, recette: 0, depense: 0 };
      t.recette += recette;
      t.depense += depense;
      cat.set(libelle, t);
      if (exploitation) resultatTresorerie += recette - depense;
    }
  }

  const totalRecettes = lignes.reduce((s, l) => s + l.recette, 0);
  const totalDepenses = lignes.reduce((s, l) => s + l.depense, 0);
  return {
    soldeOuverture,
    totalRecettes,
    totalDepenses,
    soldeCloture: soldeOuverture + totalRecettes - totalDepenses,
    resultatTresorerie,
    chiffreAffaires,
    lignes,
    parCategorie: [...cat.values()].sort((a, b) => b.recette - a.recette || b.depense - a.depense),
  };
}

// ---------------------------------------------------------------------------
// Terminologie des états financiers
// ---------------------------------------------------------------------------

export type TermesEtats = {
  resultat: string;
  benefice: string;
  perte: string;
  capitauxPropres: string;
};

export function termesEtats(systeme: unknown): TermesEtats {
  if (normaliserSysteme(systeme) === "SYCEBNL") {
    return {
      resultat: "Excédent ou déficit de l'exercice",
      benefice: "Excédent de l'exercice",
      perte: "Déficit de l'exercice",
      capitauxPropres: "Fonds propres et ressources assimilées",
    };
  }
  return {
    resultat: "Résultat net de l'exercice",
    benefice: "Résultat net de l'exercice (Bénéfice)",
    perte: "Résultat net de l'exercice (Perte)",
    capitauxPropres: "Capitaux propres et ressources nettes",
  };
}
