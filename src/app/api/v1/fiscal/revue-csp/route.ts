export const dynamic = "force-dynamic";

/**
 * API /api/v1/fiscal/revue-csp
 * Auto-diagnostic de conformité fiscale (outil interne, sans valeur officielle)
 * et pièces justificatives annexées par le dossier.
 *
 * GET    ?exercice=YYYY  → diagnostic calculé à la volée (aucune écriture en base)
 * POST   save_evaluation → enregistre un instantané explicite du diagnostic
 * POST   upload_attachment → annexe une pièce (10 Mo max, PDF/Excel/PNG/JPEG)
 * DELETE ?id=...         → retire une pièce
 */

import { NextRequest, NextResponse } from "next/server";
import { withTenantGuard, GuardContext, WRITE_ROLES } from "@/lib/server/with-guard";
import { prisma } from "@/lib/server/prisma";
import { runCspEvaluation, generateHash, exerciceValide } from "@/lib/fiscal/csp-evaluation";
import { validerPieceJointe, PieceValidee } from "@/lib/fiscal/csp-attachments";

/** Marqueur des instantanés enregistrés volontairement (les anciennes lignes « cache » ne l'ont pas). */
const MARQUEUR_INSTANTANE = '"instantane":true';

function lireExercice(v: unknown): string | null {
  if (v === undefined || v === null || v === "") return String(new Date().getUTCFullYear());
  return exerciceValide(v) ? v : null;
}

export const GET = withTenantGuard(async (req: NextRequest, { tenantId }: GuardContext) => {
  try {
    const exercice = lireExercice(new URL(req.url).searchParams.get("exercice"));
    if (!exercice) return NextResponse.json({ error: "Exercice invalide (format AAAA attendu)" }, { status: 400 });

    const [evaluation, attachments, lastSaved] = await Promise.all([
      runCspEvaluation(tenantId, exercice),
      prisma.cspAttachment.findMany({
        where: { tenantId },
        orderBy: { uploadedAt: "desc" },
        select: {
          id: true,
          fileName: true,
          fileType: true,
          mimeType: true,
          fileSize: true,
          fileHash: true,
          notes: true,
          uploadedAt: true,
        },
      }),
      prisma.cspEvaluation.findFirst({
        where: { tenantId, exercice, detailsJson: { contains: MARQUEUR_INSTANTANE } },
        orderBy: { generatedAt: "desc" },
        select: { id: true, score: true, grade: true, hashCertificat: true, generatedAt: true },
      }),
    ]);

    return NextResponse.json({ success: true, data: { evaluation, attachments, lastSaved } });
  } catch (error: any) {
    console.error("[CSP] Erreur GET /api/v1/fiscal/revue-csp:", error);
    return NextResponse.json({ error: "Erreur lors du calcul de l'auto-diagnostic" }, { status: 500 });
  }
}, { calculsFiscaux: true });

export const POST = withTenantGuard(
  async (req: NextRequest, { tenantId }: GuardContext) => {
    try {
      const body = await req.json().catch(() => null);
      if (!body || typeof body !== "object") return NextResponse.json({ error: "Corps JSON invalide" }, { status: 400 });

      if (body.action === "upload_attachment") {
        const v = validerPieceJointe(body);
        if (v.ok === false) return NextResponse.json({ error: (v as { erreur: string }).erreur }, { status: 400 });

        let evaluationId: string | undefined;
        if (body.evaluationId) {
          const ev = await prisma.cspEvaluation.findFirst({
            where: { id: String(body.evaluationId), tenantId },
            select: { id: true },
          });
          if (!ev) return NextResponse.json({ error: "Diagnostic de rattachement introuvable" }, { status: 404 });
          evaluationId = ev.id;
        }

        const { contenu, ...piece } = (v as { piece: PieceValidee }).piece;
        const created = await prisma.cspAttachment.create({
          data: { tenantId, evaluationId, ...piece, fileHash: generateHash(contenu) },
          select: { id: true, fileName: true, fileType: true, mimeType: true, fileSize: true, fileHash: true, notes: true, uploadedAt: true },
        });

        return NextResponse.json({
          success: true,
          message: `Pièce « ${created.fileName} » annexée (empreinte SHA-256 enregistrée).`,
          data: created,
        });
      }

      if (body.action === "save_evaluation") {
        const exercice = lireExercice(body.exercice);
        if (!exercice) return NextResponse.json({ error: "Exercice invalide (format AAAA attendu)" }, { status: 400 });

        const evaluation = await runCspEvaluation(tenantId, exercice);
        const saved = await prisma.cspEvaluation.create({
          data: {
            tenantId,
            exercice,
            score: evaluation.scoreGlobal,
            grade: evaluation.grade,
            statut: evaluation.statutGlobal,
            hashCertificat: evaluation.hashCertificat,
            detailsJson: JSON.stringify({
              instantane: true,
              couverture: evaluation.couverture,
              piliers: evaluation.piliers,
              alertesBloquantes: evaluation.alertesBloquantes,
              pointsForts: evaluation.pointsForts,
            }),
            recommendations: JSON.stringify(evaluation.recommandationsPrioritaires),
          },
          select: { id: true, score: true, grade: true, hashCertificat: true, generatedAt: true },
        });

        return NextResponse.json({
          success: true,
          message: "Instantané du diagnostic enregistré.",
          data: saved,
        });
      }

      return NextResponse.json({ error: "Action inconnue" }, { status: 400 });
    } catch (error: any) {
      console.error("[CSP] Erreur POST /api/v1/fiscal/revue-csp:", error);
      return NextResponse.json({ error: "Erreur lors du traitement" }, { status: 500 });
    }
  },
  { roles: WRITE_ROLES, calculsFiscaux: true }
);

export const DELETE = withTenantGuard(
  async (req: NextRequest, { tenantId }: GuardContext) => {
    try {
      const attachmentId = new URL(req.url).searchParams.get("id");
      if (!attachmentId) return NextResponse.json({ error: "ID de pièce manquant" }, { status: 400 });

      const { count } = await prisma.cspAttachment.deleteMany({ where: { id: attachmentId, tenantId } });
      if (count === 0) return NextResponse.json({ error: "Pièce introuvable" }, { status: 404 });

      return NextResponse.json({ success: true, message: "Pièce justificative retirée." });
    } catch (error: any) {
      console.error("[CSP] Erreur DELETE /api/v1/fiscal/revue-csp:", error);
      return NextResponse.json({ error: "Erreur lors de la suppression" }, { status: 500 });
    }
  },
  { roles: WRITE_ROLES, calculsFiscaux: true }
);
