"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  Building2, Users, ShieldCheck, RefreshCw,
  CheckCircle2, ArrowRight, Settings
} from "lucide-react";
import { api } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type AdminStatsResponse = {
  platformStats: {
    totalTenants: number;
    totalUsers: number;
  };
};

export function AdminDashboard() {
  const [data, setData] = useState<AdminStatsResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchAdminStats = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get<AdminStatsResponse>("/api/v1/admin/dashboard-stats");
      setData(res);
    } catch (e) {
      console.error("Erreur chargement stats admin:", e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAdminStats();
  }, [fetchAdminStats]);

  const stats = data?.platformStats;

  return (
    <div
      className="space-y-6 sm:space-y-8 p-3 sm:p-5 md:p-6"
      style={{
        background: "#F5F0E4",
        backgroundImage: "repeating-linear-gradient(transparent, transparent 31px, #E6DEC8 31px, #E6DEC8 32px)",
        minHeight: "100%",
      }}
    >
      {/* ── En-tête SuperAdmin ── */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 sm:gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="stamp-badge" style={{ borderColor: "#157A46", color: "#157A46", fontSize: "0.6rem" }}>
              SuperAdmin
            </span>
            <h2
              className="chapter-heading text-xl sm:text-2xl"
              style={{ fontFamily: "var(--font-hand), cursive", color: "#0B3D2E" }}
            >
              Supervision Plateforme FiscLens
            </h2>
          </div>
          <p className="font-mono text-[11px] text-[#33604C] tracking-widest uppercase">
            Espace Administrateur Système · Multi-Entreprises & Sécurité
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <Button
            variant="outline"
            size="sm"
            onClick={fetchAdminStats}
            disabled={loading}
            className="bg-white/80 border-[#C8BEA8] text-[#0B3D2E] hover:bg-white text-xs"
          >
            <RefreshCw className={cn("h-3.5 w-3.5 mr-1.5", loading && "animate-spin")} />
            Actualiser
          </Button>

          <Link href="/parametres/parametres-fiscaux">
            <Button size="sm" className="bg-[#0B3D2E] hover:bg-[#157A46] text-white text-xs">
              <Settings className="h-4 w-4 mr-1.5" />
              Paramètres Fiscaux OTR
            </Button>
          </Link>
        </div>
      </div>

      {/* ── Cartes Métriques Plateforme ── */}
      <div className="grid gap-4 sm:gap-5 grid-cols-1 sm:grid-cols-3">
        {/* Entreprises */}
        <div
          className="receipt shadow-sm"
          style={{
            borderTop: "3px solid #157A46",
            borderRadius: "6px",
            padding: "1.25rem",
            background: "#FAF7EE",
          }}
        >
          <div className="flex items-start justify-between mb-2">
            <p className="font-mono text-[10px] uppercase tracking-wider text-[#157A46]">
              Entreprises Clientes
            </p>
            <Building2 className="h-4 w-4 text-[#157A46]" />
          </div>
          <div className="text-3xl font-bold font-mono text-[#0B3D2E]">
            {loading && !data ? "..." : stats?.totalTenants ?? 0}
          </div>
          <p className="mt-1 text-xs text-[#33604C] font-mono">
            {stats?.totalTenants ? `${stats.totalTenants} dossier(s) actif(s)` : "Aucune entreprise"}
          </p>
        </div>

        {/* Utilisateurs */}
        <div
          className="receipt shadow-sm"
          style={{
            borderTop: "3px solid #2563EB",
            borderRadius: "6px",
            padding: "1.25rem",
            background: "#FAF7EE",
          }}
        >
          <div className="flex items-start justify-between mb-2">
            <p className="font-mono text-[10px] uppercase tracking-wider text-[#2563EB]">
              Utilisateurs Inscrits
            </p>
            <Users className="h-4 w-4 text-[#2563EB]" />
          </div>
          <div className="text-3xl font-bold font-mono text-[#0B3D2E]">
            {loading && !data ? "..." : stats?.totalUsers ?? 0}
          </div>
          <p className="mt-1 text-xs text-[#33604C] font-mono">
            Gérants, comptables & auditeurs
          </p>
        </div>

        {/* Sécurité & Intégrité */}
        <div
          className="receipt shadow-sm"
          style={{
            borderTop: "3px solid #0B3D2E",
            borderRadius: "6px",
            padding: "1.25rem",
            background: "#FAF7EE",
          }}
        >
          <div className="flex items-start justify-between mb-2">
            <p className="font-mono text-[10px] uppercase tracking-wider text-[#0B3D2E]">
              Intégrité Système
            </p>
            <ShieldCheck className="h-4 w-4 text-[#157A46]" />
          </div>
          <div className="text-xl font-bold font-mono text-[#157A46] flex items-center gap-1.5 mt-1">
            <CheckCircle2 className="h-5 w-5" /> Opérationnel
          </div>
          <p className="mt-1 text-xs text-[#33604C] font-mono">
            Multi-Tenant strict & isolation DB
          </p>
        </div>
      </div>

      {/* Raccourcis d'administration système */}
      <div className="receipt shadow-sm" style={{ borderRadius: "6px", padding: 0, background: "#FAF7EE" }}>
        <div
          className="flex items-center gap-2 px-5 py-3"
          style={{ background: "#0B3D2E", borderRadius: "5px 5px 0 0" }}
        >
          <ShieldCheck className="h-4 w-4 text-[#FCD116]" />
          <span className="font-mono text-[11px] uppercase tracking-widest text-[#FBF7EC]">
            Modules & Sécurité SuperAdmin
          </span>
        </div>

        <div className="p-4 sm:p-5 space-y-3">
          <Link
            href="/admin"
            className="flex items-center justify-between p-3 rounded-lg border border-[#E6DEC8] bg-white/70 hover:bg-white transition-colors group"
          >
            <div>
              <p className="font-semibold text-sm text-[#0B3D2E] group-hover:text-[#157A46] transition-colors">
                Espace super admin
              </p>
              <p className="text-xs text-[#33604C] font-mono">
                Abonnements et chiffre d&apos;affaires de FiscLens
              </p>
            </div>
            <ArrowRight className="h-4 w-4 text-[#33604C] group-hover:translate-x-0.5 transition-transform shrink-0" />
          </Link>

          <Link
            href="/parametres/parametres-fiscaux"
            className="flex items-center justify-between p-3 rounded-lg border border-[#E6DEC8] bg-white/70 hover:bg-white transition-colors group"
          >
            <div>
              <p className="font-semibold text-sm text-[#0B3D2E] group-hover:text-[#157A46] transition-colors">
                Paramètres Fiscaux Nationaux (OTR / CGI Togo)
              </p>
              <p className="text-xs text-[#33604C] font-mono">
                Taux de TVA (18%), Taux IS (27%/25%), Acomptes IMF & Barèmes
              </p>
            </div>
            <ArrowRight className="h-4 w-4 text-[#33604C] group-hover:translate-x-0.5 transition-transform shrink-0" />
          </Link>

          <Link
            href="/parametres/audit-logs"
            className="flex items-center justify-between p-3 rounded-lg border border-[#E6DEC8] bg-white/70 hover:bg-white transition-colors group"
          >
            <div>
              <p className="font-semibold text-sm text-[#0B3D2E] group-hover:text-[#157A46] transition-colors">
                Journaux d&apos;Audit & Sécurité (Audit Logs)
              </p>
              <p className="text-xs text-[#33604C] font-mono">
                Traçabilité immuable des connexions et des opérations critiques
              </p>
            </div>
            <ArrowRight className="h-4 w-4 text-[#33604C] group-hover:translate-x-0.5 transition-transform shrink-0" />
          </Link>

          <Link
            href="/parametres/plan-comptes"
            className="flex items-center justify-between p-3 rounded-lg border border-[#E6DEC8] bg-white/70 hover:bg-white transition-colors group"
          >
            <div>
              <p className="font-semibold text-sm text-[#0B3D2E] group-hover:text-[#157A46] transition-colors">
                Plan Comptable SYSCOHADA Révisé
              </p>
              <p className="text-xs text-[#33604C] font-mono">
                Gestion des comptes généraux (Classes 1 à 8)
              </p>
            </div>
            <ArrowRight className="h-4 w-4 text-[#33604C] group-hover:translate-x-0.5 transition-transform shrink-0" />
          </Link>
        </div>
      </div>
    </div>
  );
}
