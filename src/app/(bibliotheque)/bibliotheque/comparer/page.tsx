import type { Metadata } from "next";
import { VueComparer } from "@/components/bibliotheque/vue-comparer";

export const metadata: Metadata = { title: "Comparer la fiscalité des États OHADA · FiscLens" };
export const dynamic = "force-dynamic";

export default function ComparerPage({ searchParams }: { searchParams: { theme?: string; pays?: string | string[] } }) {
  return <VueComparer langue="fr" params={searchParams} />;
}
