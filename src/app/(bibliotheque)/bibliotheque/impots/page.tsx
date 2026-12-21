import type { Metadata } from "next";
import { VueImpots } from "@/components/bibliotheque/vues-impots";

export const metadata: Metadata = { title: "Quels impôts dans quel État · Bibliothèque FiscLens" };
export const dynamic = "force-dynamic";

export default function Page({ searchParams }: { searchParams: { vue?: string; famille?: string; pays?: string; q?: string } }) {
  return <VueImpots langue="fr" params={searchParams} />;
}
