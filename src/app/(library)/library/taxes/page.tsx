import type { Metadata } from "next";
import { VueImpots } from "@/components/bibliotheque/vues-impots";

export const metadata: Metadata = { title: "Which taxes in which State · FiscLens Tax Library" };
export const dynamic = "force-dynamic";

export default function Page({ searchParams }: { searchParams: { vue?: string; famille?: string; pays?: string; q?: string } }) {
  return <VueImpots langue="en" params={searchParams} />;
}
