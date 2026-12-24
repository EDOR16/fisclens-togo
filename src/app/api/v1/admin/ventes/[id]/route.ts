export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { withGuard } from "@/lib/server/with-guard";
import { prisma } from "@/lib/server/prisma";

// DELETE /api/v1/admin/ventes/[id] — retire une vente saisie par erreur
export const DELETE = withGuard(
  async (_req: NextRequest, { params }) => {
    const r = await prisma.venteFisclens.deleteMany({ where: { id: params?.id ?? "" } });
    if (r.count === 0) return NextResponse.json({ error: "Vente introuvable" }, { status: 404 });
    return NextResponse.json({ supprime: true });
  },
  { requireSuperAdmin: true }
);
