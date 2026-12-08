"use client";
import { authFetch } from "@/lib/api-client";
import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Wallet, TrendingUp, Calendar } from "lucide-react";
import { formatFcfaSmart } from "@/lib/format-money";
import { ForecastChart } from "@/components/bi/charts/forecast-chart";
import { retourSoldePositif } from "@/lib/bi/retour-solde";

export default function TresoreriePrevisionPage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      try {
        const token = localStorage.getItem("fl_token");
        const tenantId = localStorage.getItem("fl_tenant_id");
        if (!token || !tenantId) {
          setError("Session expirée ou dossier non sélectionné. Reconnectez-vous.");
          setLoading(false);
          return;
        }
        const res = await authFetch("/api/v1/bi/dashboard/forecast", {
          headers: {
            Authorization: `Bearer ${token}`,
            "x-tenant-id": tenantId,
          },
        });
        if (!res.ok) {
          const json = await res.json().catch(() => ({}));
          setError(json?.error || `Erreur ${res.status}`);
          return;
        }
        const json = await res.json();
        setData(json.data);
      } catch (e) {
        console.error(e);
        setError("Impossible de charger les prévisions de trésorerie.");
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  const projections = data?.treasuryForecast?.projections || [];
  const lastProjection = projections[projections.length - 1];
  const sansSoldeInitial = data?.treasuryForecast?.soldeInitial === null;
  const retour = retourSoldePositif(data?.treasuryForecast?.soldeInitial, data?.treasuryForecast?.breakEvenDate);
  const mape: number | null | undefined = data?.caForecast?.mape;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold flex items-center gap-2">
          <Wallet className="h-5 w-5 text-primary" /> Prévisionnel de Trésorerie & BFR
        </h2>
        <p className="text-sm text-muted-foreground">
          Projection sur 90 jours : solde réel des comptes 5x + flux moyen ventes − achats TTC des 90 derniers jours
        </p>
      </div>

      <div className="grid md:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="text-xs uppercase">
              {sansSoldeInitial ? "Variation projetée (90j)" : "Trésorerie projetée (90j)"}
            </CardDescription>
            <CardTitle className="text-2xl font-mono">
              {lastProjection ? formatFcfaSmart(lastProjection.projectedBalance) : "—"}
            </CardTitle>
            {sansSoldeInitial && (
              <p className="text-[11px] text-muted-foreground">Aucun solde bancaire comptabilisé comme point de départ.</p>
            )}
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="text-xs uppercase">Retour à un solde positif</CardDescription>
            <CardTitle className="text-xl font-mono flex items-center gap-2">
              <Calendar className="h-4 w-4" />
              {retour.date ? retour.date.split("-").reverse().join("/") : "—"}
            </CardTitle>
            {retour.raison && <p className="text-[11px] text-muted-foreground">{retour.raison}</p>}
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="text-xs uppercase">Erreur moyenne de prévision du CA</CardDescription>
            <CardTitle className="text-xl font-mono">
              {mape === null || mape === undefined
                ? "—"
                : `${mape.toLocaleString("fr-FR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} %`}
            </CardTitle>
            <p className="text-[11px] text-muted-foreground">
              Écart moyen entre CA prévu et CA réel sur les 14 derniers jours ; il ne mesure pas la trésorerie.
            </p>
          </CardHeader>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-success" /> Projection Trésorerie 90 Jours
          </CardTitle>
          <CardDescription>Fourchette à 95 % calculée sur la variabilité des flux observés</CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="h-[300px] flex items-center justify-center text-muted-foreground">Chargement...</div>
          ) : error ? (
            <div className="h-[300px] flex items-center justify-center text-destructive text-sm">{error}</div>
          ) : projections.length === 0 ? (
            <div className="h-[300px] flex items-center justify-center text-muted-foreground">Données insuffisantes pour projection</div>
          ) : (
            <ForecastChart
              data={projections.map((p: any) => ({
                date: p.date,
                projectedCA: p.projectedBalance ?? p.value,
                lowerBound: p.lowerBound,
                upperBound: p.upperBound,
              }))}
              height={300}
              serieLabel={sansSoldeInitial ? "Variation cumulée" : "Solde projeté"}
              borneBasseAZero={false}
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
}