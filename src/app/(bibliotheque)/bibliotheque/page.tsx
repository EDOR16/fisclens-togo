import { AnnuaireEtats } from "@/components/bibliotheque/annuaire-etats";
import { fichesEtats } from "@/lib/bibliotheque/fiches-etats";

export const revalidate = 86400;

export default function BibliothequePage() {
  return <AnnuaireEtats langue="fr" etats={fichesEtats("fr", new Date().toISOString().slice(0, 10))} />;
}
