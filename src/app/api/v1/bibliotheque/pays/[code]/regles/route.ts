export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { withGuard } from "@/lib/server/with-guard";
import { refusSansAbonnement } from "@/lib/server/bibliotheque-acces";
import { reglesDuPays } from "@/lib/pays/regles-pays";
import { paysParCode } from "@/lib/pays/registre";
import { PARAMETRES_BIBLIOTHEQUE } from "@/lib/bibliotheque/regles-hors-zone";

/** Détail des règles d'un État (taux, barèmes, références) : réservé aux abonnés. */
export const GET = withGuard(
  async (req, { params, userId, isSuperAdmin }) => {
    const refus = await refusSansAbonnement(userId, isSuperAdmin);
    if (refus) return refus;
    const code = String(params.code || "").toUpperCase();
    if (!paysParCode(code)) {
      return NextResponse.json({ error: "PAYS_INCONNU", message: "Pays sans règles enregistrées" }, { status: 404 });
    }
    const d = req.nextUrl.searchParams.get("date");
    const date = d && /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : new Date().toISOString().slice(0, 10);
    return NextResponse.json(reglesDuPays(code, date, PARAMETRES_BIBLIOTHEQUE));
  },
  { requireTenant: false }
);
