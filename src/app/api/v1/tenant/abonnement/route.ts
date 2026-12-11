export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/server/prisma";
import { withGuard, MANAGER_ROLES } from "@/lib/server/with-guard";
import { FORFAITS } from "@/lib/plans";
import {
  DUREES_ABONNEMENT,
  PaiementError,
  forfaitsPayables,
  formaterNumero,
  normaliserNumeroTogo,
  validerDemande,
} from "@/lib/paiement-tmoney";

/**
 * Numéro qui reçoit les paiements et code USSD : variables d'environnement
 * (le dépôt est public, le numéro n'y est pas écrit).
 */
function configTmoney() {
  const numero = normaliserNumeroTogo(process.env.TMONEY_NUMERO_PAIEMENT);
  const ussd = (process.env.TMONEY_CODE_USSD || "").trim() || null;
  return { actif: Boolean(numero), numero: numero ? formaterNumero(numero) : null, ussd };
}

// État de l'abonnement du dossier et ses paiements déclarés.
export const GET = withGuard(async (_req, { tenantId }) => {
  const [tenant, paiements] = await Promise.all([
    prisma.tenant.findUnique({ where: { id: tenantId }, select: { plan: true, abonnementFin: true } }),
    prisma.paiementAbonnement.findMany({
      where: { tenantId },
      orderBy: { createdAt: "desc" },
      take: 20,
      select: { id: true, plan: true, mois: true, montant: true, numeroPayeur: true, reference: true, statut: true, motifRefus: true, createdAt: true, traiteLe: true },
    }),
  ]);
  return NextResponse.json({
    plan: tenant?.plan ?? "STARTER",
    abonnementFin: tenant?.abonnementFin ?? null,
    tmoney: configTmoney(),
    forfaits: forfaitsPayables().map((c) => FORFAITS[c]),
    durees: DUREES_ABONNEMENT,
    paiements,
  });
});

// Le client déclare un paiement T-Money déjà envoyé depuis son téléphone.
export const POST = withGuard(
  async (req, { tenantId, userId }) => {
    if (!configTmoney().actif) {
      return NextResponse.json({ error: "TMONEY_INACTIF", message: "Le paiement T-Money n'est pas encore ouvert" }, { status: 503 });
    }
    const body = await req.json().catch(() => ({}));
    let demande;
    try {
      demande = validerDemande({
        plan: String(body?.plan ?? ""),
        mois: Number(body?.mois),
        numeroPayeur: String(body?.numeroPayeur ?? ""),
        reference: String(body?.reference ?? ""),
      });
    } catch (e) {
      const message = e instanceof PaiementError ? e.message : "Demande invalide";
      return NextResponse.json({ error: "DEMANDE_INVALIDE", message }, { status: 422 });
    }

    const enAttente = await prisma.paiementAbonnement.count({ where: { tenantId, statut: "EN_ATTENTE" } });
    if (enAttente >= 3) {
      return NextResponse.json(
        { error: "TROP_DE_DEMANDES", message: "Trois paiements attendent déjà la validation : patientez qu'ils soient traités" },
        { status: 429 }
      );
    }

    try {
      const paiement = await prisma.paiementAbonnement.create({
        data: { tenantId, demandeParId: userId, moyen: "TMONEY", ...demande },
      });
      await prisma.auditLog.create({
        data: {
          tenantId,
          userId,
          action: "PAIEMENT_DECLARE",
          entity: "PaiementAbonnement",
          entityId: paiement.id,
          details: JSON.stringify({ plan: demande.plan, mois: demande.mois, montant: demande.montant, reference: demande.reference }),
        },
      });
      return NextResponse.json({ paiement }, { status: 201 });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
        return NextResponse.json({ error: "REFERENCE_DEJA_UTILISEE", message: "Cette référence de transaction a déjà été déclarée" }, { status: 409 });
      }
      throw e;
    }
  },
  { roles: MANAGER_ROLES }
);
