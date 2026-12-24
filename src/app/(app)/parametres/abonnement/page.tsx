"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Loader2, Smartphone, ShieldCheck, Clock, CheckCircle2, XCircle } from "lucide-react";
import { LienWhatsApp } from "@/components/ui/lien-whatsapp";
import { api, ApiException } from "@/lib/api-client";
import { useAuth } from "@/lib/auth-context";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { FORFAITS, type CodePlan } from "@/lib/plans";

type Forfait = { code: "STARTER" | "PRO" | "PREMIUM"; nom: string; prixMensuel: number | null };
type Paiement = {
  id: string;
  plan: Forfait["code"];
  mois: number;
  montant: number;
  numeroPayeur: string;
  reference: string;
  statut: "EN_ATTENTE" | "VALIDE" | "REFUSE";
  motifRefus: string | null;
  createdAt: string;
};
type Etat = {
  plan: Forfait["code"];
  abonnementFin: string | null;
  tmoney: { actif: boolean; numero: string | null; ussd: string | null };
  forfaits: Forfait[];
  durees: number[];
  paiements: Paiement[];
};

const F = (n: number) => `${n.toLocaleString("fr-FR")} F CFA`;
const date = (d: string) => new Date(d).toLocaleDateString("fr-FR", { day: "2-digit", month: "long", year: "numeric" });

const STATUT = {
  EN_ATTENTE: { label: "En attente de validation", icon: Clock, cls: "bg-amber-100 text-amber-800" },
  VALIDE: { label: "Validé", icon: CheckCircle2, cls: "bg-emerald-100 text-emerald-800" },
  REFUSE: { label: "Refusé", icon: XCircle, cls: "bg-red-100 text-red-800" },
} as const;

export default function AbonnementPage() {
  const { user } = useAuth();
  const [etat, setEtat] = useState<Etat | null>(null);
  const [plan, setPlan] = useState<Forfait["code"]>("STARTER");
  const [mois, setMois] = useState(1);
  const [numero, setNumero] = useState("");
  const [reference, setReference] = useState("");
  const [envoi, setEnvoi] = useState(false);

  const charger = useCallback(async () => {
    try {
      const r = await api.get<Etat>("/tenant/abonnement");
      setEtat(r);
      if (r.forfaits.length && !r.forfaits.some((f) => f.code === plan)) setPlan(r.forfaits[0].code);
    } catch (e) {
      toast.error(e instanceof ApiException ? e.message : "Chargement impossible");
    }
  }, [plan]);

  useEffect(() => {
    charger();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const forfait = etat?.forfaits.find((f) => f.code === plan);
  const montant = useMemo(() => (forfait?.prixMensuel ?? 0) * mois, [forfait, mois]);
  const nomForfait = (c: string) => FORFAITS[c as CodePlan]?.nom ?? c;
  const peutPayer = user?.role === "GERANT" || user?.role === "CABINET" || user?.role === "ADMIN_SYS";

  const declarer = async (e: React.FormEvent) => {
    e.preventDefault();
    setEnvoi(true);
    try {
      await api.post("/tenant/abonnement", { plan, mois, numeroPayeur: numero, reference });
      toast.success("Paiement déclaré : il sera activé après vérification");
      setReference("");
      await charger();
    } catch (err) {
      toast.error(err instanceof ApiException ? err.message : "Envoi impossible");
    } finally {
      setEnvoi(false);
    }
  };

  if (!etat) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-[#157A46]" />
      </div>
    );
  }

  const actif = etat.abonnementFin && new Date(etat.abonnementFin) > new Date();

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-4 md:p-6">
      <div>
        <h1 className="text-2xl font-bold">Abonnement</h1>
        <p className="text-sm text-muted-foreground">Payez votre forfait FiscLens par T-Money.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Votre forfait</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-3 text-sm">
          <Badge variant="secondary">{nomForfait(etat.plan)}</Badge>
          {etat.abonnementFin ? (
            <span className={actif ? "text-emerald-700" : "text-red-700"}>
              {actif ? "Payé jusqu'au " : "Période payée terminée le "}
              <strong>{date(etat.abonnementFin)}</strong>
            </span>
          ) : (
            <span className="text-muted-foreground">Aucun paiement validé pour l'instant.</span>
          )}
        </CardContent>
      </Card>

      {!etat.tmoney.actif ? (
        <Card>
          <CardContent className="space-y-3 py-6 text-sm text-muted-foreground">
            <p>Le paiement par T-Money n'est pas encore ouvert. Contactez l'équipe FiscLens.</p>
            <LienWhatsApp className="text-foreground" message="Bonjour, je souhaite payer mon abonnement FiscLens." />
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Smartphone className="h-4 w-4" /> Payer par T-Money
            </CardTitle>
            <CardDescription>Trois étapes : payer avec votre téléphone, puis déclarer le paiement ici.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-sm">
                <span className="text-xs text-muted-foreground">Forfait</span>
                <select value={plan} onChange={(e) => setPlan(e.target.value as Forfait["code"])} className="mt-1 w-full rounded-md border border-border bg-card px-3 py-2">
                  {etat.forfaits.map((f) => (
                    <option key={f.code} value={f.code}>
                      {f.nom} — {F(f.prixMensuel ?? 0)} / mois
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-sm">
                <span className="text-xs text-muted-foreground">Durée</span>
                <select value={mois} onChange={(e) => setMois(Number(e.target.value))} className="mt-1 w-full rounded-md border border-border bg-card px-3 py-2">
                  {etat.durees.map((d) => (
                    <option key={d} value={d}>
                      {d} mois
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <ol className="space-y-3 rounded-lg border border-border bg-muted/40 p-4 text-sm">
              <li>
                <strong>1. Envoyez {F(montant)}</strong> par T-Money au numéro <strong className="whitespace-nowrap">{etat.tmoney.numero}</strong>
                {etat.tmoney.ussd ? (
                  <>
                    {" "}en composant <strong>{etat.tmoney.ussd}</strong> sur votre téléphone.
                  </>
                ) : (
                  "."
                )}
              </li>
              <li>
                <strong>2. Confirmez sur votre téléphone</strong> avec votre code secret T-Money.
                <span className="mt-1 flex items-start gap-1 text-xs text-muted-foreground">
                  <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  Votre code secret se tape uniquement sur votre téléphone. FiscLens ne vous le demandera jamais : ne le donnez à personne.
                </span>
              </li>
              <li>
                <strong>3. Déclarez le paiement ci-dessous</strong> avec la référence de la transaction indiquée dans le SMS de confirmation T-Money.
                Votre forfait est activé dès que nous avons vérifié la réception.
              </li>
            </ol>

            {peutPayer ? (
              <form onSubmit={declarer} className="grid gap-3 sm:grid-cols-2">
                <label className="block text-sm">
                  <span className="text-xs text-muted-foreground">Numéro T-Money qui a payé</span>
                  <Input inputMode="tel" required placeholder="90 00 00 00" value={numero} onChange={(e) => setNumero(e.target.value)} className="mt-1" />
                </label>
                <label className="block text-sm">
                  <span className="text-xs text-muted-foreground">Référence de la transaction (SMS)</span>
                  <Input required autoComplete="off" value={reference} onChange={(e) => setReference(e.target.value)} className="mt-1" />
                </label>
                <div className="sm:col-span-2">
                  <Button type="submit" disabled={envoi} className="w-full sm:w-auto">
                    {envoi && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    J'ai payé {F(montant)} : déclarer le paiement
                  </Button>
                </div>
              </form>
            ) : (
              <p className="text-sm text-muted-foreground">Seul le gérant du dossier peut déclarer un paiement.</p>
            )}
          </CardContent>
        </Card>
      )}

      {etat.paiements.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Paiements déclarés</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {etat.paiements.map((p) => {
              const s = STATUT[p.statut];
              const Icone = s.icon;
              return (
                <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border p-3 text-sm">
                  <div>
                    <div className="font-medium">
                      {nomForfait(p.plan)} · {p.mois} mois · {F(p.montant)}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {date(p.createdAt)} · réf. {p.reference}
                      {p.statut === "REFUSE" && p.motifRefus ? ` · motif : ${p.motifRefus}` : ""}
                    </div>
                  </div>
                  <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs ${s.cls}`}>
                    <Icone className="h-3.5 w-3.5" /> {s.label}
                  </span>
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
