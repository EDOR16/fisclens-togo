/**
 * Validation des pièces justificatives annexées à l'auto-diagnostic.
 * Fonction pure : testable sans base ni requête HTTP.
 */

export const PIECE_TAILLE_MAX = 10 * 1024 * 1024; // 10 Mo (contenu décodé)

export const PIECE_MIMES_AUTORISES = [
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.ms-excel",
  "image/png",
  "image/jpeg",
] as const;

export const PIECE_TYPES = ["DSF", "BALANCE", "GRAND_LIVRE", "AMORTISSEMENT", "BANQUE", "QUITTANCE", "AUTRE"] as const;

export type PieceValidee = {
  fileName: string;
  fileType: (typeof PIECE_TYPES)[number];
  mimeType: string;
  fileSize: number;
  /** Data URL normalisée (data:<mime>;base64,<contenu>). */
  fileData: string;
  /** Contenu décodé, pour le calcul de l'empreinte. */
  contenu: Buffer;
  notes: string | null;
};

export type ResultatValidation = { ok: true; piece: PieceValidee } | { ok: false; erreur: string };

const DATA_URL = /^data:([a-z0-9.+\-\/]+);base64,([A-Za-z0-9+/=\s]+)$/i;

export function validerPieceJointe(body: Record<string, unknown>): ResultatValidation {
  const fileName = typeof body.fileName === "string" ? body.fileName.trim().slice(0, 255) : "";
  const fileData = typeof body.fileData === "string" ? body.fileData : "";
  if (!fileName || !fileData) return { ok: false, erreur: "Le fichier et son contenu sont obligatoires." };

  // Rejet rapide avant décodage : base64 ≈ 4/3 de la taille utile.
  if (fileData.length > Math.ceil((PIECE_TAILLE_MAX * 4) / 3) + 200) {
    return { ok: false, erreur: "Fichier trop volumineux (10 Mo maximum)." };
  }

  const m = DATA_URL.exec(fileData);
  if (!m) return { ok: false, erreur: "Contenu de fichier invalide (data URL base64 attendue)." };
  const mimeType = m[1].toLowerCase();
  if (!(PIECE_MIMES_AUTORISES as readonly string[]).includes(mimeType)) {
    return { ok: false, erreur: "Format non autorisé (PDF, Excel, PNG ou JPEG uniquement)." };
  }

  const contenu = Buffer.from(m[2].replace(/\s/g, ""), "base64");
  if (contenu.length === 0) return { ok: false, erreur: "Fichier vide." };
  if (contenu.length > PIECE_TAILLE_MAX) return { ok: false, erreur: "Fichier trop volumineux (10 Mo maximum)." };

  const fileType = (PIECE_TYPES as readonly string[]).includes(String(body.fileType))
    ? (body.fileType as PieceValidee["fileType"])
    : "AUTRE";
  const notes = typeof body.notes === "string" && body.notes.trim() ? body.notes.trim().slice(0, 500) : null;

  return {
    ok: true,
    piece: {
      fileName,
      fileType,
      mimeType,
      fileSize: contenu.length,
      fileData: `data:${mimeType};base64,${contenu.toString("base64")}`,
      contenu,
      notes,
    },
  };
}
