export const dynamic = "force-dynamic";
import { normalizeTogoRegion } from "@/lib/bi/togo-regions";
import { PLAFOND_NON_RENSEIGNE } from "@/lib/controle/risque-clients";
import { createHash } from "crypto";
import type { Prisma } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { withGuard, WRITE_ROLES } from "@/lib/server/with-guard";
import { prisma } from "@/lib/server/prisma";
import { jsonSafe } from "@/lib/server/json";
import { appliquerRegles, loadRegles, loadSections } from "@/lib/server/analytique";
import {
  analyserFacture,
  ExtractedArticle,
  SyscohadaProposedLine,
} from "@/lib/server/ocr-invoice";

// ─── Comptes SYSCOHADA par défaut à auto-provisionner si absents ──────────────
const STANDARD_ACCOUNTS_MAP: Record<string, { libelle: string; classe: number }> = {
  "601100": { libelle: "Achats marchandises locaux", classe: 6 },
  "605100": { libelle: "Fournitures non stockables, eau", classe: 6 },
  "605200": { libelle: "Fournitures non stockables, électricité", classe: 6 },
  "605300": { libelle: "Fournitures non stockables, autres énergies", classe: 6 },
  "605500": { libelle: "Fournitures de bureau non stockables", classe: 6 },
  "618100": { libelle: "Autres frais de transport", classe: 6 },
  "622100": { libelle: "Locations et charges locatives", classe: 6 },
  "624100": { libelle: "Entretien, réparations et maintenance", classe: 6 },
  "625100": { libelle: "Primes d'assurance", classe: 6 },
  "627100": { libelle: "Publicité, publications, relations publiques", classe: 6 },
  "628100": { libelle: "Frais télécoms (TogoCom/Moov)", classe: 6 },
  "632400": { libelle: "Honoraires", classe: 6 },
  "638000": { libelle: "Autres charges externes", classe: 6 },
  "445300": { libelle: "État, TVA récupérable sur transport", classe: 4 },
  "445400": { libelle: "État, TVA récupérable sur services extérieurs", classe: 4 },
  "552100": { libelle: "Monnaie électronique, téléphone portable", classe: 5 },
  "701100": { libelle: "Ventes de marchandises", classe: 7 },
  "706100": { libelle: "Prestations de services vendues", classe: 7 },
  "445200": { libelle: "État, TVA récupérable sur achats", classe: 4 },
  "443100": { libelle: "État, TVA facturée sur ventes", classe: 4 },
  "401100": { libelle: "Fournisseurs d'exploitation locaux", classe: 4 },
  "411100": { libelle: "Clients - Ventes de biens ou prestations", classe: 4 },
  "571100": { libelle: "Caisse principale Lomé", classe: 5 },
  "521100": { libelle: "Banque locale (FCFA)", classe: 5 },
};

/** Article déjà connu sous cette désignation, sinon un code libre (« Riz 25 kg » et « Riz 50 kg » restent distincts). */
async function trouverArticle(tx: Prisma.TransactionClient, tenantId: string, designation: string) {
  const memeNom = await tx.productRef.findFirst({ where: { tenantId, designation: { equals: designation, mode: "insensitive" } } });
  if (memeNom) return { product: memeNom, code: memeNom.code };
  const base = `PRD-${designation.slice(0, 10).toUpperCase().replace(/[^A-Z0-9]/g, "") || "ART"}`;
  const pris = await tx.productRef.findUnique({ where: { tenantId_code: { tenantId, code: base } }, select: { id: true } });
  const code = pris ? `${base}-${createHash("sha256").update(designation.toLowerCase()).digest("hex").slice(0, 6).toUpperCase()}` : base;
  return { product: null, code };
}

export const POST = withGuard(async (req: NextRequest, { tenantId, user }) => {
  try {
    const body = await req.json();
    const action = body.action || "ANALYZE";

    // ──────────────────────────────────────────────────────────────────────────
    // ACTION 1 : ANALYSE OCR + PROPOSITION COMPTABLE SYSCOHADA
    // ──────────────────────────────────────────────────────────────────────────
    if (action === "ANALYZE") {
      const { sampleKey, text } = body;
      const dossier = await prisma.tenant.findUnique({ where: { id: tenantId }, select: { nif: true, name: true, pays: true } });
      const result = analyserFacture({
        sampleKey,
        text: typeof text === "string" ? text.slice(0, 60_000) : undefined,
        contexte: { nif: dossier?.nif, nom: dossier?.name, pays: dossier?.pays },
      });

      if (!result) {
        return NextResponse.json(
          { error: "FACTURE_ILLISIBLE", message: "Aucun texte n'a pu être lu sur ce document. Reprenez la photo bien à plat et en pleine lumière, ou saisissez la facture à la main." },
          { status: 422 }
        );
      }

      return NextResponse.json({ success: true, result });
    }

    // ──────────────────────────────────────────────────────────────────────────
    // ACTION 2 : ENREGISTREMENT & SYNCHRONISATION (COMPTA + FISCALITÉ + BI)
    // ──────────────────────────────────────────────────────────────────────────
    if (action === "CONFIRM_SAVE") {
      const {
        journal,
        date,
        piece,
        libelle,
        lines,
        documentUrl,
        documentName,
        status = "VALIDE", // "BROUILLON" ou "VALIDE"
        syncWithBI = true,
        invoiceMeta,
      }: {
        journal: "ACHATS" | "VENTES" | "CAISSE" | "BANQUE";
        date: string;
        piece: string;
        libelle?: string;
        lines: SyscohadaProposedLine[];
        documentUrl?: string;
        documentName?: string;
        status?: "BROUILLON" | "VALIDE";
        syncWithBI?: boolean;
        invoiceMeta?: {
          type: "ACHAT" | "VENTE";
          tiers: string;
          nif?: string;
          zoneGeo?: string;
          tauxTVA?: number;
          articles: ExtractedArticle[];
        };
      } = body;

      if (!lines || lines.length < 2) {
        return NextResponse.json(
          { error: "INVALID_LINES", message: "Au moins 2 lignes sont requises pour une écriture comptable" },
          { status: 400 }
        );
      }

      if (!/^\d{4}-\d{2}-\d{2}$/.test(date ?? "") || !piece?.trim()) {
        return NextResponse.json(
          { error: "PIECE_INCOMPLETE", message: "La date et le numéro de la facture sont obligatoires" },
          { status: 400 }
        );
      }

      // 1. Contrôle d'équilibre comptable
      const totalDebit = lines.reduce((s, l) => s + (Number(l.debit) || 0), 0);
      const totalCredit = lines.reduce((s, l) => s + (Number(l.credit) || 0), 0);

      if (totalDebit <= 0 || totalDebit !== totalCredit) {
        return NextResponse.json(
          {
            error: "UNBALANCED_ENTRY",
            message: `Écriture déséquilibrée : Débit (${totalDebit}) ≠ Crédit (${totalCredit})`,
          },
          { status: 422 }
        );
      }

      // 2. Vérification exercice ouvert
      const tenant = await prisma.tenant.findUnique({
        where: { id: tenantId },
      });

      if (!tenant || !tenant.exerciceOuvert) {
        return NextResponse.json(
          { error: "EXERCICE_LOCKED", message: "L'exercice comptable du dossier est clôturé" },
          { status: 423 }
        );
      }

      // 2bis. Calcul du hash SHA-256 de la pièce jointe + détection doublon
      // (règle Section 7 — FACTURE_IMAGE_DUPLIQUEE)
      let documentHash: string | null = null;
      if (documentUrl && typeof documentUrl === "string" && documentUrl.length > 100) {
        documentHash = createHash("sha256").update(documentUrl).digest("hex");

        const existingHash = await prisma.factureImageHash.findUnique({
          where: {
            tenantId_hashSha256: {
              tenantId,
              hashSha256: documentHash,
            },
          },
        });

        if (existingHash) {
          return NextResponse.json(
            {
              error: "FACTURE_IMAGE_DUPLIQUEE",
              message: `Cette image a déjà été importée (SHA-256: ${documentHash.slice(0, 12)}...). Consultez Contrôle > Anomalies pour la pièce existante.`,
              existingEcritureId: existingHash.ecritureId,
            },
            { status: 409 }
          );
        }
      }

      // Règles de ventilation analytique automatique (facultatives)
      const regles = await loadRegles(tenantId);
      const sectionsAuto = regles.length > 0 ? await loadSections(tenantId) : new Map();

      // 3. Exécution atomique
      const transactionResult = await prisma.$transaction(async (tx) => {
        // A. Auto-provisionner les comptes nécessaires s'ils manquent dans comptePlan
        const neededCodes = [...new Set(lines.map((l) => l.accountCode))];
        const existingAccounts = await tx.comptePlan.findMany({
          where: { tenantId, code: { in: neededCodes } },
          select: { code: true },
        });
        const existingSet = new Set(existingAccounts.map((a) => a.code));

        const toCreate = neededCodes.filter((code) => !existingSet.has(code));
        if (toCreate.length > 0) {
          await tx.comptePlan.createMany({
            data: toCreate.map((code) => {
              const std = STANDARD_ACCOUNTS_MAP[code] || {
                libelle: `Compte ${code}`,
                classe: parseInt(code.charAt(0), 10) || 4,
              };
              return {
                tenantId,
                code,
                libelle: std.libelle,
                classe: std.classe,
                postable: true,
                isRoot: false,
                type: "STANDARD",
              };
            }),
            skipDuplicates: true,
          });
        }

        // B. Créer l'écriture comptable
        const ecriture = await tx.ecriture.create({
          data: {
            tenantId,
            journal,
            date,
            piece,
            libelle: libelle || `Facture ${piece}`,
            status,
            documentUrl: documentUrl || null,
            documentName: documentName || null,
            lines: {
              create: lines.map((l) => ({
                accountCode: l.accountCode,
                libelle: l.libelle,
                debit: Number(l.debit) || 0,
                credit: Number(l.credit) || 0,
              })),
            },
          },
          include: {
            lines: true,
          },
        });

        // Ventilation analytique automatique d'après les règles du dossier
        if (regles.length > 0) {
          await appliquerRegles(tx, tenantId, ecriture.lines, regles, sectionsAuto);
        }

        // Bbis. Persistance du hash SHA-256 pour déduplication future
        if (documentHash) {
          await tx.factureImageHash.create({
            data: {
              tenantId,
              hashSha256: documentHash,
              ecritureId: ecriture.id,
              source: "OCR_SCAN",
              fileName: documentName || null,
            },
          });
        }

        // C. Synchronisation avec le Workspace BI (Ventes / Achats par article)
        let biSyncedCount = 0;
        if (syncWithBI && invoiceMeta && invoiceMeta.articles && invoiceMeta.articles.length > 0) {
          const tauxTva = invoiceMeta.tauxTVA ?? 0;

          if (invoiceMeta.type === "VENTE") {
            // 1. Client Ref
            const clientCode = `CLI-${invoiceMeta.tiers.slice(0, 8).toUpperCase().replace(/[^A-Z0-9]/g, "") || "DIV"}`;
            let client = await tx.clientRef.findUnique({
              where: { tenantId_code: { tenantId, code: clientCode } },
            });

            if (!client) {
              client = await tx.clientRef.create({
                data: {
                  tenantId,
                  code: clientCode,
                  name: invoiceMeta.tiers,
                  segment: "PME",
                  zoneGeo: normalizeTogoRegion(invoiceMeta.zoneGeo),
                  encoursAutorise: PLAFOND_NON_RENSEIGNE, // plafond inconnu : non renseigné
                },
              });
            }

            // 2. Sales records
            for (const art of invoiceMeta.articles) {
              const { product: existant, code: prodCode } = await trouverArticle(tx, tenantId, art.designation);
              let product = existant;

              if (!product) {
                product = await tx.productRef.create({
                  data: {
                    tenantId,
                    code: prodCode,
                    designation: art.designation,
                    category: art.category || "Général",
                    priceVentHT: art.puHT,
                    costAchatHT: 0, // coût inconnu : non renseigné, jamais estimé
                    margineCible: 0,
                  },
                });
              }

              const mntHT = art.totalHT || art.quantity * art.puHT;
              const mntTVA = tauxTva > 0 ? Math.round(mntHT * (tauxTva / 100)) : 0;
              const mntTTC = mntHT + mntTVA;

              await tx.sale.create({
                data: {
                  tenantId,
                  date,
                  refFacture: piece,
                  clientId: client.id,
                  productId: product.id,
                  quantity: art.quantity || 1,
                  puHT: art.puHT,
                  montantHT: mntHT,
                  tauxTVA: tauxTva,
                  montantTVA: mntTVA,
                  montantTTC: mntTTC,
                },
              });
              biSyncedCount++;
            }
          } else if (invoiceMeta.type === "ACHAT") {
            // Achats (Purchases)
            for (const art of invoiceMeta.articles) {
              const { product: existant, code: prodCode } = await trouverArticle(tx, tenantId, art.designation);
              let product = existant;

              if (!product) {
                product = await tx.productRef.create({
                  data: {
                    tenantId,
                    code: prodCode,
                    designation: art.designation,
                    category: art.category || "Approvisionnement",
                    priceVentHT: 0, // prix de vente inconnu : non renseigné
                    costAchatHT: art.puHT,
                    margineCible: 0,
                  },
                });
              } else if (Number(product.costAchatHT) === 0) {
                // Coût jusque-là inconnu : on retient celui de la facture d'achat
                await tx.productRef.update({ where: { id: product.id }, data: { costAchatHT: art.puHT } });
              }

              const mntHT = art.totalHT || art.quantity * art.puHT;
              const mntTVA = tauxTva > 0 ? Math.round(mntHT * (tauxTva / 100)) : 0;
              const mntTTC = mntHT + mntTVA;

              await tx.purchase.create({
                data: {
                  tenantId,
                  date,
                  refCommande: piece,
                  supplierId: invoiceMeta.tiers,
                  productId: product.id,
                  quantity: art.quantity || 1,
                  puHT: art.puHT,
                  montantHT: mntHT,
                  tauxTVA: tauxTva,
                  montantTVA: mntTVA,
                  montantTTC: mntTTC,
                },
              });
              biSyncedCount++;
            }
          }
        }

        // D. Audit log
        await tx.auditLog.create({
          data: {
            tenantId,
            userId: user.userId,
            action: status === "BROUILLON" ? "CREATE_ECRITURE_BROUILLON" : "CREATE_ECRITURE_VALIDE",
            entity: "ECRITURE",
            details: JSON.stringify({
              piece,
              journal,
              date,
              total: totalDebit,
              status,
              biSyncedCount,
              source: "LECTURE_FACTURE",
            }),
          },
        });

        return { ecriture, biSyncedCount };
      });

      return NextResponse.json({
        success: true,
        ecriture: jsonSafe(transactionResult.ecriture), // montants BigInt → nombres
        biSyncedCount: transactionResult.biSyncedCount,
        message:
          status === "BROUILLON"
            ? "Facture numérisée et enregistrée comme BROUILLON (en attente de validation comptable)."
            : "Facture numérisée, écriture comptable validée et synchronisée avec le Workspace BI.",
      });
    }

    return NextResponse.json({ error: "UNKNOWN_ACTION", message: "Action non supportée" }, { status: 400 });
  } catch (error: any) {
    console.error("[OCR_FACTURE_ERROR]", error);
    return NextResponse.json(
      { error: "INTERNAL_ERROR", message: error.message || "Erreur interne lors de l'OCR de facture" },
      { status: 500 }
    );
  }
}, { roles: WRITE_ROLES });
