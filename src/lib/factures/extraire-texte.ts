/**
 * Texte d'une facture (photo, scan ou PDF), lu dans le navigateur avec des outils libres
 * servis par FiscLens (public/lecture). Aucun service tiers ne reçoit le document.
 */
import { texteDepuisMots, type MotPositionne } from "./lecture-facture";

type Etape = (message: string) => void;
const BASE = "/lecture";
const PAGES_MAX = 5;
/** Grand côté de l'image lue : assez fin pour un petit texte, supportable par un téléphone. */
const COTE_LECTURE = 2600;

// ─── Types minimaux des outils chargés à la demande ─────────────────────────
interface BoiteTess { x0: number; y0: number; x1: number; y1: number }
interface LigneTess { words: Array<{ text: string; confidence: number; bbox: BoiteTess }> }
interface LecteurOptique {
  setParameters(p: Record<string, string>): Promise<unknown>;
  recognize(image: HTMLCanvasElement, options: object, sortie: object): Promise<{ data: { blocks: Array<{ paragraphs: Array<{ lines: LigneTess[] }> }> | null } }>;
  terminate(): Promise<unknown>;
}
interface PagePdf {
  getViewport(o: { scale: number }): { width: number; height: number };
  getTextContent(): Promise<{ items: Array<{ str?: string; transform?: number[]; width?: number; height?: number }> }>;
  render(o: object): { promise: Promise<void> };
}
interface DocumentPdf { numPages: number; getPage(n: number): Promise<PagePdf>; destroy?(): Promise<void> }

/** Module servi tel quel depuis public/, hors du paquet de l'application. */
const charger = (chemin: string): Promise<any> => import(/* webpackIgnore: true */ `${window.location.origin}${BASE}/${chemin}`);

// ─── Images ─────────────────────────────────────────────────────────────────

function toile(largeur: number, hauteur: number) {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(largeur));
  c.height = Math.max(1, Math.round(hauteur));
  const g = c.getContext("2d", { willReadFrequently: true });
  if (!g) throw new Error("Ce navigateur ne permet pas de lire l'image.");
  return { c, g };
}

async function ouvrirImage(fichier: Blob, cote: number, agrandir: boolean): Promise<HTMLCanvasElement> {
  let image: ImageBitmap;
  try {
    image = await createImageBitmap(fichier, { imageOrientation: "from-image" });
  } catch {
    throw new Error("Format d'image non pris en charge. Utilisez une photo JPEG ou PNG, ou un PDF.");
  }
  const f = Math.min(cote / Math.max(image.width, image.height), agrandir ? 3 : 1);
  const { c, g } = toile(image.width * f, image.height * f);
  g.fillStyle = "#fff";
  g.fillRect(0, 0, c.width, c.height);
  g.imageSmoothingQuality = "high";
  g.drawImage(image, 0, 0, c.width, c.height);
  image.close();
  return c;
}

/** Passe en gris et efface les ombres : chaque point est comparé à la clarté du papier autour de lui. */
function eclaircir(source: HTMLCanvasElement): HTMLCanvasElement {
  const { width: l, height: h } = source;
  const g = source.getContext("2d", { willReadFrequently: true })!;
  const image = g.getImageData(0, 0, l, h);
  const d = image.data;
  const gris = new Uint8Array(l * h);
  for (let i = 0; i < gris.length; i++) gris[i] = (d[4 * i] * 77 + d[4 * i + 1] * 150 + d[4 * i + 2] * 29) >> 8;

  // Clarté du papier, par carreau : un niveau élevé (90 %) ignore l'encre
  const pas = 32, cl = Math.ceil(l / pas), ch = Math.ceil(h / pas);
  const fond = new Float32Array(cl * ch);
  const histo = new Uint32Array(256);
  for (let cy = 0; cy < ch; cy++)
    for (let cx = 0; cx < cl; cx++) {
      histo.fill(0);
      let n = 0;
      for (let y = Math.max(0, cy * pas - pas); y < Math.min(h, (cy + 2) * pas); y += 2)
        for (let x = Math.max(0, cx * pas - pas); x < Math.min(l, (cx + 2) * pas); x += 2) { histo[gris[y * l + x]]++; n++; }
      let reste = n * 0.1, v = 255;
      while (v > 0 && (reste -= histo[v]) > 0) v--;
      fond[cy * cl + cx] = Math.max(40, v);
    }
  for (let y = 0; y < h; y++) {
    const fy = Math.min(ch - 1, Math.max(0, y / pas - 0.5)), y0 = Math.floor(fy), y1 = Math.min(ch - 1, y0 + 1), ty = fy - y0;
    for (let x = 0; x < l; x++) {
      const fx = Math.min(cl - 1, Math.max(0, x / pas - 0.5)), x0 = Math.floor(fx), x1 = Math.min(cl - 1, x0 + 1), tx = fx - x0;
      const papier = (fond[y0 * cl + x0] * (1 - tx) + fond[y0 * cl + x1] * tx) * (1 - ty) + (fond[y1 * cl + x0] * (1 - tx) + fond[y1 * cl + x1] * tx) * ty;
      const i = y * l + x;
      d[4 * i] = d[4 * i + 1] = d[4 * i + 2] = Math.min(255, (gris[i] * 255) / papier);
      d[4 * i + 3] = 255;
    }
  }
  g.putImageData(image, 0, 0);
  return source;
}

/**
 * Efface les traits de tableau, cadres et bords de table, qui empêchent la lecture des cellules :
 * tout ensemble de points sombres reliés entre eux et bien plus grand qu'une lettre.
 */
function effacerTraits(source: HTMLCanvasElement): HTMLCanvasElement {
  const { width: l, height: h } = source;
  const g = source.getContext("2d", { willReadFrequently: true })!;
  const image = g.getImageData(0, 0, l, h);
  const d = image.data;
  const sombre = new Uint8Array(l * h);
  for (let i = 0; i < sombre.length; i++) sombre[i] = d[4 * i] < 140 ? 1 : 0;
  const limite = Math.max(l, h) * 0.06;
  const pile = new Int32Array(l * h);
  for (let depart = 0; depart < sombre.length; depart++) {
    if (sombre[depart] !== 1) continue;
    // La pile garde tous les points de l'ensemble : rien n'en est retiré avant la fin
    let fin = 0, x0 = l, x1 = 0, y0 = h, y1 = 0;
    pile[fin++] = depart;
    sombre[depart] = 2;
    for (let k = 0; k < fin; k++) {
      const p = pile[k], x = p % l, y = (p - x) / l;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
      for (let vy = Math.max(0, y - 1); vy <= Math.min(h - 1, y + 1); vy++)
        for (let vx = Math.max(0, x - 1); vx <= Math.min(l - 1, x + 1); vx++) {
          const v = vy * l + vx;
          if (sombre[v] === 1) { sombre[v] = 2; pile[fin++] = v; }
        }
    }
    if (x1 - x0 < limite && y1 - y0 < limite) continue;
    for (let k = 0; k < fin; k++) {
      const p = pile[k], x = p % l, y = (p - x) / l;
      // Un point de marge efface aussi le bord gris du trait
      for (let vy = Math.max(0, y - 1); vy <= Math.min(h - 1, y + 1); vy++)
        for (let vx = Math.max(0, x - 1); vx <= Math.min(l - 1, x + 1); vx++) {
          const v = 4 * (vy * l + vx);
          d[v] = d[v + 1] = d[v + 2] = 255;
        }
    }
  }
  g.putImageData(image, 0, 0);
  return source;
}

// ─── Lecture optique ────────────────────────────────────────────────────────

async function ouvrirLecteur(etape: Etape): Promise<LecteurOptique> {
  etape("Chargement du lecteur (quelques Mo, la première fois)...");
  const tess = (await charger("tesseract/tesseract.esm.min.js")).default;
  const dossier = `${window.location.origin}${BASE}/tesseract`;
  const lecteur: LecteurOptique = await tess.createWorker("fra", 1, {
    workerPath: `${dossier}/worker.min.js`,
    corePath: dossier,
    langPath: dossier,
    workerBlobURL: false,
    logger: (m: { status: string; progress: number }) => {
      if (m.status === "recognizing text") etape(`Lecture du texte : ${Math.round(m.progress * 100)} %`);
    },
  });
  await lecteur.setParameters({ tessedit_pageseg_mode: "6", user_defined_dpi: "300" });
  return lecteur;
}

async function lireImage(lecteur: LecteurOptique, image: HTMLCanvasElement): Promise<string> {
  const { data } = await lecteur.recognize(effacerTraits(eclaircir(image)), { rotateAuto: true }, { blocks: true, text: false });
  const mots: MotPositionne[] = (data.blocks ?? [])
    .flatMap((b) => b.paragraphs.flatMap((p) => p.lines.flatMap((l) => l.words)))
    // Traits de tableau et taches : signes isolés sans lettre ni chiffre, ou lus sans certitude
    .filter((m) => /[\p{L}\p{N}%:]/u.test(m.text) && m.confidence > 20)
    .map((m) => ({ texte: m.text.replace(/[|[\]{}_]/g, ""), ...m.bbox }));
  return texteDepuisMots(mots);
}

// ─── PDF ────────────────────────────────────────────────────────────────────

async function lirePdf(fichier: File, etape: Etape): Promise<string> {
  etape("Ouverture du PDF...");
  const pdfjs = await charger("pdfjs/pdf.min.mjs");
  const dossier = `${window.location.origin}${BASE}/pdfjs`;
  pdfjs.GlobalWorkerOptions.workerSrc = `${dossier}/pdf.worker.min.mjs`;
  let doc: DocumentPdf;
  try {
    doc = await pdfjs.getDocument({ data: new Uint8Array(await fichier.arrayBuffer()), wasmUrl: `${dossier}/wasm/`, isEvalSupported: false }).promise;
  } catch (e) {
    throw new Error((e as Error)?.name === "PasswordException" ? "Ce PDF est protégé par un mot de passe." : "Ce PDF est endommagé ou illisible.");
  }
  let lecteur: LecteurOptique | null = null;
  try {
    const pages: string[] = [];
    for (let n = 1; n <= Math.min(doc.numPages, PAGES_MAX); n++) {
      const page = await doc.getPage(n);
      const vue = page.getViewport({ scale: 1 });
      const mots: MotPositionne[] = (await page.getTextContent()).items
        .filter((i) => i.str?.trim() && i.transform)
        .map((i) => {
          const [, , , , x, y] = i.transform!;
          const h = i.height || Math.abs(i.transform![3]) || 10;
          return { texte: i.str!.trim(), x0: x, x1: x + (i.width ?? 0), y0: vue.height - y - h, y1: vue.height - y };
        });
      const texte = texteDepuisMots(mots);
      if (texte.replace(/\s/g, "").length >= 40) { pages.push(texte); continue; }
      // Page scannée : pas de texte enregistré, on la lit comme une photo
      const vueLecture = page.getViewport({ scale: COTE_LECTURE / Math.max(vue.width, vue.height) });
      const { c, g } = toile(vueLecture.width, vueLecture.height);
      // « print » : le rendu continue même si l'onglet passe en arrière-plan
      await page.render({ canvas: c, canvasContext: g, viewport: vueLecture, background: "#ffffff", intent: "print" }).promise;
      lecteur ??= await ouvrirLecteur(etape);
      pages.push(await lireImage(lecteur, c));
    }
    return pages.join("\n");
  } finally {
    await lecteur?.terminate();
    await doc.destroy?.();
  }
}

// ─── Entrées publiques ──────────────────────────────────────────────────────

const estPdf = (f: File) => f.type === "application/pdf" || /\.pdf$/i.test(f.name);

export async function extraireTexte(fichier: File, etape: Etape): Promise<string> {
  if (estPdf(fichier)) return lirePdf(fichier, etape);
  etape("Préparation de l'image...");
  const image = await ouvrirImage(fichier, COTE_LECTURE, true);
  const lecteur = await ouvrirLecteur(etape);
  try {
    return await lireImage(lecteur, image);
  } finally {
    await lecteur.terminate();
  }
}

/** Taille au-delà de laquelle l'hébergeur refuse l'envoi (4,5 Mo par requête, marge comprise). */
const PIECE_MAX = 4_000_000;

/** Pièce à joindre à l'écriture : photo allégée, PDF tel quel. Null si elle reste trop lourde. */
export async function preparerPiece(fichier: File): Promise<string | null> {
  if (estPdf(fichier)) {
    const url = await new Promise<string>((ok, ko) => {
      const r = new FileReader();
      r.onload = () => ok(r.result as string);
      r.onerror = () => ko(new Error("Fichier illisible"));
      r.readAsDataURL(fichier);
    });
    return url.length <= PIECE_MAX ? url : null;
  }
  const image = await ouvrirImage(fichier, 2000, false);
  for (const qualite of [0.8, 0.6, 0.4]) {
    const url = image.toDataURL("image/jpeg", qualite);
    if (url.length <= PIECE_MAX) return url;
  }
  return null;
}
