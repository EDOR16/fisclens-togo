/**
 * Texte d'un document, lu dans le navigateur : la facture ne quitte pas l'appareil pour cette étape.
 */
export async function extraireTexte(fichier: File, etape: (message: string) => void): Promise<string> {
  if (/^text\//.test(fichier.type)) return fichier.text();
  etape("Préparation de la saisie...");
  throw new Error("La lecture des photos et des PDF n'est pas encore installée. Le document reste joint : complétez les champs, ou collez le texte de la facture.");
}
