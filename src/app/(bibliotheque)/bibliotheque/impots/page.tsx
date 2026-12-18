import type { Metadata } from "next";
import { VueMatriceImpots } from "@/components/bibliotheque/vues-impots";

export const metadata: Metadata = { title: "Quels impôts dans quel État · Bibliothèque FiscLens" };
export const revalidate = 86400;

export default function Page() {
  return <VueMatriceImpots langue="fr" />;
}
