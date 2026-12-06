/**
 * Composant Alerts
 * Affiche les alertes avec groupage par sévérité
 */

import React from "react";
import { Card } from "@/components/ui/card";
import { AlertCircle, AlertTriangle, Info } from "lucide-react";

export interface Alert {
  id: string;
  type: string;
  severity: "CRITICAL" | "WARNING" | "INFO";
  title: string;
  message: string;
  acknowledged: boolean;
  createdAt: string;
}

interface AlertsComponentProps {
  alerts: Alert[];
  summary: {
    critical: number;
    warning: number;
    info: number;
  };
  onAcknowledge?: (alertId: string) => void;
}

export function AlertsComponent({
  alerts,
  summary,
  onAcknowledge,
}: AlertsComponentProps) {
  const severityConfig = {
    CRITICAL: {
      icon: AlertCircle,
      color: "text-destructive",
      bgColor: "bg-destructive/10",
      borderColor: "border-destructive/30",
    },
    WARNING: {
      icon: AlertTriangle,
      color: "text-warning",
      bgColor: "bg-warning/10",
      borderColor: "border-warning/30",
    },
    INFO: {
      icon: Info,
      color: "text-info",
      bgColor: "bg-info/10",
      borderColor: "border-info/30",
    },
  };

  return (
    <div className="space-y-4">
      {/* Résumé */}
      <div className="grid gap-2 md:grid-cols-3">
        <Card className="p-4 border-destructive/30 bg-destructive/10">
          <div className="text-sm font-medium text-destructive">Critiques</div>
          <div className="text-2xl font-bold text-destructive">{summary.critical}</div>
        </Card>
        <Card className="p-4 border-warning/30 bg-warning/10">
          <div className="text-sm font-medium text-warning">Avertissements</div>
          <div className="text-2xl font-bold text-warning">{summary.warning}</div>
        </Card>
        <Card className="p-4 border-info/30 bg-info/10">
          <div className="text-sm font-medium text-info">Informations</div>
          <div className="text-2xl font-bold text-info">{summary.info}</div>
        </Card>
      </div>

      {/* Liste des alertes */}
      <div className="space-y-2">
        {alerts.length === 0 ? (
          <Card className="p-6 text-center text-muted-foreground">
            Aucune alerte en attente
          </Card>
        ) : (
          alerts.map((alert) => {
            const config = severityConfig[alert.severity];
            const Icon = config.icon;
            return (
              <Card
                key={alert.id}
                className={`p-4 border-l-4 ${config.borderColor} ${config.bgColor}`}
              >
                <div className="flex items-start gap-3">
                  <Icon className={`${config.color} mt-1 flex-shrink-0`} size={20} />
                  <div className="flex-1 min-w-0">
                    <h3 className={`font-semibold ${config.color}`}>
                      {alert.title}
                    </h3>
                    <p className="text-sm text-foreground mt-1">{alert.message}</p>
                    <div className="text-xs text-muted-foreground mt-2">
                      {new Date(alert.createdAt).toLocaleString("fr-FR")}
                    </div>
                  </div>
                  {!alert.acknowledged && onAcknowledge && (
                    <button
                      onClick={() => onAcknowledge(alert.id)}
                      className="px-3 py-1 text-xs font-medium bg-card border border-border rounded hover:bg-muted"
                    >
                      Acquitter
                    </button>
                  )}
                </div>
              </Card>
            );
          })
        )}
      </div>
    </div>
  );
}
