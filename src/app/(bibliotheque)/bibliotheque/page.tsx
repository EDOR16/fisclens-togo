import { AnnuaireEtats } from "@/components/bibliotheque/annuaire-etats";
import { fichesEtats } from "@/lib/bibliotheque/fiches-etats";

export const revalidate = 86400;

export default function BibliothequePage() {
  const date = new Date().toISOString().slice(0, 10);
  return (
    <div className="space-y-8">
      <section className="space-y-4 pt-2">
        <p className="text-xs font-medium uppercase tracking-[0.18em] text-primary">Bibliothèque fiscale OHADA</p>
        <h1 className="max-w-3xl font-display text-4xl font-semibold leading-tight md:text-5xl">
          La fiscalité des États de l&apos;OHADA, côte à côte
        </h1>
        <p className="max-w-2xl text-lg leading-relaxed text-muted-foreground">
          Les dix-sept États de l&apos;OHADA partagent le même droit comptable (SYSCOHADA), et ceux de l&apos;UEMOA et de la
          CEMAC des directives fiscales et un code des douanes communs. Leurs codes des impôts gardent pourtant des taux,
          des assiettes et des minimums différents. Consultez la fiche de chaque État, ses textes officiels, et comparez.
        </p>
      </section>
      <AnnuaireEtats langue="fr" etats={fichesEtats("fr", date)} />
    </div>
  );
}
