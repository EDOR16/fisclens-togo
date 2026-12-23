import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { formatAmount as formatAmountUi, formatDate } from "@/lib/utils";
import { capaciteEmprunt, RATIOS, type DossierBancaire, type HypothesesEmprunt } from "@/lib/comptabilite/dossier-bancaire";
import { couleurBarre, COULEURS, formatRatio, grapheDossier, legendeGraphe, LIGNES_DOSSIER, type Graphe } from "@/lib/comptabilite/dossier-bancaire-lignes";
import type { TvaCalculationResult, PayrollCalculationResult, IsCalculationResult } from "@/lib/fiscal/togo-rules";

/**
 * Montant lisible par les polices standard de jsPDF : Intl (fr-TG) sépare les
 * milliers par une espace fine insécable (U+202F) que Helvetica n'affiche pas.
 */
export function formatAmount(amount: number): string {
  return formatAmountUi(amount).replace(/[\u202f\u00a0]/g, " ");
}

/** Mention portée sur chaque export : ce ne sont pas des formulaires officiels. */
export const MENTION_DOCUMENT_TRAVAIL =
  "Document de travail établi par FiscLens à partir de la comptabilité du dossier. " +
  "Ce n'est pas un formulaire officiel de l'OTR : les montants sont à reporter sur la déclaration officielle.";

function addFooters(doc: jsPDF) {
  const pages = doc.getNumberOfPages();
  const w = doc.internal.pageSize.getWidth();
  const h = doc.internal.pageSize.getHeight();
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i);
    doc.setFontSize(7);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(120, 120, 120);
    doc.text(doc.splitTextToSize(MENTION_DOCUMENT_TRAVAIL, w - 28), 14, h - 12);
    doc.text(`Page ${i} / ${pages}`, w - 14, h - 5, { align: "right" });
  }
}

/** Nom de fichier sûr. */
function fichier(...parts: string[]): string {
  return parts.map((p) => p.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z0-9-]+/g, "_")).join("_") + ".pdf";
}

// En-tête FiscLens (document de travail, pas un formulaire administratif)
function addOfficialHeader(doc: jsPDF, title: string, subtitle?: string) {
  const w = doc.internal.pageSize.getWidth();
  doc.setFontSize(10);
  doc.setTextColor(100, 100, 100);
  doc.text("FiscLens Togo", 14, 15);
  doc.text("Document de travail — non officiel", 14, 20);

  doc.setFontSize(10);
  doc.setTextColor(22, 163, 74); // brand green
  doc.text("Gestion fiscale & comptable SYSCOHADA", w - 14, 15, { align: "right" });
  doc.setTextColor(100, 100, 100);
  doc.text(`Édité le : ${formatDate(new Date())}`, w - 14, 20, { align: "right" });

  doc.setDrawColor(200, 200, 200);
  doc.setLineWidth(0.5);
  doc.line(14, 24, w - 14, 24);

  doc.setFontSize(16);
  doc.setTextColor(15, 23, 42);
  doc.setFont("helvetica", "bold");
  doc.text(title, 14, 33);

  if (subtitle) {
    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(100, 116, 139);
    doc.text(subtitle, 14, 38);
  }
}

// ---------------------------------------------------------------------------
// 1. Export Balance Générale
// ---------------------------------------------------------------------------

export type BalanceRowExport = {
  code: string;
  libelle: string;
  debitMvt: number;
  creditMvt: number;
  soldeDbt: number;
  soldeCdt: number;
};

export function exportBalancePdf(
  companyName: string,
  periode: string,
  rows: BalanceRowExport[]
) {
  const doc = new jsPDF();
  addOfficialHeader(
    doc,
    "BALANCE GÉNÉRALE DES COMPTES (SYSCOHADA)",
    `Entreprise : ${companyName} | Période : ${periode}`
  );

  const totalDebitMvt = rows.reduce((s, r) => s + r.debitMvt, 0);
  const totalCreditMvt = rows.reduce((s, r) => s + r.creditMvt, 0);
  const totalSoldeDbt = rows.reduce((s, r) => s + r.soldeDbt, 0);
  const totalSoldeCdt = rows.reduce((s, r) => s + r.soldeCdt, 0);

  const tableBody = rows.map((r) => [
    r.code,
    r.libelle,
    r.debitMvt > 0 ? formatAmount(r.debitMvt) : "—",
    r.creditMvt > 0 ? formatAmount(r.creditMvt) : "—",
    r.soldeDbt > 0 ? formatAmount(r.soldeDbt) : "—",
    r.soldeCdt > 0 ? formatAmount(r.soldeCdt) : "—",
  ]);

  autoTable(doc, {
    startY: 44,
    head: [
      [
        { content: "Compte", styles: { halign: "left" } },
        { content: "Intitulé du compte", styles: { halign: "left" } },
        { content: "Mvt Débit (FCFA)", styles: { halign: "right" } },
        { content: "Mvt Crédit (FCFA)", styles: { halign: "right" } },
        { content: "Solde Débiteur", styles: { halign: "right" } },
        { content: "Solde Créditeur", styles: { halign: "right" } },
      ],
    ],
    body: tableBody,
    foot: [
      [
        "TOTAL",
        "TOTAUX GÉNÉRAUX",
        formatAmount(totalDebitMvt),
        formatAmount(totalCreditMvt),
        formatAmount(totalSoldeDbt),
        formatAmount(totalSoldeCdt),
      ],
    ],
    headStyles: { fillColor: [22, 163, 74], textColor: 255 },
    footStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42], fontStyle: "bold" },
    columnStyles: {
      0: { fontStyle: "bold", cellWidth: 22 },
      1: { cellWidth: 58 },
      2: { halign: "right", cellWidth: 26 },
      3: { halign: "right", cellWidth: 26 },
      4: { halign: "right", cellWidth: 25 },
      5: { halign: "right", cellWidth: 25 },
    },
    styles: { fontSize: 8, cellPadding: 2 },
  });

  addFooters(doc);
  doc.save(fichier("Balance_Generale", companyName, periode));
}

// ---------------------------------------------------------------------------
// 2. Export Grand Livre
// ---------------------------------------------------------------------------

export type GrandLivreRowExport = {
  date: string;
  piece: string;
  journal: string;
  libelle: string;
  debit: number;
  credit: number;
  balance: number;
};

export function exportGrandLivrePdf(
  companyName: string,
  accountCode: string,
  accountName: string,
  rows: GrandLivreRowExport[]
) {
  const doc = new jsPDF();
  addOfficialHeader(
    doc,
    `GRAND LIVRE — COMPTE ${accountCode}`,
    `Entreprise : ${companyName} | Intitulé : ${accountName}`
  );

  const totalDebit = rows.reduce((s, r) => s + r.debit, 0);
  const totalCredit = rows.reduce((s, r) => s + r.credit, 0);
  const finalBalance = totalDebit - totalCredit;

  const tableBody = rows.map((r) => [
    formatDate(r.date),
    r.piece,
    r.journal,
    r.libelle,
    r.debit > 0 ? formatAmount(r.debit) : "—",
    r.credit > 0 ? formatAmount(r.credit) : "—",
    `${formatAmount(Math.abs(r.balance))} ${r.balance >= 0 ? "D" : "C"}`,
  ]);

  autoTable(doc, {
    startY: 44,
    head: [
      [
        "Date",
        "Pièce",
        "Journal",
        "Libellé",
        { content: "Débit (FCFA)", styles: { halign: "right" } },
        { content: "Crédit (FCFA)", styles: { halign: "right" } },
        { content: "Solde Prog.", styles: { halign: "right" } },
      ],
    ],
    body: tableBody,
    foot: [
      [
        "TOTAL",
        "",
        "",
        "TOTAUX DU COMPTE",
        formatAmount(totalDebit),
        formatAmount(totalCredit),
        `${formatAmount(Math.abs(finalBalance))} ${finalBalance >= 0 ? "D" : "C"}`,
      ],
    ],
    headStyles: { fillColor: [22, 163, 74], textColor: 255 },
    footStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42], fontStyle: "bold" },
    columnStyles: {
      0: { cellWidth: 20 },
      1: { cellWidth: 22 },
      2: { cellWidth: 18 },
      3: { cellWidth: "auto" },
      4: { halign: "right", cellWidth: 22 },
      5: { halign: "right", cellWidth: 22 },
      6: { halign: "right", cellWidth: 22 },
    },
    styles: { fontSize: 8, cellPadding: 2 },
  });

  addFooters(doc);
  doc.save(fichier("Grand_Livre", accountCode, companyName));
}

// ---------------------------------------------------------------------------
// 3. Export Déclaration TVA (Formulaire OTR CA3)
// ---------------------------------------------------------------------------

export function exportTvaDeclarationPdf(
  companyName: string,
  nif: string,
  periode: string,
  tva: TvaCalculationResult
) {
  const doc = new jsPDF();
  addOfficialHeader(
    doc,
    "RÉCAPITULATIF TVA DU MOIS — AIDE À LA DÉCLARATION",
    `Entreprise : ${companyName} | NIF : ${nif || "En cours"} | Période : ${periode}`
  );

  const tvaRows = [
    ["1", "Chiffre d'affaires taxable à 18%", formatAmount(Math.round(tva.tvaCollectee / 0.18)) + " FCFA"],
    ["2", "TVA BRUTE COLLECTÉE (18%)", formatAmount(tva.tvaCollectee) + " FCFA"],
    ["3", "TVA déductible sur immobilisations", formatAmount(tva.tvaDeductibleImmo) + " FCFA"],
    ["4", "TVA déductible sur biens et services", formatAmount(tva.tvaDeductibleBiensServices) + " FCFA"],
    ["5", "TOTAL TVA DÉDUCTIBLE BRUTE", formatAmount(tva.tvaDeductibleTotale) + " FCFA"],
    ["6", "Prorata de déduction applicable", `${tva.prorataApplique} %`],
    ["7", "TVA Déductible admise après prorata", formatAmount(tva.tvaDeductibleApresProrata) + " FCFA"],
    ["8", "Crédit de TVA reporté du mois précédent", formatAmount(tva.creditReportePrecedent) + " FCFA"],
    ["9", "TOTAL DÉDUCTIONS & CRÉDITS (Ligne 7 + 8)", formatAmount(tva.tvaDeductibleApresProrata + tva.creditReportePrecedent) + " FCFA"],
    ["10", "TVA NETTE DUE (à reverser)", formatAmount(tva.tvaNetteDue) + " FCFA"],
    ["11", "CRÉDIT DE TVA À REPORTER SUR LE MOIS SUIVANT", formatAmount(tva.creditReportable) + " FCFA"],
  ];

  autoTable(doc, {
    startY: 44,
    head: [["Réf", "Éléments déclaratifs (CGI Togo)", "Montant FCFA"]],
    body: tvaRows,
    headStyles: { fillColor: [22, 163, 74], textColor: 255 },
    columnStyles: {
      0: { fontStyle: "bold", cellWidth: 15 },
      1: { cellWidth: "auto" },
      2: { halign: "right", fontStyle: "bold", cellWidth: 47 },
    },
    styles: { fontSize: 9, cellPadding: 3 },
  });

  addFooters(doc);
  doc.save(fichier("Recapitulatif_TVA", periode, companyName));
}

// ---------------------------------------------------------------------------
// 4. Export Paie & IRPP / CNSS
// ---------------------------------------------------------------------------

export function exportPayrollPdf(
  companyName: string,
  periode: string,
  employees: { nom: string; poste: string; payroll: PayrollCalculationResult }[]
) {
  const doc = new jsPDF("landscape");
  addOfficialHeader(
    doc,
    "LIVRE DE PAIE MENSUEL & ÉTAT CNSS / IRPP (TOGO)",
    `Entreprise : ${companyName} | Période : ${periode} | Réf : CGI Art. 26 & 74`
  );

  const totalBrut = employees.reduce((s, e) => s + e.payroll.salaireBrut, 0);
  const totalCnssSal = employees.reduce((s, e) => s + e.payroll.cnssSalariale, 0);
  const totalAmuSal = employees.reduce((s, e) => s + e.payroll.amuSalariale, 0);
  const totalCnssPat = employees.reduce((s, e) => s + e.payroll.cnssPatronale, 0);
  const totalAmuPat = employees.reduce((s, e) => s + e.payroll.amuPatronale, 0);
  const totalIrpp = employees.reduce((s, e) => s + e.payroll.irppNet, 0);
  const totalNet = employees.reduce((s, e) => s + e.payroll.netAPayer, 0);

  const tableBody = employees.map((e) => [
    e.nom,
    e.poste,
    formatAmount(e.payroll.salaireBrut),
    formatAmount(e.payroll.cnssSalariale),
    formatAmount(e.payroll.amuSalariale),
    formatAmount(e.payroll.cnssPatronale),
    formatAmount(e.payroll.amuPatronale),
    formatAmount(e.payroll.baseImposableIrpp),
    formatAmount(e.payroll.irppNet),
    formatAmount(e.payroll.netAPayer),
  ]);

  autoTable(doc, {
    startY: 44,
    head: [
      [
        "Employé",
        "Poste",
        { content: "Brut", styles: { halign: "right" } },
        { content: "CNSS Sal. (4%)", styles: { halign: "right" } },
        { content: "AMU Sal. (5%)", styles: { halign: "right" } },
        { content: "CNSS Pat. (15%)", styles: { halign: "right" } },
        { content: "AMU Pat. (5%)", styles: { halign: "right" } },
        { content: "Base IRPP", styles: { halign: "right" } },
        { content: "IRPP", styles: { halign: "right" } },
        { content: "Net", styles: { halign: "right" } },
      ],
    ],
    body: tableBody,
    foot: [
      [
        "TOTAL",
        `${employees.length} salarié(s)`,
        formatAmount(totalBrut),
        formatAmount(totalCnssSal),
        formatAmount(totalAmuSal),
        formatAmount(totalCnssPat),
        formatAmount(totalAmuPat),
        "—",
        formatAmount(totalIrpp),
        formatAmount(totalNet),
      ],
    ],
    headStyles: { fillColor: [22, 163, 74], textColor: 255 },
    footStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42], fontStyle: "bold" },
    styles: { fontSize: 8, cellPadding: 2 },
  });

  addFooters(doc);
  doc.save(fichier("Livre_de_Paie", periode, companyName));
}

// ---------------------------------------------------------------------------
// 5. Export IS / MFP
// ---------------------------------------------------------------------------

export function exportIsDeclarationPdf(
  companyName: string,
  exercice: string,
  isResult: IsCalculationResult
) {
  const doc = new jsPDF();
  addOfficialHeader(
    doc,
    "LIQUIDATION IS (27%) / MFP (1%) — DOCUMENT DE TRAVAIL",
    `Entreprise : ${companyName} | Exercice fiscal : ${exercice} | CGI Togo`
  );

  const soldeDeclaration =
    isResult.impotExigible -
    (isResult.acompte1 + isResult.acompte2 + isResult.acompte3 + isResult.acompte4);

  const isRows = [
    ["1", "Chiffre d'Affaires Annuel HT", formatAmount(isResult.chiffreAffairesHt) + " FCFA"],
    ["2", "Résultat Comptable Brut (Produits - Charges)", formatAmount(isResult.resultatComptable) + " FCFA"],
    ["3", "Réintégrations fiscales (Charges non déductibles)", formatAmount(isResult.reintegrations) + " FCFA"],
    ["4", "Déductions fiscales (Produits exonérés)", formatAmount(isResult.deductions) + " FCFA"],
    ["5", "RÉSULTAT FISCAL IMPOSABLE", formatAmount(isResult.resultatFiscal) + " FCFA"],
    ["6", "IS Théorique au taux normal (27%) [Art. 113 CGI]", formatAmount(isResult.isTheorique) + " FCFA"],
    ["7", "MFP Théorique (1% du CA, plancher 20 000 FCFA) [Art. 120 CGI]", formatAmount(isResult.mfpTheorique) + " FCFA"],
    ["8", `IMPÔT EXIGIBLE RETENU : MAX(IS, MFP) [${isResult.impotRetenu}]`, formatAmount(isResult.impotExigible) + " FCFA"],
    ["9", "1er Acompte provisionnel (Échéance 31 Mars - 25%) [Art. 114 CGI]", formatAmount(isResult.acompte1) + " FCFA"],
    ["10", "2ème Acompte provisionnel (Échéance 30 JUIN - 25%)", formatAmount(isResult.acompte2) + " FCFA"],
    ["11", "3ème Acompte provisionnel (Échéance 30 Septembre - 25%)", formatAmount(isResult.acompte3) + " FCFA"],
    ["12", "4ème Acompte provisionnel (Échéance 31 Décembre - 25%)", formatAmount(isResult.acompte4) + " FCFA"],
    ["13", "Solde à la déclaration de résultat", formatAmount(soldeDeclaration) + " FCFA"],
  ];

  autoTable(doc, {
    startY: 44,
    head: [["Réf", "Élément de liquidation IS / MFP", "Montant FCFA"]],
    body: isRows,
    headStyles: { fillColor: [22, 163, 74], textColor: 255 },
    columnStyles: {
      0: { fontStyle: "bold", cellWidth: 15 },
      1: { cellWidth: "auto" },
      2: { halign: "right", fontStyle: "bold", cellWidth: 47 },
    },
    styles: { fontSize: 9, cellPadding: 3 },
  });

  addFooters(doc);
  doc.save(fichier("Liquidation_IS_MFP", exercice, companyName));
}

// ---------------------------------------------------------------------------
// 6. État récapitulatif annuel IRPP / CNSS (depuis les écritures de paie)
// ---------------------------------------------------------------------------

export type IrppRecapExport = {
  totals: {
    totalBrut: number;
    totalCnssSalariale: number;
    totalCnssPatronale: number;
    totalIrpp: number;
    totalNet: number;
    coutTotalEmployeur: number;
  };
  mois: Array<{ mois: string; brut: number; cnssPatronale: number; irpp: number; net: number; nbEcritures: number }>;
};

export function exportIrppRecapPdf(companyName: string, nif: string, exercice: string, data: IrppRecapExport) {
  const doc = new jsPDF();
  addOfficialHeader(
    doc,
    `ÉTAT RÉCAPITULATIF DES SALAIRES ${exercice} — IRPP / CNSS`,
    `Entreprise : ${companyName} | NIF : ${nif || "Non renseigné"} | Source : écritures de paie comptabilisées`
  );

  autoTable(doc, {
    startY: 44,
    head: [
      [
        "Mois",
        { content: "Salaires bruts", styles: { halign: "right" } },
        { content: "CNSS patronale", styles: { halign: "right" } },
        { content: "IRPP retenu", styles: { halign: "right" } },
        { content: "Net payé", styles: { halign: "right" } },
        { content: "Écritures", styles: { halign: "right" } },
      ],
    ],
    body: data.mois.map((m) => [
      m.mois,
      formatAmount(m.brut),
      formatAmount(m.cnssPatronale),
      formatAmount(m.irpp),
      formatAmount(m.net),
      String(m.nbEcritures),
    ]),
    foot: [
      [
        "TOTAL",
        formatAmount(data.totals.totalBrut),
        formatAmount(data.totals.totalCnssPatronale),
        formatAmount(data.totals.totalIrpp),
        formatAmount(data.totals.totalNet),
        "",
      ],
    ],
    headStyles: { fillColor: [22, 163, 74], textColor: 255 },
    footStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42], fontStyle: "bold" },
    columnStyles: { 1: { halign: "right" }, 2: { halign: "right" }, 3: { halign: "right" }, 4: { halign: "right" }, 5: { halign: "right" } },
    styles: { fontSize: 9, cellPadding: 2.5 },
  });

  const y = (doc as any).lastAutoTable?.finalY ?? 120;
  autoTable(doc, {
    startY: y + 8,
    head: [["Synthèse annuelle", { content: "Montant FCFA", styles: { halign: "right" } }]],
    body: [
      ["Salaires bruts", formatAmount(data.totals.totalBrut)],
      ["CNSS part salariale", formatAmount(data.totals.totalCnssSalariale)],
      ["CNSS part patronale", formatAmount(data.totals.totalCnssPatronale)],
      ["IRPP retenu à la source", formatAmount(data.totals.totalIrpp)],
      ["Salaires nets", formatAmount(data.totals.totalNet)],
      ["Coût total employeur", formatAmount(data.totals.coutTotalEmployeur)],
    ],
    headStyles: { fillColor: [22, 163, 74], textColor: 255 },
    columnStyles: { 1: { halign: "right", fontStyle: "bold" } },
    styles: { fontSize: 9, cellPadding: 2.5 },
  });

  addFooters(doc);
  doc.save(fichier("Etat_recapitulatif_salaires", exercice, companyName));
}

// ---------------------------------------------------------------------------
// 7. Estimation de la contribution des patentes
// ---------------------------------------------------------------------------

export function exportPatentePdf(
  companyName: string,
  exercice: string,
  data: { valeurLocative: number; chiffreAffaires: number; droitFixe: number; droitProportionnel: number; total: number }
) {
  const doc = new jsPDF();
  addOfficialHeader(
    doc,
    `ESTIMATION DE LA CONTRIBUTION DES PATENTES ${exercice}`,
    `Entreprise : ${companyName} | Bases issues de la comptabilité (comptes 622 et 70)`
  );

  autoTable(doc, {
    startY: 44,
    head: [["Réf", "Élément", { content: "Montant FCFA", styles: { halign: "right" } }]],
    body: [
      ["1", "Valeur locative annuelle (loyers, comptes 622)", formatAmount(data.valeurLocative)],
      ["2", "Chiffre d'affaires de référence", formatAmount(data.chiffreAffaires)],
      ["3", "Droit fixe estimé (selon tranche de chiffre d'affaires)", formatAmount(data.droitFixe)],
      ["4", "Droit proportionnel estimé (15 % de la valeur locative)", formatAmount(data.droitProportionnel)],
      ["5", "TOTAL ESTIMÉ (3 + 4)", formatAmount(data.total)],
    ],
    headStyles: { fillColor: [22, 163, 74], textColor: 255 },
    columnStyles: { 0: { fontStyle: "bold", cellWidth: 15 }, 1: { cellWidth: "auto" }, 2: { halign: "right", fontStyle: "bold" } },
    styles: { fontSize: 9, cellPadding: 3 },
  });

  const y = (doc as any).lastAutoTable?.finalY ?? 100;
  doc.setFontSize(8);
  doc.setTextColor(100, 100, 100);
  doc.text(
    doc.splitTextToSize(
      "Estimation indicative : le montant définitif de la patente est arrêté par l'administration selon la nature de l'activité et la commune d'implantation. Déclaration et paiement annuels avant le 31 mars.",
      180
    ),
    14,
    y + 10
  );

  addFooters(doc);
  doc.save(fichier("Estimation_patente", exercice, companyName));
}
// ---------------------------------------------------------------------------
// Dossier bancaire : trois exercices et ratios
// ---------------------------------------------------------------------------

export type DossierBancaireExport = DossierBancaire & {
  exercice: number;
  /** Hypothèses de la banque saisies à l'écran ; sans elles, pas de page de capacité d'emprunt. */
  hypotheses?: HypothesesEmprunt | null;
  mensualiteCible?: number | null;
  entreprise: {
    nom: string | null;
    nif: string | null;
    rccm: string | null;
    formeJuridique: string | null;
    regime: string | null;
    secteurActivite: string | null;
    ville: string | null;
  };
};

const rvb = (hex: string): [number, number, number] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];

/** Montant court pour un axe : 12 M, 1,5 Md. */
function axeCourt(v: number): string {
  const a = Math.abs(v);
  const f = (n: number) => (Math.round(n * 10) / 10).toString().replace(".", ",");
  if (a >= 1e9) return `${f(v / 1e9)} Md`;
  if (a >= 1e6) return `${f(v / 1e6)} M`;
  if (a >= 1e3) return `${f(v / 1e3)} k`;
  return f(v);
}

/** Colonnes groupées par exercice, dessinées à la main (jsPDF n'a pas de graphiques). */
function dessinerGraphe(doc: jsPDF, g: Graphe, x: number, y: number, w: number, h: number, reference?: { valeur: number; libelle: string }) {
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text(g.titre, x, y);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  const expl = doc.splitTextToSize(texteStandard(g.explication), w);
  doc.text(expl, x, y + 4.5);
  const top = y + 6 + expl.length * 3.4;
  const axeG = x + 16, larg = w - 16, haut = h - (top - y) - 12;

  const valeurs = g.points.flatMap((p) => g.series.map((s) => p[s.cle])).filter((v): v is number => typeof v === "number");
  if (reference) valeurs.push(reference.valeur);
  const max = Math.max(0, ...valeurs), min = Math.min(0, ...valeurs);
  const etendue = max - min || 1;
  const yDe = (v: number) => top + haut - ((v - min) / etendue) * haut;

  // Grille et axe
  doc.setFontSize(7);
  for (let i = 0; i <= 4; i++) {
    const v = min + (etendue * i) / 4;
    const yy = yDe(v);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.2);
    doc.line(axeG, yy, axeG + larg, yy);
    doc.setTextColor(100, 116, 139);
    doc.text(axeCourt(v), axeG - 1.5, yy + 1, { align: "right" });
  }
  doc.setDrawColor(100, 116, 139);
  doc.setLineWidth(0.3);
  doc.line(axeG, yDe(0), axeG + larg, yDe(0));

  const groupe = larg / g.points.length;
  const barre = Math.min(12, (groupe * 0.7) / g.series.length);
  g.points.forEach((p, i) => {
    const debut = axeG + i * groupe + (groupe - barre * g.series.length) / 2;
    g.series.forEach((s, j) => {
      const v = p[s.cle];
      if (typeof v !== "number") return;
      const [r, gg, b] = rvb(couleurBarre(s, v, reference?.valeur));
      doc.setFillColor(r, gg, b);
      const y1 = yDe(Math.max(v, 0)), y2 = yDe(Math.min(v, 0));
      doc.rect(debut + j * barre, y1, barre - 0.8, Math.max(y2 - y1, 0.3), "F");
    });
    doc.setTextColor(51, 65, 85);
    doc.setFontSize(8);
    doc.text(p.exercice, axeG + i * groupe + groupe / 2, top + haut + 4, { align: "center" });
    if (g.points.every((q) => g.series.every((s) => typeof q[s.cle] !== "number")) || g.series.every((s) => typeof p[s.cle] !== "number")) {
      doc.setFontSize(7);
      doc.setTextColor(148, 163, 184);
      doc.text("sans écriture", axeG + i * groupe + groupe / 2, yDe(0) - 2, { align: "center" });
    }
  });

  if (reference) {
    const yy = yDe(reference.valeur);
    doc.setDrawColor(...rvb(COULEURS.rouge));
    doc.setLineDashPattern([1.5, 1.2], 0);
    doc.line(axeG, yy, axeG + larg, yy);
    doc.setLineDashPattern([], 0);
  }

  // Légende
  let lx = axeG;
  const ly = top + haut + 7;
  doc.setFontSize(7.5);
  for (const e of legendeGraphe(g, reference?.valeur)) {
    const [r, gg, b] = rvb(e.couleur);
    if (e.ligne) {
      doc.setDrawColor(r, gg, b);
      doc.setLineDashPattern([1.5, 1.2], 0);
      doc.line(lx, ly + 1.5, lx + 6, ly + 1.5);
      doc.setLineDashPattern([], 0);
    } else {
      doc.setFillColor(r, gg, b);
      doc.rect(lx, ly, 3, 3, "F");
    }
    doc.setTextColor(51, 65, 85);
    const tx = lx + (e.ligne ? 8 : 4.5);
    doc.text(e.libelle, tx, ly + 2.6);
    lx = tx + doc.getTextWidth(e.libelle) + 8;
  }
}

/** Les polices standard de jsPDF n'ont pas le signe moins typographique. */
const texteStandard = (t: string) => t.replace(/\u2212/g, "-");

export function exportDossierBancairePdf(d: DossierBancaireExport) {
  const doc = new jsPDF();
  const nom = d.entreprise.nom || "Entreprise";
  const exercices = d.exercices;
  const annees = exercices.map((e) => String(e.exercice));
  const identite = [
    d.entreprise.formeJuridique,
    d.entreprise.nif && `NIF ${d.entreprise.nif}`,
    d.entreprise.rccm && `RCCM ${d.entreprise.rccm}`,
    d.entreprise.secteurActivite,
    d.entreprise.ville,
  ].filter(Boolean).join(" | ");
  addOfficialHeader(doc, "DOSSIER FINANCIER POUR LA BANQUE", `${nom}${identite ? ` | ${identite}` : ""}`);

  const montant = (v: number, ok: boolean) => (ok ? formatAmount(Math.round(v)) : "—");
  const pourcent = (v: number | null) => (v === null ? "—" : `${v >= 0 ? "+" : ""}${(v * 100).toFixed(1).replace(".", ",")} %`);
  const entete = [{ content: "En francs CFA", styles: { halign: "left" as const } }, ...annees.map((a) => ({ content: a, styles: { halign: "right" as const } }))];

  autoTable(doc, {
    startY: 44,
    head: [entete],
    body: [
      ...LIGNES_DOSSIER.map((l) => [
        { content: texteStandard(l.libelle), styles: l.total ? { fontStyle: "bold" as const } : {} },
        ...exercices.map((e) => ({ content: montant(e[l.cle], e.disponible), styles: l.total ? { fontStyle: "bold" as const } : {} })),
      ]),
      ["Évolution du chiffre d'affaires", ...d.evolutionChiffreAffaires.map(pourcent)],
      ["Évolution du résultat net", ...d.evolutionResultat.map(pourcent)],
    ],
    headStyles: { fillColor: [22, 163, 74], textColor: 255 },
    columnStyles: { 1: { halign: "right" }, 2: { halign: "right" }, 3: { halign: "right" } },
    styles: { fontSize: 8, cellPadding: 1.15 },
  });

  autoTable(doc, {
    startY: ((doc as any).lastAutoTable?.finalY ?? 150) + 8,
    head: [[{ content: "Ratios", styles: { halign: "left" as const } }, ...annees.map((a) => ({ content: a, styles: { halign: "right" as const } }))]],
    body: RATIOS.map((r) => [
      { content: `${r.libelle}\n${texteStandard(r.formule)}\n${r.explication}`, styles: {} },
      ...exercices.map((e) => formatRatio(e.ratios[r.cle], r.unite)),
    ]),
    headStyles: { fillColor: [22, 163, 74], textColor: 255 },
    columnStyles: { 0: { cellWidth: 100 }, 1: { halign: "right" }, 2: { halign: "right" }, 3: { halign: "right" } },
    styles: { fontSize: 7.5, cellPadding: 1.3 },
    rowPageBreak: "avoid",
    didParseCell: (c) => {
      if (c.section === "body" && c.column.index === 0) c.cell.styles.textColor = [60, 60, 60];
    },
  });

  let y = ((doc as any).lastAutoTable?.finalY ?? 230) + 8;
  const notes = [
    "Chiffres calculés à partir des écritures validées dans FiscLens. Ils ne remplacent pas les états financiers déposés à l'administration fiscale.",
    "Les ratios sont des indicateurs usuels : aucun texte n'en fixe les seuils, chaque banque applique ses propres critères.",
    ...d.avertissements,
  ];
  doc.setFontSize(8);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(90, 90, 90);
  const h = doc.internal.pageSize.getHeight();
  for (const n of notes) {
    const ls = doc.splitTextToSize(texteStandard(n), 182);
    if (y + ls.length * 4 > h - 22) {
      doc.addPage();
      y = 20;
    }
    doc.text(ls, 14, y);
    y += ls.length * 4 + 2;
  }


  // Page des graphiques, sur le modèle du tableau de bord ORTELA.
  const hyp = d.hypotheses ?? null;
  const graphes = grapheDossier(exercices, hyp ?? { couverture: 1, tauxAnnuel: 0, dureeMois: 1 }).slice(0, hyp ? 3 : 2);
  doc.addPage();
  const lp = doc.internal.pageSize.getWidth() - 28;
  dessinerGraphe(doc, graphes[0], 14, 20, lp, 78);
  dessinerGraphe(doc, graphes[1], 14, 106, lp, 78);
  if (hyp && graphes[2]) {
    const cible = d.mensualiteCible && d.mensualiteCible > 0 ? d.mensualiteCible : null;
    dessinerGraphe(doc, graphes[2], 14, 192, lp, 70, cible ? { valeur: cible, libelle: `Mensualité recherchée : ${formatAmount(Math.round(cible))} F` } : undefined);
    const dernier = exercices.find((e) => e.disponible);
    const cap = dernier ? capaciteEmprunt(dernier.excedentBrutExploitation, hyp) : null;
    if (dernier && cap) {
      doc.setFontSize(8.5);
      doc.setFont("helvetica", "normal");
      doc.setTextColor(15, 23, 42);
      const taux = (hyp.tauxAnnuel * 100).toFixed(2).replace(/\.?0+$/, "").replace(".", ",");
      doc.text(
        doc.splitTextToSize(
          `Hypothèses : couverture ${String(hyp.couverture).replace(".", ",")}, taux ${taux} %, ${hyp.dureeMois} mois. ` +
            `Sur l'EBE ${dernier.exercice} (${formatAmount(Math.round(dernier.excedentBrutExploitation))} F) : mensualité maximale ` +
            `${formatAmount(Math.round(cap.mensualiteMax))} F, soit un prêt d'environ ${formatAmount(Math.round(cap.pretMax))} F. ` +
            "Les échéances des emprunts déjà en cours ne sont pas déduites.",
          lp
        ),
        14,
        268
      );
    }
  }

  addFooters(doc);
  doc.save(fichier("Dossier_bancaire", nom, annees[0] ?? ""));
}
