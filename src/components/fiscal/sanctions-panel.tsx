"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AlertTriangle, Scale, Gavel, ShieldAlert } from "lucide-react";
import { formatAmount } from "@/lib/utils";
import { simulerControleOTR, type QualificationInsuffisance } from "@/lib/fiscal/sanctions-lpf";

export function SanctionsPanel() {
  const [droitsRappeles, setDroitsRappeles] = useState(1_000_000);
  const [moisRetard, setMoisRetard] = useState(3);
  const [qualification, setQualification] = useState<QualificationInsuffisance | "">("BONNE_FOI");
  const [tva, setTva] = useState(false);
  const [titreNonRegle, setTitreNonRegle] = useState(false);
  const [refusApresMED, setRefusApresMED] = useState(false);
  const [refusCommunication, setRefusCommunication] = useState(false);
  const [sommesPreteNom, setSommesPreteNom] = useState(0);
  const [retenuesNonEffectuees, setRetenuesNonEffectuees] = useState(0);
  const [defautBeneficiaires, setDefautBeneficiaires] = useState(false);
  const [dividendesVerses, setDividendesVerses] = useState(0);

  const result = simulerControleOTR({
    droitsRappeles,
    moisDeRetard: moisRetard,
    qualification: qualification || undefined,
    tva,
    titreNonRegle,
    refusCommunication,
    refusApresMiseEnDemeure: refusApresMED,
    sommesPreteNom: sommesPreteNom || undefined,
    montantRetenuesNonEffectuees: retenuesNonEffectuees || undefined,
    defautBeneficiairesEffectifs: defautBeneficiaires,
    dividendesVerses: dividendesVerses || undefined,
  });

  const totalExigible = result.totalExigible;
  const ratioExigible = droitsRappeles > 0 ? totalExigible / droitsRappeles : 0;

  return (
    <div className="space-y-6">
      <Card className="border-destructive/30 bg-destructive/10">
        <CardHeader className="pb-3">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-5 w-5 text-destructive" />
            <CardTitle className="text-base">
              Simulateur d'exposition à un contrôle OTR
            </CardTitle>
          </div>
          <CardDescription className="text-xs">
            Estimation préventive selon les sanctions du Livre des Procédures Fiscales togolais (Titre III, édition 2025).
            Ce simulateur NE déclenche aucun redressement.
          </CardDescription>
        </CardHeader>
      </Card>

      {/* Résumé haut de page */}
      <div className="grid sm:grid-cols-3 gap-4">
        <Card className="border-info/30 bg-info/10">
          <CardHeader className="pb-2">
            <CardDescription className="text-xs uppercase font-semibold text-info">
              Droits rappelés
            </CardDescription>
            <CardTitle className="text-xl font-mono text-info">
              {formatAmount(droitsRappeles)} FCFA
            </CardTitle>
          </CardHeader>
        </Card>
        <Card className="border-warning/30 bg-warning/10">
          <CardHeader className="pb-2">
            <CardDescription className="text-xs uppercase font-semibold text-warning">
              Total sanctions
            </CardDescription>
            <CardTitle className="text-xl font-mono text-warning">
              {formatAmount(result.totalSanctions)} FCFA
            </CardTitle>
          </CardHeader>
        </Card>
        <Card className="border-destructive/30 bg-destructive/15">
          <CardHeader className="pb-2">
            <CardDescription className="text-xs uppercase font-semibold text-destructive">
              Total exigible OTR
            </CardDescription>
            <CardTitle className="text-2xl font-mono text-destructive font-bold">
              {formatAmount(totalExigible)} FCFA
            </CardTitle>
            {ratioExigible > 1 && (
              <p className="text-[11px] text-destructive mt-1">
                ×{ratioExigible.toFixed(2)} les droits initiaux
              </p>
            )}
          </CardHeader>
        </Card>
      </div>

      {/* Paramètres */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center gap-2">
            <Scale className="h-4 w-4 text-primary" />
            <CardTitle className="text-base">Paramètres du contrôle</CardTitle>
          </div>
        </CardHeader>
        <CardContent className="grid lg:grid-cols-2 gap-6">
          <div className="space-y-4">
            <div>
              <Label className="text-xs">Droits rappelés (FCFA)</Label>
              <Input
                type="number"
                value={droitsRappeles}
                onChange={(e) => setDroitsRappeles(Math.max(0, Number(e.target.value)))}
                className="font-mono"
              />
            </div>
            <div>
              <Label className="text-xs" htmlFor="qualification-insuffisance">Nature du manquement</Label>
              <select
                id="qualification-insuffisance"
                value={qualification}
                onChange={(e) => setQualification(e.target.value as QualificationInsuffisance | "")}
                className="w-full h-9 rounded-md border bg-background px-2 text-sm"
              >
                <option value="">Paiement en retard, déclaration exacte</option>
                <option value="BONNE_FOI">Déclaration insuffisante : 20 %, TVA 40 % (art. 117)</option>
                <option value="MAUVAISE_FOI">Mauvaise foi établie : 40 %, TVA 60 % (art. 118)</option>
                <option value="MANOEUVRES_FRAUDULEUSES">Manœuvres frauduleuses : 80 % (art. 118)</option>
              </select>
            </div>
            <div>
              <Label className="text-xs">Mois de retard (min. 1)</Label>
              <Input
                type="number"
                min={1}
                value={moisRetard}
                onChange={(e) => setMoisRetard(Math.max(1, Number(e.target.value)))}
                className="font-mono"
              />
            </div>
            <div>
              <Label className="text-xs">Retenues à la source non effectuées (FCFA)</Label>
              <Input
                type="number"
                value={retenuesNonEffectuees}
                onChange={(e) => setRetenuesNonEffectuees(Math.max(0, Number(e.target.value)))}
                className="font-mono"
              />
              <p className="text-[10px] text-muted-foreground mt-1">
                Amende 100% des retenues non effectuées (LPF art. 131)
              </p>
            </div>
            <div>
              <Label className="text-xs">Sommes versées ou reçues sous prête-nom (FCFA)</Label>
              <Input
                type="number"
                value={sommesPreteNom}
                onChange={(e) => setSommesPreteNom(Math.max(0, Number(e.target.value)))}
                className="font-mono"
              />
              <p className="text-[10px] text-muted-foreground mt-1">
                Amende 50% des sommes : identité travestie, fictive ou prête-nom (LPF art. 125-1)
              </p>
            </div>
            <div>
              <Label className="text-xs">Dividendes versés dans l&apos;année (FCFA)</Label>
              <Input
                type="number"
                value={dividendesVerses}
                onChange={(e) => setDividendesVerses(Math.max(0, Number(e.target.value)))}
                className="font-mono"
              />
              <p className="text-[10px] text-muted-foreground mt-1">
                Base de l&apos;amende pour défaut de déclaration des bénéficiaires effectifs (LPF art. 123)
              </p>
            </div>
          </div>

          <div className="space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Circonstances
            </p>
            <label className="flex items-start gap-3 p-3 rounded-lg border hover:bg-muted/40 cursor-pointer">
              <input
                type="checkbox"
                checked={tva}
                onChange={(e) => setTva(e.target.checked)}
                className="mt-1"
              />
              <div>
                <span className="text-sm font-medium">Droits de TVA</span>
                <p className="text-xs text-muted-foreground">Majorations de 40 % ou 60 % au lieu de 20 % ou 40 % (LPF art. 117 et 118)</p>
              </div>
            </label>
            <label className="flex items-start gap-3 p-3 rounded-lg border hover:bg-muted/40 cursor-pointer">
              <input
                type="checkbox"
                checked={titreNonRegle}
                onChange={(e) => setTitreNonRegle(e.target.checked)}
                className="mt-1"
              />
              <div>
                <span className="text-sm font-medium">Titre non réglé 15 jours après son exigibilité</span>
                <p className="text-xs text-muted-foreground">Majoration de 10 %, sans cumul avec la pénalité de retard (LPF art. 116)</p>
              </div>
            </label>
            <label className="flex items-start gap-3 p-3 rounded-lg border hover:bg-muted/40 cursor-pointer">
              <input
                type="checkbox"
                checked={refusCommunication}
                onChange={(e) => setRefusCommunication(e.target.checked)}
                className="mt-1"
              />
              <div>
                <span className="text-sm font-medium">Refus de communication</span>
                <p className="text-xs text-muted-foreground">Amende de 2 000 000 FCFA (LPF art. 123)</p>
              </div>
            </label>
            <label className="flex items-start gap-3 p-3 rounded-lg border hover:bg-muted/40 cursor-pointer">
              <input
                type="checkbox"
                checked={refusCommunication && refusApresMED}
                disabled={!refusCommunication}
                onChange={(e) => setRefusApresMED(e.target.checked)}
                className="mt-1"
              />
              <div>
                <span className="text-sm font-medium">Refus maintenu après mise en demeure de 7 jours</span>
                <p className="text-xs text-muted-foreground">Amende portée à 4 000 000 FCFA (LPF art. 123)</p>
              </div>
            </label>
            <label className="flex items-start gap-3 p-3 rounded-lg border hover:bg-muted/40 cursor-pointer">
              <input
                type="checkbox"
                checked={defautBeneficiaires}
                onChange={(e) => setDefautBeneficiaires(e.target.checked)}
                className="mt-1"
              />
              <div>
                <span className="text-sm font-medium">Bénéficiaires effectifs non déclarés</span>
                <p className="text-xs text-muted-foreground">Amende égale aux dividendes de l&apos;année, de 2 à 20 millions FCFA (LPF art. 123)</p>
              </div>
            </label>
          </div>
        </CardContent>
      </Card>

      {/* Détail des sanctions */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center gap-2">
            <Gavel className="h-4 w-4 text-destructive" />
            <CardTitle className="text-base">
              Détail des sanctions ({result.sanctions.length})
            </CardTitle>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {result.sanctions.length === 0 ? (
            <div className="p-8 text-center text-sm text-muted-foreground">
              Aucune sanction applicable pour ces paramètres.
            </div>
          ) : (
            <div className="divide-y divide-border">
              {result.sanctions.map((s, i) => (
                <div key={i} className="p-4 space-y-2 hover:bg-muted/30">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-xs font-semibold text-primary">
                          {s.type}
                        </span>
                        <Badge variant="outline" className="text-[10px] font-mono">
                          {s.article}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground mt-1">
                        {s.commentaire}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-mono font-bold text-destructive">
                        {formatAmount(s.totalSanction)} FCFA
                      </p>
                    </div>
                  </div>
                  {(s.majorationFcfa > 0 ||
                    s.amendeFixe > 0 ||
                    s.interetRetard > 0) && (
                    <div className="flex gap-4 text-[10px] font-mono text-muted-foreground pl-1">
                      {s.majorationFcfa > 0 && (
                        <span>Majoration : {formatAmount(s.majorationFcfa)}</span>
                      )}
                      {s.amendeFixe > 0 && (
                        <span>Amende : {formatAmount(s.amendeFixe)}</span>
                      )}
                      {s.interetRetard > 0 && (
                        <span>Intérêt : {formatAmount(s.interetRetard)}</span>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
          <div className="border-t bg-muted/40 p-4 space-y-1">
            <div className="flex justify-between text-xs">
              <span className="text-muted-foreground">Droits rappelés :</span>
              <span className="font-mono">{formatAmount(droitsRappeles)} FCFA</span>
            </div>
            <div className="flex justify-between text-xs">
              <span className="text-muted-foreground">Total sanctions :</span>
              <span className="font-mono text-destructive">
                + {formatAmount(result.totalSanctions)} FCFA
              </span>
            </div>
            <div className="flex justify-between font-bold text-sm pt-2 border-t">
              <span>TOTAL EXIGIBLE :</span>
              <span className="font-mono text-destructive">
                {formatAmount(totalExigible)} FCFA
              </span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Avertissement */}
      <Card className="border-warning/30 bg-warning/10">
        <CardContent className="pt-4 flex gap-3 text-xs text-warning">
          <AlertTriangle className="h-5 w-5 shrink-0 text-warning mt-0.5" />
          <div>
            <p className="font-bold">Simulation informative uniquement</p>
            <p className="mt-0.5 leading-relaxed">
              Cette estimation suit le texte du LPF togolais (édition 2025) ; elle reste à valider par un
              professionnel, notamment le cumul de la pénalité de retard et de la majoration pour
              insuffisance. Toute décision de
              redressement relève exclusivement de l'OTR. Les montants réels peuvent varier selon les
              circonstances, les négociations et les spécificités du dossier.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}