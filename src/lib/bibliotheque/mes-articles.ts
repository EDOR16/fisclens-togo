/**
 * Articles gardés en favori et derniers articles lus. Tout reste dans le
 * navigateur (localStorage) : aucun compte, rien n'est envoyé au serveur.
 */

export type ArticleGarde = { code: string; index: number; numero: string; titre: string; pays: string; court: string };
export type Liste = "favoris" | "historique";

const CLES: Record<Liste, string> = { favoris: "fl-textes-favoris", historique: "fl-textes-historique" };
const EVENEMENT = "fl-mes-articles";
export const MAX_HISTORIQUE = 50;

const meme = (a: Pick<ArticleGarde, "code" | "index">, b: Pick<ArticleGarde, "code" | "index">) => a.code === b.code && a.index === b.index;

export function lireListe(brut: string | null): ArticleGarde[] {
  if (!brut) return [];
  try {
    const l: unknown = JSON.parse(brut);
    if (!Array.isArray(l)) return [];
    return l.filter((a): a is ArticleGarde => !!a && typeof a.code === "string" && Number.isInteger(a.index) && typeof a.numero === "string" && typeof a.titre === "string" && typeof a.pays === "string" && typeof a.court === "string");
  } catch {
    return [];
  }
}

export const contient = (liste: ArticleGarde[], a: Pick<ArticleGarde, "code" | "index">) => liste.some((x) => meme(x, a));
/** Ajoute en tête, ou retire si l'article y est déjà. */
export const basculer = (liste: ArticleGarde[], a: ArticleGarde) => (contient(liste, a) ? liste.filter((x) => !meme(x, a)) : [a, ...liste]);
/** Le dernier lu en tête, sans doublon. */
export const noterLecture = (liste: ArticleGarde[], a: ArticleGarde) => [a, ...liste.filter((x) => !meme(x, a))].slice(0, MAX_HISTORIQUE);

// ─── Navigateur ───

export function brutListe(liste: Liste): string | null {
  try {
    return window.localStorage.getItem(CLES[liste]);
  } catch {
    return null;
  }
}

export function changerListe(liste: Liste, f: (l: ArticleGarde[]) => ArticleGarde[]) {
  try {
    window.localStorage.setItem(CLES[liste], JSON.stringify(f(lireListe(brutListe(liste)))));
  } catch {
    // Stockage refusé (navigation privée) : la lecture reste possible, sans mémoire.
  }
  window.dispatchEvent(new Event(EVENEMENT));
}

export function suivreListes(rappel: () => void) {
  window.addEventListener(EVENEMENT, rappel);
  window.addEventListener("storage", rappel);
  return () => {
    window.removeEventListener(EVENEMENT, rappel);
    window.removeEventListener("storage", rappel);
  };
}
