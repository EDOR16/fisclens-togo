import type { Metadata } from "next";
import { CODES_ARTICLES, codeArticles } from "@/lib/bibliotheque/textes-articles";
import { VueCode } from "@/components/bibliotheque/vues-textes";

export const revalidate = 86400;
export const dynamicParams = false;

export function generateStaticParams() {
  return CODES_ARTICLES.map((c) => ({ code: c.id }));
}

export function generateMetadata({ params }: { params: { code: string } }): Metadata {
  const c = codeArticles(params.code);
  return { title: c ? `${c.titre} · FiscLens` : "FiscLens" };
}

export default function Page({ params }: { params: { code: string } }) {
  return <VueCode langue="fr" id={params.code} />;
}
