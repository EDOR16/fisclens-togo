import Link from "next/link";
import type { Route } from "next";
import type { Metadata } from "next";
import { Lock } from "lucide-react";
import { THEMES, comparer, paysComparables, themeParCode } from "@/lib/bibliotheque/comparateur";
import { DESCRIPTIONS_THEMES_EN, LIBELLES_THEMES_EN } from "@/lib/bibliotheque/synthese";
import { NOMS_ANGLAIS } from "@/lib/bibliotheque/noms-anglais";
import { TableauComparaison } from "@/components/bibliotheque/tableau-comparaison";
import { ABONNEMENT_BIBLIOTHEQUE } from "@/lib/bibliotheque/acces";
import { ComparaisonAbonnes } from "@/components/bibliotheque/comparaison-abonnes";

export const metadata: Metadata = { title: "Compare taxes across the OHADA States · FiscLens" };
export const dynamic = "force-dynamic";

type Props = { searchParams: { theme?: string; pays?: string | string[] } };

export default function ComparePage({ searchParams }: Props) {
  const theme = themeParCode(searchParams.theme) ?? THEMES[0];
  const brut = Array.isArray(searchParams.pays) ? searchParams.pays : (searchParams.pays ?? "").split(",");
  const tous = [...paysComparables()].sort((a, b) => (NOMS_ANGLAIS[a.code] ?? a.nom).localeCompare(NOMS_ANGLAIS[b.code] ?? b.nom, "en"));
  const choisis = brut.map((c) => c.trim().toUpperCase()).filter((c) => tous.some((p) => p.code === c));
  const date = new Date().toISOString().slice(0, 10);
  const lien = (code: string) => {
    const qs = new URLSearchParams({ theme: code });
    if (choisis.length) qs.set("pays", choisis.join(","));
    return `/library/compare?${qs.toString()}`;
  };
  const libelle = LIBELLES_THEMES_EN[theme.code];

  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <h1 className="text-3xl font-semibold">Compare the States</h1>
        <p className="max-w-3xl text-muted-foreground">
          Pick a topic: each State is shown with its value, its legal reference and its position within its zone (most
          common value, and the range set by community directives where there is one).
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {THEMES.map((t) => (
          <Link
            key={t.code}
            href={lien(t.code) as Route}
            className={`flex items-center gap-1 rounded-full border px-3 py-1 text-sm ${t.code === theme.code ? "border-primary bg-primary text-primary-foreground" : "hover:border-primary"}`}
          >
            {ABONNEMENT_BIBLIOTHEQUE && !t.gratuit && <Lock className="h-3 w-3" />}
            {LIBELLES_THEMES_EN[t.code]}
          </Link>
        ))}
      </div>

      <form method="get" className="space-y-2 rounded-lg border p-4">
        <input type="hidden" name="theme" value={theme.code} />
        <p className="text-sm font-medium">States compared {choisis.length === 0 && "(all)"}</p>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
          {tous.map((p) => (
            <label key={p.code} className="flex items-center gap-1">
              <input type="checkbox" name="pays" value={p.code} defaultChecked={choisis.includes(p.code)} />
              {NOMS_ANGLAIS[p.code] ?? p.nom}
            </label>
          ))}
        </div>
        <button type="submit" className="rounded-md border px-3 py-1 text-sm hover:border-primary">
          Update
        </button>
      </form>

      <section className="space-y-3">
        <div>
          <h2 className="text-xl font-semibold">{libelle}</h2>
          <p className="text-sm text-muted-foreground">{DESCRIPTIONS_THEMES_EN[theme.code]}</p>
        </div>
        {theme.gratuit || !ABONNEMENT_BIBLIOTHEQUE ? (
          <TableauComparaison data={comparer(theme.code, date, choisis)} langue="en" />
        ) : (
          <ComparaisonAbonnes theme={theme.code} pays={choisis} titre={libelle} langue="en" />
        )}
        <p className="text-xs text-muted-foreground">Legal references are quoted in the language of the official text.</p>
      </section>
    </div>
  );
}
