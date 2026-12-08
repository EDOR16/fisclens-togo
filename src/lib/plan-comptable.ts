/**
 * Recherche du libellé d'un compte dans le plan comptable du dossier (fonction pure).
 *
 * Ordre de recherche :
 *   1. code exact (« 601100 ») ;
 *   2. même code sans les zéros de fin (« 601100 » → « 6011 ») ;
 *   3. compte parent le plus long (« 601150 » → « 6011 », puis « 601 »…).
 * Un résultat issu d'un parent est marqué `exact: false` pour l'affichage.
 */

export type CompteRef = { code: string; libelle: string; archived?: boolean };
export type IndexComptes = Map<string, string>;
export type LibelleTrouve = { code: string; libelle: string; exact: boolean };

export function indexerComptes(comptes: CompteRef[]): IndexComptes {
  const m: IndexComptes = new Map();
  for (const c of comptes) {
    const code = c.code.trim();
    if (!code || c.archived) continue;
    m.set(code, c.libelle.trim());
  }
  return m;
}

export function trouverLibelle(saisie: string, index: IndexComptes): LibelleTrouve | null {
  const code = (saisie || "").replace(/\s/g, "");
  if (!/^\d{2,}$/.test(code) || index.size === 0) return null;

  const exact = index.get(code);
  if (exact) return { code, libelle: exact, exact: true };

  const sansZeros = code.replace(/0+$/, "");
  if (sansZeros.length >= 2 && sansZeros !== code) {
    const l = index.get(sansZeros);
    if (l) return { code: sansZeros, libelle: l, exact: true };
  }

  for (let n = code.length - 1; n >= 2; n--) {
    const parent = code.slice(0, n);
    const l = index.get(parent);
    if (l) return { code: parent, libelle: l, exact: false };
  }
  return null;
}

/**
 * Le libellé de ligne doit-il être (re)rempli automatiquement ?
 * Oui s'il est vide ou s'il contient encore le libellé posé automatiquement
 * pour le compte précédent : on n'écrase jamais un libellé tapé à la main.
 */
export function doitRemplir(libelleActuel: string, dernierAuto: string | undefined): boolean {
  const actuel = (libelleActuel || "").trim();
  return actuel === "" || (dernierAuto !== undefined && actuel === dernierAuto.trim());
}
