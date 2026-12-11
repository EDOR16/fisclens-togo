export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { withGuard } from "@/lib/server/with-guard";
import { prisma } from "@/lib/server/prisma";
import { nouvelleFinAbonnement } from "@/lib/paiement-tmoney";

class Conflit extends Error {}

// POST /api/v1/admin/paiements/[id]  { action: "VALIDER" | "REFUSER", motif? }
// À faire seulement après avoir vu l'argent arriver sur le téléphone T-Money.
export const POST = withGuard(
  async (req: NextRequest, { params, userId }) => {
    const id = params?.id;
    const body = await req.json().catch(() => ({}));
    const action = body?.action;
    const motif = typeof body?.motif === "string" ? body.motif.trim().slice(0, 300) : "";
    if (!id || (action !== "VALIDER" && action !== "REFUSER")) {
      return NextResponse.json({ error: "Action invalide" }, { status: 400 });
    }
    if (action === "REFUSER" && !motif) {
      return NextResponse.json({ error: "Indiquez le motif du refus" }, { status: 400 });
    }

    try {
      const resultat = await prisma.$transaction(async (tx) => {
        const p = await tx.paiementAbonnement.findUnique({ where: { id }, include: { tenant: { select: { abonnementFin: true } } } });
        if (!p) throw new Conflit("Paiement introuvable");
        // Mise à jour conditionnelle : deux clics simultanés ne prolongent pas deux fois.
        const maintenant = new Date();
        const pris = await tx.paiementAbonnement.updateMany({
          where: { id, statut: "EN_ATTENTE" },
          data: {
            statut: action === "VALIDER" ? "VALIDE" : "REFUSE",
            motifRefus: action === "REFUSER" ? motif : null,
            traiteParId: userId,
            traiteLe: maintenant,
          },
        });
        if (pris.count === 0) throw new Conflit("Ce paiement a déjà été traité");

        let abonnementFin: Date | null = p.tenant.abonnementFin;
        if (action === "VALIDER") {
          abonnementFin = nouvelleFinAbonnement(p.tenant.abonnementFin, maintenant, p.mois);
          await tx.tenant.update({ where: { id: p.tenantId }, data: { plan: p.plan, abonnementFin } });
        }
        await tx.auditLog.create({
          data: {
            tenantId: p.tenantId,
            userId,
            action: action === "VALIDER" ? "PAIEMENT_VALIDE" : "PAIEMENT_REFUSE",
            entity: "PaiementAbonnement",
            entityId: p.id,
            details: JSON.stringify({ plan: p.plan, mois: p.mois, montant: p.montant, reference: p.reference, motif: motif || undefined, abonnementFin }),
          },
        });
        return { statut: action === "VALIDER" ? "VALIDE" : "REFUSE", abonnementFin };
      });
      return NextResponse.json(resultat);
    } catch (e) {
      if (e instanceof Conflit) return NextResponse.json({ error: e.message }, { status: 409 });
      throw e;
    }
  },
  { requireSuperAdmin: true }
);
