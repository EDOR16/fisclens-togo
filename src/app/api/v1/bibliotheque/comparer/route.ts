export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { withGuard } from "@/lib/server/with-guard";
import { refusSansAbonnement } from "@/lib/server/bibliotheque-acces";
import { comparer, themeParCode, type CodeTheme } from "@/lib/bibliotheque/comparateur";

function lireRequete(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  const theme = themeParCode(q.get("theme"));
  const pays = (q.get("pays") || "").split(",").map((c) => c.trim().toUpperCase()).filter(Boolean);
  const d = q.get("date");
  const date = d && /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : new Date().toISOString().slice(0, 10);
  return { theme, pays, date };
}

const versionAbonnes = withGuard(
  async (req, { userId, isSuperAdmin }) => {
    const refus = await refusSansAbonnement(userId, isSuperAdmin);
    if (refus) return refus;
    const { theme, pays, date } = lireRequete(req);
    return NextResponse.json(comparer(theme!.code as CodeTheme, date, pays));
  },
  { requireTenant: false }
);

/**
 * Comparaison d'un thème entre États. Les thèmes gratuits sont ouverts à tous ;
 * les autres demandent une connexion et un dossier abonné.
 */
export async function GET(req: NextRequest) {
  const { theme, pays, date } = lireRequete(req);
  if (!theme) return NextResponse.json({ error: "THEME_INCONNU", message: "Thème de comparaison inconnu" }, { status: 400 });
  if (theme.gratuit) return NextResponse.json(comparer(theme.code, date, pays));
  return versionAbonnes(req, { params: {} });
}
