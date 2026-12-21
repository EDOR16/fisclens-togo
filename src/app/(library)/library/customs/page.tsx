import type { Metadata } from "next";
import { VueDouane, type ParamsDouane } from "@/components/bibliotheque/vue-douane";

export const metadata: Metadata = { title: "OHADA customs: codes and tariffs by product · FiscLens" };
export const dynamic = "force-dynamic";

export default function CustomsPage({ searchParams }: { searchParams: ParamsDouane }) {
  return <VueDouane langue="en" params={searchParams} />;
}
