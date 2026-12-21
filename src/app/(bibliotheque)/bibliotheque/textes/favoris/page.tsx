import type { Metadata } from "next";
import { BarreTextes } from "@/components/bibliotheque/barre-textes";
import { PAGE_AVEC_BARRE } from "@/components/bibliotheque/resultats-textes";
import { MesArticles } from "@/components/bibliotheque/mes-articles";

export const metadata: Metadata = { title: "Articles favoris · Bibliothèque FiscLens", robots: { index: false } };

export default function Page() {
  return (
    <div className={`${PAGE_AVEC_BARRE} space-y-8`}>
      <MesArticles liste="favoris" langue="fr" />
      <BarreTextes langue="fr" />
    </div>
  );
}
