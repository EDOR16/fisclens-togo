export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { STATUTS_SIGNALEMENT } from "@/lib/bibliotheque/signalements";
import { codeArticles } from "@/lib/bibliotheque/textes-articles";
import { withGuard } from "@/lib/server/with-guard";
import { prisma } from "@/lib/server/prisma";

// GET /api/v1/admin/signalements?statut=A_TRAITER — fautes signalées dans les textes de la bibliothèque
export const GET = withGuard(
  async (req: NextRequest) => {
    const statut = STATUTS_SIGNALEMENT.find((s) => s === req.nextUrl.searchParams.get("statut"));
    const [signalements, aTraiter] = await Promise.all([
      prisma.signalementTexte.findMany({ where: statut ? { statut } : {}, orderBy: { createdAt: "desc" }, take: 200 }),
      prisma.signalementTexte.count({ where: { statut: "A_TRAITER" } }),
    ]);
    return NextResponse.json({ signalements: signalements.map((s) => ({ ...s, titre: codeArticles(s.code)?.titre ?? s.code })), aTraiter });
  },
  { requireSuperAdmin: true }
);
