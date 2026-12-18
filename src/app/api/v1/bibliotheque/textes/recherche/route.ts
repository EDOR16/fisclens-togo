export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { withGuard } from "@/lib/server/with-guard";
import { refusSansAbonnement } from "@/lib/server/bibliotheque-acces";
import { rechercherArticles } from "@/lib/bibliotheque/textes-articles";

/** Nombre de résultats montrés sans abonnement. */
const APERCU_GRATUIT = 5;

const codes = (req: NextRequest) => (req.nextUrl.searchParams.get("codes") ?? "").split(",").map((c) => c.trim()).filter(Boolean);

const complet = withGuard(
  async (req, { userId, isSuperAdmin }) => {
    const refus = await refusSansAbonnement(userId, isSuperAdmin);
    if (refus) return refus;
    const r = await rechercherArticles(req.nextUrl.searchParams.get("q") ?? "", { codes: codes(req), limite: 100 });
    return NextResponse.json({ ...r, complet: true });
  },
  { requireTenant: false }
);

/**
 * Recherche dans les articles des codes des impôts. Sans abonnement, les
 * premiers résultats seulement ; avec `complet=1`, jusqu'à 100 (abonnés).
 */
export async function GET(req: NextRequest) {
  if (req.nextUrl.searchParams.get("complet") === "1") return complet(req, { params: {} });
  const r = await rechercherArticles(req.nextUrl.searchParams.get("q") ?? "", { codes: codes(req), limite: APERCU_GRATUIT });
  return NextResponse.json({ ...r, complet: r.total <= APERCU_GRATUIT });
}
