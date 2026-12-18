import type { Metadata } from "next";
import { codeArticles } from "@/lib/bibliotheque/textes-articles";
import { VueCode } from "@/components/bibliotheque/vues-textes";

export const dynamic = "force-dynamic";

export function generateMetadata({ params }: { params: { code: string } }): Metadata {
  const c = codeArticles(params.code);
  return { title: c ? `${c.titre} · FiscLens` : "FiscLens" };
}

export default function Page({ params, searchParams }: { params: { code: string }; searchParams: { q?: string } }) {
  return <VueCode langue="en" id={params.code} q={(searchParams.q ?? "").slice(0, 120)} />;
}
