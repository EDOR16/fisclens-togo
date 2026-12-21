export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { STATUTS_SIGNALEMENT } from "@/lib/bibliotheque/signalements";
import { withGuard } from "@/lib/server/with-guard";
import { prisma } from "@/lib/server/prisma";

// PATCH /api/v1/admin/signalements/[id]  { statut: "A_TRAITER" | "CORRIGE" | "ECARTE" }
export const PATCH = withGuard(
  async (req: NextRequest, { params, userId }) => {
    const body = await req.json().catch(() => ({}));
    const statut = STATUTS_SIGNALEMENT.find((s) => s === body?.statut);
    if (!params?.id || !statut) return NextResponse.json({ error: "Statut invalide" }, { status: 400 });
    const fait = statut !== "A_TRAITER";
    const r = await prisma.signalementTexte.updateMany({
      where: { id: params.id },
      data: { statut, traiteParId: fait ? userId : null, traiteLe: fait ? new Date() : null },
    });
    if (r.count === 0) return NextResponse.json({ error: "Signalement introuvable" }, { status: 404 });
    return NextResponse.json({ statut });
  },
  { requireSuperAdmin: true }
);
