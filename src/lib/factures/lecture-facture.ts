/**
 * Lecture d'une facture par règles, sans service d'IA ni API payante.
 *
 * Entrée : le texte de la facture (les colonnes sont séparées par au moins deux espaces).
 * Principes :
 *  - une donnée non lue reste vide et signalée : jamais de valeur par défaut ;
 *  - les montants sont recoupés par le calcul (HT + TVA = TTC, quantité × prix = total) ;
 *  - les mentions recherchées sont celles de la facture normalisée (LPF togolais, art. 64).
 */

export type Origine = "LU" | "CALCULE" | "ABSENT";
export interface Champ<T> { valeur: T | null; origine: Origine }

export type NatureAchat =
  | "MARCHANDISE" | "ENERGIE" | "EAU" | "CARBURANT" | "TELECOM" | "FOURNITURE"
  | "ENTRETIEN" | "LOYER" | "TRANSPORT" | "ASSURANCE" | "PUBLICITE" | "HONORAIRES" | "SERVICE";
export type ModePaiement = "CREDIT" | "ESPECES" | "BANQUE" | "MOBILE";

export interface PartieFacture { nom: string | null; nif: string | null; rccm: string | null }
export interface ArticleLu { designation: string; quantity: number; puHT: number; totalHT: number }
export interface Alerte { niveau: "BLOQUANT" | "ATTENTION"; message: string }
export interface MentionLegale { code: string; libelle: string; etat: "PRESENTE" | "ABSENTE" | "A_VERIFIER" }

/** Entreprise connectée : sert à reconnaître une vente d'un achat. */
export interface ContexteLecture { nif?: string | null; nom?: string | null; pays?: string | null; aujourdhui?: string }

export interface LectureFacture {
  sens: "ACHAT" | "VENTE";
  sensOrigine: "NIF" | "NOM" | "DEFAUT";
  numero: Champ<string>;
  date: Champ<string>;
  emetteur: PartieFacture;
  client: PartieFacture;
  montantHT: Champ<number>;
  tauxTVA: Champ<number>;
  montantTVA: Champ<number>;
  montantTTC: Champ<number>;
  sansTVA: "EXONERE" | "NE_FACTURE_PAS" | null;
  modePaiement: ModePaiement;
  nature: NatureAchat;
  articles: ArticleLu[];
  mentions: MentionLegale[];
  alertes: Alerte[];
}

const sansAccent = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
// Longueur conservée sur un texte NFC : les positions restent valables. (\b ignore les lettres accentuées.)
const cle = (s: string) => sansAccent(s).toUpperCase().replace(/[^A-Z0-9]+/g, " ").trim();
const chiffresSeuls = (s: string) => s.replace(/\D/g, "");

// ─── Nombres ────────────────────────────────────────────────────────────────

/** Corrige les confusions courantes de la lecture optique (O/0, l/1, S/5, B/8) dans un nombre, sans toucher aux mots (« BOIS »). */
function reparerChiffres(s: string): string {
  return s.replace(/(?<![A-Za-zÀ-ÿ0-9])[Il|]?\d[\dOo]*(?:[ .,](?=[OolIBS|]{0,2}\d|[Oo]{3})[\dOoIl|SB]{3})*(?![A-Za-zÀ-ÿ0-9])/g, (m) =>
    m.replace(/[Oo]/g, "0").replace(/[Il|]/g, "1").replace(/S/g, "5").replace(/B/g, "8")
  );
}

/** « 1 234 567 », « 1.234.567 », « 59 000,00 » → entier en FCFA. Null si l'écriture n'est pas celle d'un montant. */
export function lireMontant(brut: string): number | null {
  let s = brut.replace(/[\u00a0\u202f]/g, " ").trim();
  // Deux décimales finales : 59 000,00 ou 118000.50
  let decimales = 0;
  const d = s.match(/[.,](\d{2})$/);
  if (d) { decimales = Number(d[1]) / 100; s = s.slice(0, -3); }
  if (!/^\d+$/.test(s) && !/^\d{1,3}(?:([ .,])\d{3})(?:\1\d{3})*$/.test(s)) return null;
  if (/^0\d/.test(s)) return null; // « 000 250 » : morceau d'un nombre mal coupé
  const n = Number(chiffresSeuls(s));
  return Number.isSafeInteger(n) ? Math.round(n + decimales) : null;
}

const MONTANT = /\d{1,3}(?:[ \u00a0\u202f]\d{3})+(?:[.,]\d{2})?(?!\d)|\d{1,3}(?:\.\d{3})+(?:,\d{2})?(?!\d)|\d{1,3}(?:,\d{3})+(?:\.\d{2})?(?!\d)|\d+(?:[.,]\d{2})?(?!\d)/g;

/** Montants d'une ligne, les pourcentages étant retirés. */
function montantsDe(ligne: string): number[] {
  const propre = reparerChiffres(ligne).replace(/\d+(?:[.,]\d+)?\s*%/g, " ");
  return [...propre.matchAll(MONTANT)].map((m) => lireMontant(m[0])).filter((n): n is number => n !== null);
}

// ─── Dates ──────────────────────────────────────────────────────────────────

const MOIS = ["janv", "fevr", "mars", "avr", "mai", "juin", "juil", "aout", "sept", "octo", "nove", "dece"];

function dateIso(a: number, m: number, j: number): string | null {
  if (a < 100) a += 2000;
  const d = new Date(Date.UTC(a, m - 1, j));
  if (a < 2000 || a > 2100 || d.getUTCMonth() !== m - 1 || d.getUTCDate() !== j) return null;
  return d.toISOString().slice(0, 10);
}

export function lireDate(texte: string): string | null {
  const t = sansAccent(texte).toLowerCase();
  let m = t.match(/\b(\d{4})\s?[-/.]\s?(\d{1,2})\s?[-/.]\s?(\d{1,2})\b/);
  if (m) return dateIso(+m[1], +m[2], +m[3]);
  m = t.match(/\b(\d{1,2})\s?[-/.]\s?(\d{1,2})\s?[-/.]\s?(\d{4}|\d{2})\b/);
  if (m) return dateIso(+m[3], +m[2], +m[1]);
  m = t.match(/\b(\d{1,2})(?:er)?\s+([a-z]{3,9})\.?\s+(\d{4})\b/);
  if (m) {
    const nom = m[2];
    const i = MOIS.findIndex((x) => nom.startsWith(x.slice(0, Math.min(4, nom.length))));
    if (i >= 0) return dateIso(+m[3], i + 1, +m[1]);
  }
  return null;
}

// ─── Identités ──────────────────────────────────────────────────────────────

const FORME = /\b(SARL(?:\s?U)?|SASU?|S\.?A\.?R\.?L|S\.?A\.?|ETS|ETABLISSEMENTS?|STE|SOCIETE|ENTREPRISE|GIE|CABINET|PHARMACIE|QUINCAILLERIE|COMPAGNIE|GROUPE|BOUTIQUE)\b/;
const PAS_UN_NOM = /\b(FACTURE|DATE|NIF|RCCM|TEL|TELEPHONE|CEL|BP|EMAIL|MAIL|WWW|HTTP|DESIGNATION|QUANTITE|MONTANT|TOTAL|TVA|ADRESSE|PAGE|DOIT|CLIENT|RECU|DEVIS|REFERENCE|OBJET|REGLEMENT|PAIEMENT|VIGNETTE|OFFICE TOGOLAIS)\b/;
const ETIQ_CLIENT = /\b(?:doit|client|facturee?\s+a|adressee?\s+a|nom\s+du\s+client|destinataire|acheteur)\b\s*[:.\-]?\s*/i;
const ETIQ_FOURNISSEUR = /\b(?:fournisseur|vendeur|emetteur|prestataire)\b\s*[:.\-]?\s*/i;

const colonnes = (l: string) => l.split(/\s{2,}|\t|\s\|\s/).map((x) => x.trim()).filter(Boolean);
const nettoyerNom = (s: string) => s.replace(/\b(NIF|RCCM|T[ée]l|BP)\b.*$/i, "").replace(/^[\s:.\-–—]+|[\s:;,\-–—]+$/g, "").trim();
const nomPossible = (s: string) => /[A-Za-zÀ-ÿ]{3,}/.test(s) && !PAS_UN_NOM.test(cle(s)) && s.length <= 70;

/** Format courant : 9 à 10 chiffres. L'OTR ne publie pas de clé de contrôle : le format seul ne prouve rien. */
export function formatNifTogoPlausible(nif?: string | null): boolean {
  return !!nif && /^\d{9,10}[A-Z]?$/i.test(nif.replace(/[\s\-.]/g, ""));
}

const memeNif = (a?: string | null, b?: string | null) => !!a && !!b && cle(a).replace(/ /g, "") === cle(b).replace(/ /g, "");
function memeNom(a?: string | null, b?: string | null): boolean {
  const mots = (s: string) => cle(s).replace(new RegExp(FORME, "g"), " ").split(" ").filter((x) => x.length > 2);
  if (!a || !b) return false;
  const [x, y] = [mots(a), mots(b)];
  if (!x.length || !y.length) return false;
  const court = x.length <= y.length ? x : y, long = new Set(x.length <= y.length ? y : x);
  return court.every((w) => long.has(w));
}

function lireParties(lignes: string[]): { emetteur: PartieFacture; client: PartieFacture; nifDouteux: boolean } {
  const emetteur: PartieFacture = { nom: null, nif: null, rccm: null };
  const client: PartieFacture = { nom: null, nif: null, rccm: null };
  let ligneClient = -1;
  let clientADroite = false;

  lignes.forEach((l, i) => {
    const f = sansAccent(l).match(ETIQ_FOURNISSEUR);
    if (f && !emetteur.nom) {
      const nom = nettoyerNom(colonnes(l.slice(f.index! + f[0].length))[0] ?? "");
      if (nomPossible(nom)) emetteur.nom = nom;
    }
    const c = sansAccent(l).match(ETIQ_CLIENT);
    if (c && ligneClient < 0) {
      ligneClient = i;
      clientADroite = colonnes(l.slice(0, c.index!)).length > 0;
      const suite = nettoyerNom(colonnes(l.slice(c.index! + c[0].length))[0] ?? "");
      if (nomPossible(suite)) client.nom = suite;
      else {
        const dessous = colonnes(lignes[i + 1] ?? "");
        const nom = nettoyerNom((clientADroite ? dessous[dessous.length - 1] : dessous[0]) ?? "");
        if (nomPossible(nom)) client.nom = nom;
      }
    }
  });

  // En-tête : première ligne plausible, de préférence avec une forme juridique
  if (!emetteur.nom) {
    const tete = lignes.slice(0, ligneClient > 0 ? ligneClient : 8).slice(0, 10).map((l) => nettoyerNom(colonnes(l)[0] ?? "")).filter(nomPossible);
    emetteur.nom = tete.find((n) => FORME.test(cle(n))) ?? tete[0] ?? null;
  }

  // NIF et RCCM : rattachés au client s'ils suivent de près son étiquette
  let nifDouteux = false; // NIF donné au fournisseur alors qu'il est écrit près du client
  const ranger = (champ: "nif" | "rccm", valeurs: string[], i: number) => {
    valeurs.forEach((v, rang) => {
      const pres = ligneClient >= 0 && i >= ligneClient && i <= ligneClient + 5;
      const auClient = pres && (!clientADroite || valeurs.length === 1 ? !!emetteur[champ] || !clientADroite : rang > 0);
      if (auClient && !client[champ]) client[champ] = v;
      else if (!emetteur[champ]) { emetteur[champ] = v; if (champ === "nif") nifDouteux = pres; }
      else if (!client[champ] && emetteur[champ] !== v) client[champ] = v;
    });
  };
  lignes.forEach((l, i) => {
    const nifs = [...l.matchAll(/\bN\.?\s?I\.?\s?F\b\.?\s*(?:n[°o])?\s*[:.#\-]?\s*([0-9OIl][0-9OIl \-.]{6,14}[0-9OIlA-Z])/gi)]
      .map((m) => colonnes(m[1])[0].replace(/[ \-.]/g, "").replace(/O/g, "0").replace(/[Il]/g, "1"))
      .filter((n) => chiffresSeuls(n).length >= 8);
    if (nifs.length) ranger("nif", nifs, i);
    const rccms = [...l.matchAll(/\bR\.?C\.?C\.?M\b\.?\s*(?:n[°o])?\s*[:.#]?\s*([A-Z0-9][A-Z0-9\-/ ]{5,28}[A-Z0-9])/gi)].map((m) => colonnes(m[1])[0].replace(/\s*\bNIF\b.*$/i, "").trim());
    if (rccms.length) ranger("rccm", rccms, i);
  });
  return { emetteur, client, nifDouteux };
}

// ─── Numéro et date ─────────────────────────────────────────────────────────

function lireNumero(lignes: string[]): string | null {
  const motifs = [
    /\b(?:facture|quittance|invoice|re[çc]u)\b[^0-9\n]{0,18}?(?:n\s?[°ºo]\.?|num[ée]ro|no\.?|#)\s*[:.\-]?\s*([A-Z0-9][A-Z0-9\-/_.]{1,24})/i,
    /\b(?:n\s?[°º]\.?|num[ée]ro)\s*(?:de\s+)?(?:la\s+)?(?:facture|quittance|pi[èe]ce)?\s*[:.\-]?\s*([A-Z0-9][A-Z0-9\-/_.]{1,24})/i,
    /\b(?:facture|quittance)\s*[:.\-]?\s*([A-Z]{0,6}[\-/]?\d[A-Z0-9\-/_.]{1,24})/i,
  ];
  for (const motif of motifs)
    for (const l of lignes) {
      const propre = l.replace(/\b(NIF|RCCM|T[ée]l\w*|Compte|IBAN|RIB|CNSS)\b\.?\s*(?:n\s?[°ºo])?\s*[:.]?\s*[A-Z0-9 \-/.+]+/gi, " ");
      const m = propre.match(motif);
      const v = m?.[1].replace(/[.\-_/]+$/, "");
      if (v && /\d/.test(v) && !lireDate(v)) return v.toUpperCase();
    }
  return null;
}

function lireDateFacture(lignes: string[]): string | null {
  const utiles = lignes.filter((l) => !/[ée]ch[ée]ance|commande|livraison|naissance|valable|imprim/i.test(l) || /date\s+(de\s+)?(la\s+)?factur/i.test(l));
  for (const l of utiles) if (/\b(date|le|du)\b/i.test(l)) { const d = lireDate(l); if (d) return d; }
  for (const l of utiles) { const d = lireDate(l); if (d) return d; }
  return null;
}

// ─── Totaux ─────────────────────────────────────────────────────────────────

type Total = "HT" | "TVA" | "TTC";
const ETIQ_TOTAL: Array<[Total, RegExp]> = [
  ["TTC", /\b(?:total\s*(?:g[ée]n[ée]ral\s*)?t\.?\s?t\.?\s?c\.?|montant\s*t\.?\s?t\.?\s?c\.?|net\s*[àa]\s*payer|total\s*[àa]\s*payer|t\.?t\.?c\.?|montant\s+total\s+d[ûu])/gi],
  ["HT", /\b(?:(?:total|montant|sous[\s-]*total|net|base)\s*(?:net\s*)?(?:hors\s+taxes?|h\.?\s?t\.?)(?![a-z])|total\s+hors\s+tva|base\s+imposable)/gi],
  ["TVA", /\b(?:(?:montant|total)\s*(?:de\s+la\s+)?)?t\.?\s?v\.?\s?a\b\.?/gi],
];

/** Ligne d'en-tête de tableau (« Désignation  Qté  P.U. HT  Montant HT ») : ne porte pas de total. */
const EN_TETE = /designation|libelle|\bqte\b|quantite|prix\s+unit|\bp\.?\s?u\b/i;

function lireTotaux(lignes: string[]) {
  const lus: Record<Total, number[]> = { HT: [], TVA: [], TTC: [] };
  let taux: number | null = null;
  lignes.forEach((l, i) => {
    if (EN_TETE.test(sansAccent(l)) && !montantsDe(l).length) return;
    const reperes: Array<{ t: Total; debut: number; fin: number }> = [];
    for (const [t, re] of ETIQ_TOTAL)
      for (const m of l.matchAll(re)) {
        const debut = m.index!, fin = debut + m[0].length;
        if (!reperes.some((r) => debut < r.fin && fin > r.debut)) reperes.push({ t, debut, fin });
      }
    if (!reperes.length || /ne\s+facture\s+pas/i.test(l)) return;
    reperes.sort((a, b) => a.debut - b.debut);
    reperes.forEach((r, k) => {
      const zone = l.slice(r.fin, reperes[k + 1]?.debut ?? l.length);
      if (r.t === "TVA") {
        const p = zone.match(/(\d{1,2}(?:[.,]\d{1,2})?)\s*%/);
        if (p) taux ??= Number(p[1].replace(",", "."));
      }
      let nombres = montantsDe(zone);
      // Montant écrit sur la ligne suivante, seul
      if (!nombres.length && reperes.length === 1 && /^[\s\d.,OolI]+(?:f\s?cfa|xof|xaf|f)?\s*$/i.test(lignes[i + 1] ?? "")) nombres = montantsDe(lignes[i + 1]);
      if (nombres.length) lus[r.t].push(nombres[nombres.length - 1]);
    });
  });
  return { lus, taux };
}

// ─── Articles ───────────────────────────────────────────────────────────────

/** Toutes les façons de regrouper « 20 17 500 350 000 » en nombres (groupes de trois chiffres). */
function decoupages(jetons: string[], max = 4): number[][] {
  if (!jetons.length) return [[]];
  const sortie: number[][] = [];
  for (let n = 1; n <= Math.min(4, jetons.length); n++) {
    const v = lireMontant(jetons.slice(0, n).join(" "));
    if (v === null) continue;
    if (max > 0) for (const reste of decoupages(jetons.slice(n), max - 1)) sortie.push([v, ...reste]);
  }
  return sortie;
}

function lireArticle(ligne: string): ArticleLu | null {
  const l = reparerChiffres(ligne).replace(/\d+(?:[.,]\d+)?\s*%/g, " ").replace(/\b(?:f\s?cfa|cfa|xof|xaf)\b/gi, " ").replace(/[|]/g, "  ");
  // La désignation peut contenir des chiffres (« Riz 50kg ») : on teste chaque point de coupure
  const mots = l.trim().split(/\s+/).filter((x) => !/^[xX×*=]$/.test(x));
  let debutNombres = mots.length;
  while (debutNombres > 0 && /^\d[\d.,]*$/.test(mots[debutNombres - 1])) debutNombres--;
  if (debutNombres === mots.length) return null;

  // Quantité en tête : « 20  Sacs de riz  17 500  350 000 »
  const enTete = /^\d{1,4}$/.test(mots[0]) ? Number(mots[0]) : null;
  const jetons = mots.slice(debutNombres);
  const designation = (retire: number, sauf: number) => mots.slice(retire, debutNombres + sauf).join(" ").replace(/^[\-–•.\s]+|[\s:;.,]+$/g, "").replace(/^\p{Ll}{1,2}\s+(?=\p{Lu})/u, "");
  const valide = (d: string) => /[A-Za-zÀ-ÿ]{3,}/.test(d);

  for (let sauf = 0; sauf < jetons.length; sauf++)
    for (const [q, pu, tot] of decoupages(jetons.slice(sauf)))
      if (q > 0 && pu > 0 && q * pu === tot && valide(designation(0, sauf))) return { designation: designation(0, sauf), quantity: q, puHT: pu, totalHT: tot };
  if (enTete)
    for (let sauf = 0; sauf < jetons.length; sauf++)
      for (const n of decoupages(jetons.slice(sauf)))
        if (n.length >= 2 && enTete * n[0] === n[1] && valide(designation(1, sauf))) return { designation: designation(1, sauf), quantity: enTete, puHT: n[0], totalHT: n[1] };
  return null;
}

function lireArticles(lignes: string[]): ArticleLu[] {
  const total = /\b(?:total|sous[\s-]*total|net\s+a\s+payer|t\.?v\.?a|ttc|remise|acompte|arretee?|report)\b/i;
  return lignes.filter((l) => !total.test(sansAccent(l)) && !lireDate(l) && !/\b(NIF|RCCM|T[ée]l|IBAN|RIB)\b/i.test(l)).map(lireArticle).filter((a): a is ArticleLu => a !== null);
}

// ─── Nature et règlement ────────────────────────────────────────────────────

const NATURES: Array<[NatureAchat, RegExp]> = [
  ["ENERGIE", /\b(CEET|CASH ?POWER|ELECTRICITE|KWH|ENERGIE ELECTRIQUE)\b/],
  ["EAU", /\b(TDE|TOGOLAISE DES EAUX|CONSOMMATION D EAU|M3 EAU)\b/],
  ["CARBURANT", /\b(CARBURANT|GASOIL|GAZOLE|ESSENCE|SUPER SANS PLOMB|STATION SERVICE)\b/],
  ["TELECOM", /\b(TOGOCOM|YAS|MOOV|CANALBOX|INTERNET|TELEPHONE MOBILE|FORFAIT DATA|FIBRE)\b/],
  ["LOYER", /\b(LOYERS?|LOCATION|BAIL)\b/],
  ["ASSURANCE", /\b(ASSURANCES?|PRIME D ASSURANCE|POLICE N)\b/],
  ["HONORAIRES", /\b(HONORAIRES?|CONSEIL JURIDIQUE|EXPERTISE COMPTABLE|AVOCAT|NOTAIRE|CONSULTANCE|AUDIT)\b/],
  ["ENTRETIEN", /\b(REPARATIONS?|MAINTENANCE|ENTRETIEN|VIDANGE|DEPANNAGE)\b/],
  ["TRANSPORT", /\b(TRANSPORT|FRET|ACCONAGE|MANUTENTION)\b/],
  ["PUBLICITE", /\b(PUBLICITE|INSERTION|AFFICHAGE|SPOT|FLYERS?|BANDEROLES?)\b/],
  ["FOURNITURE", /\b(PAPETERIE|FOURNITURES? DE BUREAU|RAMES?|STYLOS?|CARTOUCHES?|CLASSEURS?|TONER)\b/],
  ["SERVICE", /\b(PRESTATIONS?|SERVICES?|FORMATION|NETTOYAGE|GARDIENNAGE)\b/],
];

/**
 * Ticket : « 2 x Riz 5kg » puis le total de la ligne, sans prix unitaire.
 * Retenu seulement si la somme des lignes donne exactement un total hors taxe lu.
 */
function lireArticlesTicket(lignes: string[], totauxHT: number[]): ArticleLu[] {
  const articles: ArticleLu[] = [];
  lignes.forEach((l, i) => {
    const m = l.match(/^(\d{1,4})\s*[xX×*]\s*(.*\p{L}{3,}.*)$/u);
    if (!m) return;
    const bout = m[2].match(/^(.*?\S)\s{2,}(\d[\d .]*)$/);
    const totalHT = lireMontant(bout ? bout[2] : (lignes[i + 1] ?? ""));
    const quantity = Number(m[1]);
    if (quantity && totalHT && totalHT % quantity === 0) articles.push({ designation: (bout ? bout[1] : m[2]).trim(), quantity, puHT: totalHT / quantity, totalHT });
  });
  return totauxHT.includes(articles.reduce((s, a) => s + a.totalHT, 0)) ? articles : [];
}
function lireNature(emetteur: string | null, articles: ArticleLu[], lignes: string[]): NatureAchat {
  const objet = lignes.filter((l) => /\b(objet|nature|motif)\b\s*:/i.test(l));
  // Les articles et l'objet priment ; le nom du fournisseur départage ensuite
  for (const source of [[...articles.map((a) => a.designation), ...objet].join(" "), emetteur ?? ""]) {
    const t = cle(source);
    const trouve = NATURES.find(([, re]) => re.test(t));
    if (trouve) return trouve[0];
  }
  if (!articles.length) { const t = cle(lignes.join(" ")); const f = NATURES.slice(0, 4).find(([, re]) => re.test(t)); if (f) return f[0]; }
  return "MARCHANDISE";
}

/** Un RIB en bas de page ne prouve pas un paiement : seules les lignes de règlement comptent. */
function lireModePaiement(lignes: string[]): ModePaiement {
  const t = cle(lignes.filter((l) => /reglement|reglee?\b|\bpayee?\b|paiement|acquitt|encaiss/i.test(sansAccent(l)) && !/net\s+a\s+payer/i.test(sansAccent(l))).join(" "));
  if (/\b(A CREDIT|A TERME|\d+ JOURS|FIN DE MOIS|NON PAYEE?)\b/.test(t)) return "CREDIT";
  if (/\b(T ?MONEY|FL[O0]{2,3}Z|MIXX|MOBILE MONEY|MOMO|WAVE|ORANGE MONEY)\b/.test(t)) return "MOBILE";
  if (/\b(ESPECES?|CASH|COMPTANT|CAISSE)\b/.test(t)) return "ESPECES";
  if (/\b(VIREMENT|CHEQUE|CARTE BANCAIRE|BANQUE)\b/.test(t)) return "BANQUE";
  return "CREDIT";
}

// ─── Lecture complète ───────────────────────────────────────────────────────

const plusFrequent = (v: number[]): number | null => {
  if (!v.length) return null;
  const n = new Map<number, number>();
  v.forEach((x) => n.set(x, (n.get(x) ?? 0) + 1));
  return [...n].reduce((a, b) => (b[1] >= a[1] ? b : a))[0];
};
const lu = <T,>(v: T | null): Champ<T> => ({ valeur: v, origine: v === null ? "ABSENT" : "LU" });
const calcule = <T,>(v: T): Champ<T> => ({ valeur: v, origine: "CALCULE" });

export function lireFacture(texte: string, ctx: ContexteLecture = {}): LectureFacture {
  const lignes = texte.normalize("NFC").replace(/\r/g, "").replace(/[\u00a0\u202f]/g, " ").split("\n").map((l) => l.trim()).filter(Boolean);
  const alertes: Alerte[] = [];
  const attention = (message: string) => alertes.push({ niveau: "ATTENTION", message });
  const bloquant = (message: string) => alertes.push({ niveau: "BLOQUANT", message });

  const { emetteur, client, nifDouteux } = lireParties(lignes);
  const { lus, taux } = lireTotaux(lignes);
  let articles = lireArticles(lignes);
  if (!articles.length) articles = lireArticlesTicket(lignes, lus.HT);
  const tout = cle(texte);
  const sansTVA = /NE FACTURE PAS LA TVA|TVA NON APPLICABLE/.test(tout) ? "NE_FACTURE_PAS" as const : /\bEXONEREE?\b|\bEXO TVA\b|\bEXONERATION\b/.test(tout) ? "EXONERE" as const : null;

  // 1. Triplet lu qui se vérifie par le calcul, sinon valeur la plus fréquente
  let ht: number | null = null, tva: number | null = null, ttc: number | null = null;
  recherche: for (const h of lus.HT) for (const v of lus.TVA) for (const t of lus.TTC) if (Math.abs(h + v - t) <= 1) { [ht, tva, ttc] = [h, v, t]; break recherche; }
  if (ht === null) { ht = plusFrequent(lus.HT); tva = plusFrequent(lus.TVA); ttc = plusFrequent(lus.TTC); }
  let cHT = lu(ht), cTVA = lu(tva), cTTC = lu(ttc);

  // 2. Montant manquant retrouvé par le calcul, à partir de valeurs lues seulement
  const somme = articles.reduce((s, a) => s + a.totalHT, 0);
  if (ht === null && tva !== null && ttc !== null && ttc > tva) cHT = calcule(ttc - tva);
  else if (ttc === null && ht !== null && tva !== null) cTTC = calcule(ht + tva);
  else if (tva === null && ht !== null && ttc !== null && ttc >= ht) cTVA = calcule(ttc - ht);
  else if (sansTVA && tva === null && (ht !== null || ttc !== null)) { const x = (ht ?? ttc)!; cTVA = calcule(0); if (ht === null) cHT = calcule(x); if (ttc === null) cTTC = calcule(x); }
  else if (tva === null && ttc !== null && ht === null) {
    cHT = calcule(ttc); cTVA = calcule(0);
    attention("Aucune TVA lue sur la facture : le montant est repris en entier, sans TVA déductible. Corrigez-le si la TVA figure bien sur la pièce.");
  } else if (ht !== null && tva === null && ttc === null && taux !== null) {
    cTVA = calcule(Math.round((ht * taux) / 100)); cTTC = calcule(ht + cTVA.valeur!);
  }

  if (cHT.valeur === null || cTVA.valeur === null || cTTC.valeur === null) bloquant("Montants incomplets : saisissez le total hors taxe, la TVA et le total TTC.");
  else {
    if (Math.abs(cHT.valeur + cTVA.valeur - cTTC.valeur) > 1) bloquant(`Les montants lus ne se recoupent pas : ${cHT.valeur} + ${cTVA.valeur} ≠ ${cTTC.valeur}. Une remise, un timbre ou une erreur de lecture peut l'expliquer.`);
    if (somme > 0 && somme !== cHT.valeur) attention(`La somme des articles lus (${somme}) diffère du total hors taxe (${cHT.valeur}) : une ligne a pu être mal lue.`);
  }

  // 3. Taux : lu, sinon déduit des montants
  let cTaux = lu(taux);
  if (cHT.valeur && cTVA.valeur !== null) {
    const reel = Math.round((cTVA.valeur / cHT.valeur) * 1000) / 10;
    if (cTVA.valeur === 0) cTaux = calcule(0);
    else if (taux === null) cTaux = calcule(reel);
    else if (Math.abs((cHT.valeur * taux) / 100 - cTVA.valeur) > 1) attention(`La TVA lue correspond à ${reel} % du hors taxe, et non à ${taux} % : articles exonérés ou erreur de lecture.`);
    if (sansTVA === "NE_FACTURE_PAS" && cTVA.valeur > 0) attention("La facture porte « ne facture pas la TVA » mais affiche une TVA.");
  }

  // 4. Achat ou vente : le NIF de l'entreprise connectée tranche
  let sens: "ACHAT" | "VENTE" = "ACHAT", sensOrigine: LectureFacture["sensOrigine"] = "DEFAUT";
  // Un seul NIF lu, le nôtre, écrit près du client : c'est celui du fournisseur qui manque, pas une vente
  if (memeNif(ctx.nif, emetteur.nif) && !client.nif && (memeNom(ctx.nom, client.nom) || (nifDouteux && !memeNom(ctx.nom, emetteur.nom)))) {
    client.nif = emetteur.nif;
    emetteur.nif = null;
    attention("Un seul NIF a été lu, celui de votre entreprise, à côté du client : facture supposée d'achat. Vérifiez le sens.");
  }
  if (memeNif(ctx.nif, emetteur.nif)) [sens, sensOrigine] = ["VENTE", "NIF"];
  else if (memeNif(ctx.nif, client.nif)) [sens, sensOrigine] = ["ACHAT", "NIF"];
  else if (memeNom(ctx.nom, emetteur.nom)) [sens, sensOrigine] = ["VENTE", "NOM"];
  else if (memeNom(ctx.nom, client.nom)) [sens, sensOrigine] = ["ACHAT", "NOM"];
  else attention("Votre entreprise n'a pas été reconnue sur la pièce : facture supposée d'achat. Changez le sens s'il s'agit d'une vente.");

  // 5. Date et numéro
  const numero = lireNumero(lignes), date = lireDateFacture(lignes);
  if (!numero) bloquant("Numéro de facture non lu.");
  if (!date) bloquant("Date de facture non lue.");
  else if (date > (ctx.aujourdhui ?? new Date().toISOString().slice(0, 10))) attention(`La date lue (${date}) est dans le futur.`);
  const tiers = sens === "ACHAT" ? emetteur : client;
  if (!tiers.nom) bloquant(sens === "ACHAT" ? "Nom du fournisseur non lu." : "Nom du client non lu.");

  // 6. Mentions de la facture normalisée (Togo)
  const mentions: MentionLegale[] = [];
  if ((ctx.pays ?? "TG") === "TG") {
    const etat = (b: unknown): MentionLegale["etat"] => (b ? "PRESENTE" : "ABSENTE");
    mentions.push(
      { code: "NUMERO", libelle: "Numéro de facture", etat: etat(numero) },
      { code: "DATE", libelle: "Date de facturation", etat: etat(date) },
      { code: "NIF", libelle: "NIF du fournisseur", etat: etat(emetteur.nif) },
      { code: "NOM", libelle: "Nom ou raison sociale du fournisseur", etat: etat(emetteur.nom) },
      { code: "RCCM", libelle: "Numéro au registre du commerce", etat: etat(emetteur.rccm) },
      { code: "OBJET", libelle: "Nature et objet de la transaction", etat: etat(articles.length || lignes.some((l) => /\bobjet\b\s*:/i.test(l))) },
      { code: "HT", libelle: "Prix hors taxe", etat: etat(cHT.origine === "LU") },
      { code: "TVA", libelle: "Taux et montant de la TVA, ou mention d'exonération", etat: etat(sansTVA || (cTVA.origine === "LU" && taux !== null)) },
      { code: "TTC", libelle: "Montant total dû", etat: etat(cTTC.origine === "LU") },
      { code: "VIGNETTE", libelle: "Vignette de l'OTR", etat: "A_VERIFIER" },
    );
    if (sens === "ACHAT" && cTVA.valeur && !emetteur.nif) attention("NIF du fournisseur non lu : la déduction de la TVA peut être refusée (LPF art. 64).");
  }

  return {
    sens, sensOrigine, numero: lu(numero), date: lu(date), emetteur, client,
    montantHT: cHT, tauxTVA: cTaux, montantTVA: cTVA, montantTTC: cTTC, sansTVA,
    modePaiement: lireModePaiement(lignes), nature: lireNature(emetteur.nom, articles, lignes), articles, mentions, alertes,
  };
}

// ─── Reconstruction des lignes à partir des mots positionnés ────────────────

export interface MotPositionne { texte: string; x0: number; x1: number; y0: number; y1: number }

/** Regroupe les mots d'une page en lignes ; un grand écart devient une séparation de colonnes. */
export function texteDepuisMots(mots: MotPositionne[]): string {
  const tries = mots.filter((m) => m.texte.trim()).sort((a, b) => (a.y0 + a.y1) - (b.y0 + b.y1));
  const lignes: MotPositionne[][] = [];
  for (const m of tries) {
    const h = m.y1 - m.y0, c = (m.y0 + m.y1) / 2;
    const l = lignes.find((g) => { const r = g[g.length - 1]; return Math.abs((r.y0 + r.y1) / 2 - c) < 0.5 * Math.max(h, r.y1 - r.y0); });
    if (l) l.push(m); else lignes.push([m]);
  }
  return lignes.map((g) => {
    g.sort((a, b) => a.x0 - b.x0);
    return g.reduce((s, m, i) => {
      if (!i) return m.texte;
      const p = g[i - 1], ecart = m.x0 - p.x1;
      return s + (ecart > 1.2 * Math.max(m.y1 - m.y0, p.y1 - p.y0) ? "   " : ecart < 0.05 * (m.y1 - m.y0) ? "" : " ") + m.texte;
    }, "");
  }).join("\n");
}
