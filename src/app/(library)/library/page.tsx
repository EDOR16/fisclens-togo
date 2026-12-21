import { AnnuaireEtats } from "@/components/bibliotheque/annuaire-etats";
import { fichesEtats } from "@/lib/bibliotheque/fiches-etats";

export const revalidate = 86400;

export default function LibraryPage() {
  return <AnnuaireEtats langue="en" etats={fichesEtats("en", new Date().toISOString().slice(0, 10))} />;
}
