/**
 * Factures : proposition d'écriture SYSCOHADA à partir d'une facture lue par règles
 * (voir src/lib/factures/lecture-facture.ts). Aucun service d'IA, aucune donnée envoyée à un tiers.
 */
import { formatNifTogoPlausible, lireFacture, type Alerte, type ContexteLecture, type LectureFacture, type MentionLegale, type ModePaiement, type NatureAchat } from "@/lib/factures/lecture-facture";

export interface ExtractedArticle {
  designation: string;
  quantity: number;
  puHT: number;
  totalHT: number;
  category?: string;
}

export interface ExtractedInvoice {
  type: "ACHAT" | "VENTE";
  journal: "ACHATS" | "VENTES";
  numeroPiece: string;
  date: string; // YYYY-MM-DD
  tiers: string;
  nif?: string;
  isNifValid: boolean;
  centreFiscal?: string;
  zoneGeo?: string;
  montantHT: number;
  tauxTVA: number; // ex: 18 ou 0
  montantTVA: number;
  montantTTC: number;
  modePaiement: ModePaiement;
  articles: ExtractedArticle[];
  natureAchat?: NatureAchat;
}

export interface SyscohadaProposedLine {
  accountCode: string;
  libelle: string;
  debit: number;
  credit: number;
}

export interface SyscohadaProposal {
  journal: "ACHATS" | "VENTES" | "CAISSE" | "BANQUE";
  date: string;
  piece: string;
  libelle: string;
  lines: SyscohadaProposedLine[];
  totalDebit: number;
  totalCredit: number;
  isBalanced: boolean;
  anomalies: string[];
}

export interface InvoiceAnalysisResult {
  invoice: ExtractedInvoice;
  proposal: SyscohadaProposal;
  alertes: Alerte[];
  mentions: MentionLegale[];
  /** Les deux parties lues, pour changer de sens sans relire la pièce. */
  parties?: Pick<LectureFacture, "emetteur" | "client">;
  modelUsed: string;
}

// Contrôle de forme seulement : l'OTR ne publie pas de clé de contrôle du NIF.
export function validateTogoNif(nif?: string): boolean {
  return formatNifTogoPlausible(nif);
}

/** Compte de charge et compte de TVA récupérable selon la nature de l'achat (SYSCOHADA révisé). */
export const COMPTES_ACHAT: Record<NatureAchat, { libelle: string; compte: string; tva: string }> = {
  MARCHANDISE: { libelle: "Achats de marchandises", compte: "601100", tva: "445200" },
  ENERGIE: { libelle: "Électricité", compte: "605200", tva: "445200" },
  EAU: { libelle: "Eau", compte: "605100", tva: "445200" },
  CARBURANT: { libelle: "Carburant et autres énergies", compte: "605300", tva: "445200" },
  FOURNITURE: { libelle: "Fournitures de bureau", compte: "605500", tva: "445200" },
  TRANSPORT: { libelle: "Autres frais de transport", compte: "618100", tva: "445300" },
  LOYER: { libelle: "Locations et charges locatives", compte: "622100", tva: "445400" },
  ENTRETIEN: { libelle: "Entretien, réparations et maintenance", compte: "624100", tva: "445400" },
  ASSURANCE: { libelle: "Primes d'assurance", compte: "625100", tva: "445400" },
  PUBLICITE: { libelle: "Publicité, publications, relations publiques", compte: "627100", tva: "445400" },
  TELECOM: { libelle: "Frais de télécommunications", compte: "628100", tva: "445400" },
  HONORAIRES: { libelle: "Honoraires et conseils", compte: "632400", tva: "445400" },
  SERVICE: { libelle: "Autres charges externes", compte: "638000", tva: "445400" },
};

// ─── Génération de la proposition SYSCOHADA ──────────────────────────────────
export function generateSyscohadaProposal(inv: ExtractedInvoice): SyscohadaProposal {
  const lines: SyscohadaProposedLine[] = [];
  const anomalies: string[] = [];

  // Contrôle du taux
  const expectedTva = Math.round((inv.montantHT * inv.tauxTVA) / 100);
  if (inv.tauxTVA > 0 && Math.abs(expectedTva - inv.montantTVA) > Math.max(1, inv.montantHT * 0.0005)) {
    anomalies.push(
      `Écart de TVA détecté : calculé à ${inv.tauxTVA} % = ${expectedTva.toLocaleString("fr-FR")} FCFA, facture = ${inv.montantTVA.toLocaleString("fr-FR")} FCFA`
    );
  }

  // Contrôle NIF
  if (!inv.nif) {
    anomalies.push("Numéro d'Identification Fiscale (NIF) non trouvé sur la pièce");
  } else if (!validateTogoNif(inv.nif)) {
    anomalies.push(`Format de NIF togolais potentiellement non conforme OTR (${inv.nif})`);
  }

  // Détermination du compte de tiers ou trésorerie
  let tiersAccount = inv.type === "ACHAT" ? "401100" : "411100";
  let tiersLibelle = inv.type === "ACHAT" ? `Fournisseur : ${inv.tiers}` : `Client : ${inv.tiers}`;

  if (inv.modePaiement === "ESPECES") {
    tiersAccount = "571100";
    tiersLibelle = `Caisse principale — Règlement comptant ${inv.tiers}`;
  } else if (inv.modePaiement === "BANQUE") {
    tiersAccount = "521100";
    tiersLibelle = `Banque — Virement/Chèque ${inv.tiers}`;
  } else if (inv.modePaiement === "MOBILE") {
    tiersAccount = "552100";
    tiersLibelle = `Monnaie électronique — Règlement ${inv.tiers}`;
  }

  if (inv.type === "ACHAT") {
    const nature = COMPTES_ACHAT[inv.natureAchat ?? "MARCHANDISE"];
    const chargeCode = nature.compte;
    const chargeLibelle = `${nature.libelle} — ${inv.tiers}`;

    // 1. Débit Compte de charge HT
    lines.push({
      accountCode: chargeCode,
      libelle: chargeLibelle,
      debit: inv.montantHT,
      credit: 0,
    });

    // 2. Débit TVA récupérable si applicable
    if (inv.montantTVA > 0) {
      lines.push({
        accountCode: nature.tva,
        libelle: `État, TVA récupérable (${inv.tauxTVA} %) — Fact. ${inv.numeroPiece}`,
        debit: inv.montantTVA,
        credit: 0,
      });
    }

    // 3. Crédit Fournisseur ou Trésorerie TTC
    lines.push({
      accountCode: tiersAccount,
      libelle: tiersLibelle,
      debit: 0,
      credit: inv.montantTTC,
    });
  } else {
    // VENTE
    // 1. Débit Client ou Trésorerie TTC
    lines.push({
      accountCode: tiersAccount,
      libelle: tiersLibelle,
      debit: inv.montantTTC,
      credit: 0,
    });

    // 2. Crédit Vente HT (701100)
    lines.push({
      accountCode: "701100",
      libelle: `Ventes de marchandises — Fact. ${inv.numeroPiece} (${inv.tiers})`,
      debit: 0,
      credit: inv.montantHT,
    });

    // 3. Crédit TVA Collectée si applicable (443100)
    if (inv.montantTVA > 0) {
      lines.push({
        accountCode: "443100",
        libelle: `État, TVA facturée s/ventes (${inv.tauxTVA} %) — Fact. ${inv.numeroPiece}`,
        debit: 0,
        credit: inv.montantTVA,
      });
    }
  }

  const totalDebit = lines.reduce((acc, l) => acc + l.debit, 0);
  const totalCredit = lines.reduce((acc, l) => acc + l.credit, 0);
  const isBalanced = totalDebit > 0 && totalDebit === totalCredit;

  if (!isBalanced) {
    anomalies.push(`Déséquilibre d'écriture : Débit (${totalDebit} FCFA) ≠ Crédit (${totalCredit} FCFA)`);
  }

  return {
    journal: inv.journal,
    date: inv.date,
    piece: inv.numeroPiece,
    libelle: `Facture ${inv.type === "ACHAT" ? "Achat" : "Vente"} ${inv.numeroPiece} — ${inv.tiers}`,
    lines,
    totalDebit,
    totalCredit,
    isBalanced,
    anomalies,
  };
}

// ─── Modèles Démonstration Togolais Pré-calibrés ─────────────────────────────
export const TOGO_SAMPLE_INVOICES: Record<string, ExtractedInvoice> = {
  SAMPLE_ACHAT_GROSSISTE: {
    type: "ACHAT",
    journal: "ACHATS",
    numeroPiece: "FAC-2026-0842",
    date: new Date().toISOString().slice(0, 10),
    tiers: "ETS COMPAORÉ & FRÈRES — GRAND MARCHÉ LOMÉ",
    nif: "1000492815",
    isNifValid: true,
    centreFiscal: "DPME Lomé",
    zoneGeo: "Lomé Grand Marché",
    montantHT: 500000,
    tauxTVA: 18,
    montantTVA: 90000,
    montantTTC: 590000,
    modePaiement: "CREDIT",
    natureAchat: "MARCHANDISE",
    articles: [
      { designation: "Sacs de Riz Parfumé 50kg (Thailande)", quantity: 20, puHT: 17500, totalHT: 350000, category: "Alimentaire" },
      { designation: "Cartons Huile Végétale Mayor 5L (x4)", quantity: 10, puHT: 15000, totalHT: 150000, category: "Alimentaire" },
    ],
  },
  SAMPLE_CEET_CASHPOWER: {
    type: "ACHAT",
    journal: "ACHATS",
    numeroPiece: "CEET-CP-994120",
    date: new Date().toISOString().slice(0, 10),
    tiers: "CEET (Compagnie Énergie Électrique du Togo)",
    nif: "1000002134",
    isNifValid: true,
    centreFiscal: "DGE Lomé",
    zoneGeo: "Lomé Golfe",
    montantHT: 100000,
    tauxTVA: 18,
    montantTVA: 18000,
    montantTTC: 118000,
    modePaiement: "ESPECES",
    natureAchat: "ENERGIE",
    articles: [
      { designation: "Recharge Cash Power Électricité Pro 500 kWh", quantity: 1, puHT: 100000, totalHT: 100000, category: "Énergie" },
    ],
  },
  SAMPLE_VENTE_CLIENT: {
    type: "VENTE",
    journal: "VENTES",
    numeroPiece: "VT-2026-0118",
    date: new Date().toISOString().slice(0, 10),
    tiers: "STE NOUVELLE VISION SARL (AGOÈ-NYIVÉ)",
    nif: "1000883412",
    isNifValid: true,
    centreFiscal: "DPI Agoè-Nyivé",
    zoneGeo: "Agoè-Nyivé Lomé",
    montantHT: 850000,
    tauxTVA: 18,
    montantTVA: 153000,
    montantTTC: 1003000,
    modePaiement: "BANQUE",
    articles: [
      { designation: "Ordinateur Portable HP ProBook 450 G9", quantity: 2, puHT: 350000, totalHT: 700000, category: "Informatique" },
      { designation: "Imprimante Multifonction Canon Laser", quantity: 1, puHT: 150000, totalHT: 150000, category: "Informatique" },
    ],
  },
};

// ─── Lecture d'un texte de facture ───────────────────────────────────────────

/** Une donnée non lue vaut "" ou 0 et s'accompagne toujours d'une alerte bloquante. */
export function factureDepuisLecture(l: LectureFacture): ExtractedInvoice {
  const tiers = l.sens === "ACHAT" ? l.emetteur : l.client;
  return {
    type: l.sens,
    journal: l.sens === "ACHAT" ? "ACHATS" : "VENTES",
    numeroPiece: l.numero.valeur ?? "",
    date: l.date.valeur ?? "",
    tiers: tiers.nom ?? "",
    nif: tiers.nif ?? undefined,
    isNifValid: formatNifTogoPlausible(tiers.nif),
    montantHT: l.montantHT.valeur ?? 0,
    tauxTVA: l.tauxTVA.valeur ?? 0,
    montantTVA: l.montantTVA.valeur ?? 0,
    montantTTC: l.montantTTC.valeur ?? 0,
    modePaiement: l.modePaiement,
    natureAchat: l.nature,
    articles: l.articles,
  };
}

export function parseInvoiceFromText(text: string, contexte?: ContexteLecture): ExtractedInvoice {
  return factureDepuisLecture(lireFacture(text, contexte));
}

/** Null si aucun texte n'est fourni : on ne propose jamais une facture inventée. */
export function analyserFacture(options: { text?: string; sampleKey?: string; contexte?: ContexteLecture }): InvoiceAnalysisResult | null {
  const exemple = options.sampleKey ? TOGO_SAMPLE_INVOICES[options.sampleKey] : undefined;
  if (exemple) return { invoice: exemple, proposal: generateSyscohadaProposal(exemple), alertes: [], mentions: [], modelUsed: "Exemple fictif" };
  if (!options.text || !/[A-Za-z]{3}/.test(options.text) || !/\d/.test(options.text)) return null;
  const lecture = lireFacture(options.text, options.contexte);
  const invoice = factureDepuisLecture(lecture);
  return { invoice, proposal: generateSyscohadaProposal(invoice), alertes: lecture.alertes, mentions: lecture.mentions, parties: { emetteur: lecture.emetteur, client: lecture.client }, modelUsed: "Lecture par règles, sans IA" };
}

/** Facture vide, à remplir à la main quand la pièce n'a pas pu être lue. */
export const FACTURE_VIDE: ExtractedInvoice = {
  type: "ACHAT", journal: "ACHATS", numeroPiece: "", date: "", tiers: "", isNifValid: false,
  montantHT: 0, tauxTVA: 0, montantTVA: 0, montantTTC: 0, modePaiement: "CREDIT", natureAchat: "MARCHANDISE", articles: [],
};

/** Ce qui empêche d'enregistrer la facture dans son état actuel. */
export function blocages(inv: ExtractedInvoice): string[] {
  const b: string[] = [];
  if (!inv.tiers.trim()) b.push(inv.type === "ACHAT" ? "Nom du fournisseur manquant" : "Nom du client manquant");
  if (!inv.numeroPiece.trim()) b.push("Numéro de facture manquant");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(inv.date)) b.push("Date de facture manquante");
  if (inv.montantTTC <= 0) b.push("Montant total manquant");
  else if (inv.montantHT + inv.montantTVA !== inv.montantTTC) b.push("Hors taxe + TVA ne donne pas le total TTC");
  return b;
}
