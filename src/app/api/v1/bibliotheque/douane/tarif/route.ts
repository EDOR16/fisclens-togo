export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { withGuard } from "@/lib/server/with-guard";
import { refusSansAbonnement } from "@/lib/server/bibliotheque-acces";
import { codeTarif, rechercherTec } from "@/lib/bibliotheque/douane";

/** Nombre de lignes montrées sans abonnement. */
const APERCU_GRATUIT = 5;

const complet = withGuard(
  async (req, { userId, isSuperAdmin }) => {
    const refus = await refusSansAbonnement(userId, isSuperAdmin);
    if (refus) return refus;
    const r = rechercherTec(req.nextUrl.searchParams.get("q") ?? "", 200, codeTarif(req.nextUrl.searchParams.get("tarif")));
    return NextResponse.json({ ...r, complet: true });
  },
  { requireTenant: false }
);

/**
 * Recherche dans le tarif de l'UEMOA, ou dans un tarif national (`tarif=CI|GN|TG|SN|BF|ML|NE|GW`). Sans abonnement, les
 * premières lignes seulement ; avec `complet=1`, toutes (abonnés).
 */
export async function GET(req: NextRequest) {
  if (req.nextUrl.searchParams.get("complet") === "1") return complet(req, { params: {} });
  const r = rechercherTec(req.nextUrl.searchParams.get("q") ?? "", APERCU_GRATUIT, codeTarif(req.nextUrl.searchParams.get("tarif")));
  return NextResponse.json({ ...r, complet: r.total <= APERCU_GRATUIT });
}
