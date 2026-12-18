import type { Metadata } from "next";
import { VueMatriceImpots } from "@/components/bibliotheque/vues-impots";

export const metadata: Metadata = { title: "Which taxes in which State · FiscLens Tax Library" };
export const revalidate = 86400;

export default function Page() {
  return <VueMatriceImpots langue="en" />;
}
