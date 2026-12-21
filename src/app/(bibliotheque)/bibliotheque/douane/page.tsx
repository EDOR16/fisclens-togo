import type { Metadata } from "next";
import { VueDouane, type ParamsDouane } from "@/components/bibliotheque/vue-douane";

export const metadata: Metadata = { title: "Douane en Afrique OHADA : codes et tarifs par produit · FiscLens" };
export const dynamic = "force-dynamic";

export default function DouanePage({ searchParams }: { searchParams: ParamsDouane }) {
  return <VueDouane langue="fr" params={searchParams} />;
}
