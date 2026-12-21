export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { reserveAuxAbonnes } from "@/lib/server/bibliotheque-acces";
import { TEXTES_SOURCES, tauxDuPays } from "@/lib/bibliotheque/taux-impots";

/** Taux et tarifs de tous les impôts d'un État, relevés dans les textes : réservé aux abonnés. */
export const GET = reserveAuxAbonnes(
  async (_req, { params }) => {
    const taux = tauxDuPays(String(params.code || "").toUpperCase());
    if (taux.length === 0) {
      return NextResponse.json({ error: "PAYS_SANS_TAUX", message: "Aucun taux relevé pour cet État" }, { status: 404 });
    }
    const sources = [...new Set(taux.map((t) => t.source))].map((s) => TEXTES_SOURCES[s]);
    return NextResponse.json({ taux, sources });
  }
);
