export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { lireVente } from "@/lib/admin/gains";
import { withGuard } from "@/lib/server/with-guard";
import { prisma } from "@/lib/server/prisma";

// POST /api/v1/admin/ventes  { type, libelle, montant, moyen, date } — vente encaissée par FiscLens
export const POST = withGuard(
  async (req: NextRequest, { userId }) => {
    const vente = lireVente(await req.json().catch(() => null));
    if (typeof vente === "string") return NextResponse.json({ error: vente }, { status: 400 });
    const { id } = await prisma.venteFisclens.create({ data: { ...vente, creeParId: userId }, select: { id: true } });
    return NextResponse.json({ id }, { status: 201 });
  },
  { requireSuperAdmin: true }
);
