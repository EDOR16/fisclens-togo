import type { Metadata } from "next";
import { VueAccueilTextes } from "@/components/bibliotheque/vues-textes";

export const metadata: Metadata = { title: "Tax codes article by article · FiscLens Tax Library" };
export const dynamic = "force-dynamic";

export default function Page({ searchParams }: { searchParams: { q?: string; code?: string; famille?: string } }) {
  return <VueAccueilTextes langue="en" q={(searchParams.q ?? "").slice(0, 120)} code={searchParams.code ?? ""} famille={searchParams.famille} />;
}
