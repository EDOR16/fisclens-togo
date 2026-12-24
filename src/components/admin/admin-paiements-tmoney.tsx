"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2, Smartphone, Check, X, RefreshCw } from "lucide-react";
import { BandeauEssai } from "@/components/admin/bandeau-essai";
import { api, ApiException } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { FORFAITS, type CodePlan } from "@/lib/plans";
import { formaterNumero } from "@/lib/paiement-tmoney";

type Paiement = {
  id: string;
  plan: CodePlan;
  mois: number;
  montant: number;
  numeroPayeur: string;
  reference: string;
  statut: "EN_ATTENTE" | "VALIDE" | "REFUSE";
  motifRefus: string | null;
  createdAt: string;
  traiteLe: string | null;
  tenant: { name: string; plan: CodePlan; abonnementFin: string | null };
};

const F = (n: number) => `${n.toLocaleString("fr-FR")} F`;
const dh = (d: string) => new Date(d).toLocaleString("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });

/**
 * Paiements T-Money déclarés par les clients. Valider seulement après avoir vu
 * l'argent arriver (notification ou historique T-Money) avec le même montant
 * et la même référence.
 */
export function AdminPaiementsTmoney({ onTraite }: { onTraite?: () => void }) {
  const [paiements, setPaiements] = useState<Paiement[]>([]);
  const [voirTout, setVoirTout] = useState(false);
  const [essais, setEssais] = useState(0);
  const [voirEssais, setVoirEssais] = useState(false);
  const [chargement, setChargement] = useState(true);
  const [enCours, setEnCours] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const charger = useCallback(async () => {
    setChargement(true);
    try {
      const r = await api.get<{ paiements: Paiement[]; essais: number }>("/admin/paiements", {
        params: { statut: voirTout ? undefined : "EN_ATTENTE", essai: voirEssais ? 1 : undefined },
      });
      setEssais(r.essais);
      setPaiements(r.paiements);
    } catch (e) {
      setMessage(e instanceof ApiException ? e.message : "Chargement impossible");
    } finally {
      setChargement(false);
    }
  }, [voirTout, voirEssais]);

  useEffect(() => {
    charger();
  }, [charger]);

  const traiter = async (p: Paiement, action: "VALIDER" | "REFUSER") => {
    let motif = "";
    if (action === "VALIDER") {
      const ok = window.confirm(
        `Avez-vous bien reçu ${F(p.montant)} sur T-Money depuis le ${formaterNumero(p.numeroPayeur)}, référence ${p.reference} ?\n\n` +
          `Le dossier « ${p.tenant.name} » passera au forfait ${FORFAITS[p.plan]?.nom ?? p.plan} pour ${p.mois} mois.`
      );
      if (!ok) return;
    } else {
      motif = (window.prompt("Motif du refus (visible par le client) :", "Paiement non reçu") || "").trim();
      if (!motif) return;
    }
    setEnCours(p.id);
    try {
      await api.post(`/admin/paiements/${p.id}`, { action, motif });
      setMessage(action === "VALIDER" ? `Forfait activé pour ${p.tenant.name}` : `Paiement refusé (${p.tenant.name})`);
      await charger();
      onTraite?.();
    } catch (e) {
      setMessage(e instanceof ApiException ? e.message : "Action impossible");
    } finally {
      setEnCours(null);
    }
  };

  const enAttente = paiements.filter((p) => p.statut === "EN_ATTENTE").length;

  return (
    <div className="receipt shadow-sm" style={{ borderRadius: 6, background: "#FAF7EE" }}>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E6DEC8] px-4 py-3">
        <div className="flex items-center gap-2">
          <Smartphone className="h-4 w-4 text-[#157A46]" />
          <span className="font-semibold text-[#0B3D2E]">Paiements T-Money</span>
          {enAttente > 0 && (
            <span className="rounded-full bg-amber-500 px-2 py-0.5 text-xs font-bold text-white">{enAttente} à vérifier</span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <label className="flex items-center gap-1 text-xs text-[#0B3D2E]">
            <input type="checkbox" checked={voirTout} onChange={(e) => setVoirTout(e.target.checked)} /> Voir l'historique
          </label>
          <Button variant="outline" size="sm" onClick={charger} disabled={chargement} className="h-7 text-xs">
            <RefreshCw className={`h-3.5 w-3.5 ${chargement ? "animate-spin" : ""}`} />
          </Button>
        </div>
      </div>

      {message && <div className="border-b border-[#E6DEC8] px-4 py-2 text-xs text-[#0B3D2E]">{message}</div>}

      {essais > 0 && (
        <div className="border-b border-[#E6DEC8] px-4 py-2">
          <BandeauEssai nombre={essais} quoi={essais > 1 ? "paiements d'essai" : "paiement d'essai"} visible={voirEssais} onChange={setVoirEssais} />
        </div>
      )}

      {chargement ? (
        <div className="flex justify-center py-6">
          <Loader2 className="h-5 w-5 animate-spin text-[#157A46]" />
        </div>
      ) : paiements.length === 0 ? (
        <p className="px-4 py-5 text-sm text-muted-foreground">{voirTout ? "Aucun paiement déclaré." : "Aucun paiement en attente."}</p>
      ) : (
        <div className="divide-y divide-[#E6DEC8]">
          {paiements.map((p) => (
            <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm">
              <div className="min-w-0">
                <div className="font-medium text-[#0B3D2E]">
                  {p.tenant.name} · {FORFAITS[p.plan]?.nom ?? p.plan} · {p.mois} mois · <strong>{F(p.montant)}</strong>
                </div>
                <div className="font-mono text-xs text-muted-foreground">
                  {dh(p.createdAt)} · de {formaterNumero(p.numeroPayeur)} · réf. {p.reference}
                  {p.statut === "REFUSE" && p.motifRefus ? ` · refusé : ${p.motifRefus}` : ""}
                  {p.statut === "VALIDE" ? " · validé" : ""}
                </div>
              </div>
              {p.statut === "EN_ATTENTE" && (
                <div className="flex gap-2">
                  <Button size="sm" disabled={enCours === p.id} onClick={() => traiter(p, "VALIDER")} className="h-8 bg-[#157A46] text-xs hover:bg-[#0B3D2E]">
                    {enCours === p.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="mr-1 h-3.5 w-3.5" />}
                    Reçu : valider
                  </Button>
                  <Button size="sm" variant="outline" disabled={enCours === p.id} onClick={() => traiter(p, "REFUSER")} className="h-8 text-xs">
                    <X className="mr-1 h-3.5 w-3.5" /> Refuser
                  </Button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
