import type { Metadata } from "next";
import { VueComparer } from "@/components/bibliotheque/vue-comparer";

export const metadata: Metadata = { title: "Compare taxes across the OHADA States · FiscLens" };
export const dynamic = "force-dynamic";

export default function ComparePage({ searchParams }: { searchParams: { theme?: string; pays?: string | string[] } }) {
  return <VueComparer langue="en" params={searchParams} />;
}
