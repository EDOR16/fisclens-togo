import { z } from "zod";

export const STATUTS_SIGNALEMENT = ["A_TRAITER", "CORRIGE", "ECARTE"] as const;
export type StatutSignalement = (typeof STATUTS_SIGNALEMENT)[number];

export const PASSAGE_MAX = 500;
export const MESSAGE_MAX = 1000;

/** Ce qu'envoie le lecteur. `site` est un champ piège, invisible : seuls les robots le remplissent. */
export const SignalementSchema = z.object({
  code: z.string().min(1).max(60),
  index: z.number().int().min(0),
  passage: z.string().trim().max(PASSAGE_MAX).default(""),
  message: z.string().trim().min(3).max(MESSAGE_MAX),
  site: z.string().max(200).default(""),
});

const LETTRE = /[\p{L}\p{N}%°'’.,/-]/u;
const LARGEUR = 70;

/** Mot touché à la position donnée, avec un peu de texte autour pour le retrouver ; null hors d'un mot. */
export function motTouche(texte: string, position: number): { mot: string; passage: string } | null {
  let p = position;
  if (!LETTRE.test(texte[p] ?? "")) p -= 1; // toucher juste après la dernière lettre
  if (p < 0 || !LETTRE.test(texte[p] ?? "")) return null;
  let debut = p;
  let fin = p + 1;
  while (debut > 0 && LETTRE.test(texte[debut - 1])) debut--;
  while (fin < texte.length && LETTRE.test(texte[fin])) fin++;
  const mot = texte.slice(debut, fin).replace(/^[.,'’/-]+|[.,'’/-]+$/g, "");
  if (!mot) return null;
  // Coupe le contexte entre deux mots.
  let a = Math.max(0, debut - LARGEUR);
  let b = Math.min(texte.length, fin + LARGEUR);
  while (a > 0 && a < debut && /\S/.test(texte[a - 1])) a++;
  while (b < texte.length && b > fin && /\S/.test(texte[b])) b--;
  const passage = `${a > 0 ? "… " : ""}${texte.slice(a, b).replace(/\s+/g, " ").trim()}${b < texte.length ? " …" : ""}`;
  return { mot, passage: passage.slice(0, PASSAGE_MAX) };
}
