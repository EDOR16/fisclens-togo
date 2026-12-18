"use client";

import { useEffect, useMemo, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/api-client";
import { useAuth } from "@/lib/auth-context";
import type { ReglesPays } from "@/lib/pays/regles-pays";
import { BookOpen, CheckCircle2, Clock, Info } from "lucide-react";

const dateFr = (iso: string) => {
  const [a, m, j] = iso.split("-");
  return `${j}/${m}/${a}`;
};

export default function ReglesFiscalesPage() {
  const { currentTenantId } = useAuth();
  const [data, setData] = useState<ReglesPays | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [filtre, setFiltre] = useState("");

  useEffect(() => {
    let annule = false;
    setData(null);
    setErreur(null);
    api
      .get<ReglesPays>("/fiscal/regles")
      .then((r) => !annule && setData(r))
      .catch((e: unknown) => !annule && setErreur(e instanceof Error ? e.message : "Chargement impossible"));
    return () => {
      annule = true;
    };
  }, [currentTenantId]);

  const categories = useMemo(() => {
    if (!data) return [];
    const f = filtre.trim().toLowerCase();
    if (!f) return data.categories;
    return data.categories
      .map((c) => ({
        ...c,
        lignes: c.lignes.filter((l) => `${l.libelle} ${l.cle} ${l.reference}`.toLowerCase().includes(f)),
      }))
      .filter((c) => c.lignes.length > 0);
  }, [data, filtre]);

  if (erreur) {
    return <p className="p-6 text-sm text-destructive">{erreur}</p>;
  }
  if (!data) {
    return <p className="p-6 text-sm text-muted-foreground">Chargement des règles du pays…</p>;
  }

  return (
    <div className="space-y-6 p-4 md:p-6">
      <div className="space-y-1">
        <h1 className="flex items-center gap-2 text-2xl font-semibold">
          <BookOpen className="h-6 w-6" /> Règles fiscales · {data.pays.nom}
        </h1>
        <p className="text-sm text-muted-foreground">
          Zone {data.pays.zone} · monnaie {data.pays.monnaie}
          {data.administrationFiscale && ` · ${data.administrationFiscale.nom} (${data.administrationFiscale.sigle})`}
          {` · règles en vigueur au ${dateFr(data.date)}`}
        </p>
      </div>

      {!data.calculsActifs && (
        <Card className="border-warning/40 bg-warning/5">
          <CardContent className="flex gap-3 pt-6 text-sm">
            <Info className="mt-0.5 h-4 w-4 shrink-0" />
            <p>
              Ces règles sont enregistrées pour la consultation et la préparation de vos déclarations.
              Elles sont en cours de validation par un professionnel local : FiscLens ne calcule pas encore
              d&apos;impôt pour ce pays. Vérifiez chaque taux auprès de votre conseil avant de déclarer.
            </p>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Règles enregistrées</CardDescription>
            <CardTitle className="text-3xl">{data.nombreRegles}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Validées par un professionnel</CardDescription>
            <CardTitle className="text-3xl">{data.nombreValidees}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Impôts couverts</CardDescription>
            <CardTitle className="text-base font-medium">
              {data.impots.length ? data.impots.map((i) => i.code).join(" · ") : "—"}
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      <Input
        placeholder="Rechercher un taux, un impôt ou un article…"
        value={filtre}
        onChange={(e) => setFiltre(e.target.value)}
        className="max-w-md"
      />

      {categories.map((c) => (
        <Card key={c.code}>
          <CardHeader>
            <CardTitle className="text-lg">{c.libelle}</CardTitle>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-muted-foreground">
                  <th className="py-2 pr-4 font-medium">Règle</th>
                  <th className="py-2 pr-4 font-medium">Valeur</th>
                  <th className="py-2 pr-4 font-medium">Période</th>
                  <th className="py-2 pr-4 font-medium">Source</th>
                  <th className="py-2 font-medium">Statut</th>
                </tr>
              </thead>
              <tbody>
                {c.lignes.map((l) => (
                  <tr key={`${l.cle}-${l.debut}`} className="border-b align-top last:border-0">
                    <td className="py-2 pr-4 font-medium">{l.libelle}</td>
                    <td className="py-2 pr-4">{l.valeur}</td>
                    <td className="whitespace-nowrap py-2 pr-4">
                      {l.aVenir ? "à partir du " : "depuis le "}
                      {dateFr(l.debut)}
                      {l.fin && ` jusqu'au ${dateFr(l.fin)}`}
                    </td>
                    <td className="py-2 pr-4 text-muted-foreground">{l.reference}</td>
                    <td className="py-2">
                      {l.validePar ? (
                        <Badge variant="outline" className="gap-1 border-success/40 text-success">
                          <CheckCircle2 className="h-3 w-3" /> Validée
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="gap-1">
                          <Clock className="h-3 w-3" /> À valider
                        </Badge>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
