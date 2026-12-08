export const dynamic = 'force-dynamic';

/**
 * GET /api/v1/bi/dashboard/forecast
 * Prévisions : CA 30 jours, trésorerie 90 jours, scénarios what-if.
 * Aucune valeur par défaut : historique insuffisant → projections vides.
 */

import { NextRequest, NextResponse } from "next/server";
import { withTenantGuard, GuardContext } from "@/lib/server/with-guard";
import { forecastCA, forecastTreasury, baseSimulation, calculerScenario } from "@/lib/bi/forecasting";

export const GET = withTenantGuard(async (req: NextRequest, { tenantId }: GuardContext) => {
  try {
    const [caForecast, treasuryForecast, base] = await Promise.all([
      forecastCA(tenantId, 30),
      forecastTreasury(tenantId, 90),
      baseSimulation(tenantId),
    ]);

    const scenarios = [
      calculerScenario(base, { name: "Scénario base" }),
      calculerScenario(base, { name: "+10% volume", volumeChange: 10 }),
      calculerScenario(base, { name: "-5% prix", priceChange: -5 }),
      calculerScenario(base, { name: "-15% clients", customerChurn: 15 }),
    ];

    return NextResponse.json({
      success: true,
      data: {
        caForecast: {
          projections: caForecast.projections.slice(0, 30),
          mape: caForecast.mape,
          joursActifs: caForecast.joursActifs,
          insuffisant: caForecast.insuffisant,
        },
        treasuryForecast: {
          projections: treasuryForecast.projections.slice(0, 90),
          breakEvenDate: treasuryForecast.breakEvenDate,
          soldeInitial: treasuryForecast.soldeInitial,
          fluxNetJournalier: treasuryForecast.fluxNetJournalier,
        },
        simulation: base,
        scenarios,
      },
    });
  } catch (error) {
    console.error("Erreur dashboard prévisions:", error);
    return NextResponse.json({ error: "Erreur serveur" }, { status: 500 });
  }
});
