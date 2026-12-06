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
