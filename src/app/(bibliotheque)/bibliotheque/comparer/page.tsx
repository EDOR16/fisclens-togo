import Link from "next/link";
import type { Route } from "next";
import type { Metadata } from "next";
import { Lock } from "lucide-react";
import { THEMES, comparer, paysComparables, themeParCode } from "@/lib/bibliotheque/comparateur";
import { TableauComparaison } from "@/components/bibliotheque/tableau-comparaison";
import { ABONNEMENT_BIBLIOTHEQUE } from "@/lib/bibliotheque/acces";
import { ComparaisonAbonnes } from "@/components/bibliotheque/comparaison-abonnes";

export const metadata: Metadata = { title: "Comparer la fiscalité des États OHADA · FiscLens" };
export const dynamic = "force-dynamic";

type Props = { searchParams: { theme?: string; pays?: string | string[] } };

export default function ComparerPage({ searchParams }: Props) {
  const theme = themeParCode(searchParams.theme) ?? THEMES[0];
  const brut = Array.isArray(searchParams.pays) ? searchParams.pays : (searchParams.pays ?? "").split(",");
  const tous = paysComparables();
  const choisis = brut.map((c) => c.trim().toUpperCase()).filter((c) => tous.some((p) => p.code === c));
  const date = new Date().toISOString().slice(0, 10);
  const lien = (code: string) => {
    const qs = new URLSearchParams({ theme: code });
    if (choisis.length) qs.set("pays", choisis.join(","));
    return `/bibliotheque/comparer?${qs.toString()}`;
  };

  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <h1 className="text-3xl font-semibold">Comparer les États</h1>
        <Link href={lien(theme.code).replace("/bibliotheque/comparer", "/library/compare") as Route} className="text-sm underline" hrefLang="en">
          In English
        </Link>
        <p className="max-w-3xl text-muted-foreground">
          Choisissez un thème : chaque État apparaît avec sa valeur, son article de loi et sa position par rapport à sa
          zone (valeur la plus courante, fourchette fixée par les directives communautaires quand elle existe).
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
            {t.libelle}
          </Link>
        ))}
      </div>

      <form method="get" className="space-y-2 rounded-lg border p-4">
        <input type="hidden" name="theme" value={theme.code} />
        <p className="text-sm font-medium">États comparés {choisis.length === 0 && "(tous)"}</p>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
          {tous.map((p) => (
            <label key={p.code} className="flex items-center gap-1">
              <input type="checkbox" name="pays" value={p.code} defaultChecked={choisis.includes(p.code)} />
              {p.nom}
            </label>
          ))}
        </div>
        <button type="submit" className="rounded-md border px-3 py-1 text-sm hover:border-primary">
          Mettre à jour
        </button>
      </form>

      <section className="space-y-3">
        <div>
          <h2 className="text-xl font-semibold">{theme.libelle}</h2>
          <p className="text-sm text-muted-foreground">{theme.description}</p>
        </div>
        {theme.gratuit || !ABONNEMENT_BIBLIOTHEQUE ? (
          <TableauComparaison data={comparer(theme.code, date, choisis)} />
        ) : (
          <ComparaisonAbonnes theme={theme.code} pays={choisis} titre={theme.libelle} />
        )}
      </section>
    </div>
  );
}
