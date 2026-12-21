import { libelleArticle } from "@/components/bibliotheque/resultats-textes";
import type { Metadata } from "next";
import { articleDuCode, codeArticles } from "@/lib/bibliotheque/textes-articles";
import { VueArticle } from "@/components/bibliotheque/vues-textes";

export const revalidate = 86400;

export async function generateMetadata({ params }: { params: { code: string; article: string } }): Promise<Metadata> {
  const c = codeArticles(params.code);
  const r = c && /^\d+$/.test(params.article) ? await articleDuCode(c.id, Number(params.article)) : null;
  return { title: c && r ? `${libelleArticle(r.article.numero)} · ${c.titre} · FiscLens` : "FiscLens" };
}

export default function Page({ params }: { params: { code: string; article: string } }) {
  return <VueArticle langue="fr" id={params.code} index={params.article} />;
}
