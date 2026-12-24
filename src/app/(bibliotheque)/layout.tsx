import type { Metadata } from "next";
import { LienWhatsApp } from "@/components/ui/lien-whatsapp";
import { PAYS_OHADA } from "@/lib/pays/registre";
import { EnTeteBibliotheque } from "@/components/bibliotheque/navigation";

const ETATS = PAYS_OHADA.map((p) => ({ code: p.code, nom: p.nom, zone: p.zone === "HORS_ZONE" ? "OHADA" : p.zone }));

export const metadata: Metadata = {
  title: "Bibliothèque fiscale OHADA · FiscLens",
  description:
    "Codes des impôts et règles fiscales des États de l'UEMOA et de la CEMAC : fiches pays, sources officielles et comparateur des similitudes et divergences.",
};

export default function BibliothequeLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="bibliotheque min-h-screen bg-background text-foreground">
      <EnTeteBibliotheque langue="fr" etats={ETATS} />
      <main className="mx-auto max-w-6xl px-4 py-8 animate-in fade-in-0 duration-300">{children}</main>
      <footer className="mt-12 border-t border-foreground/10">
        <p className="mx-auto max-w-6xl px-4 py-6 text-xs text-muted-foreground">
          Informations reprises des textes officiels cités, à titre documentaire. Tant qu&apos;une règle porte la mention
          « à valider », elle n&apos;a pas été relue par un professionnel du pays : vérifiez-la avant toute décision.
        </p>
        <p className="mx-auto max-w-6xl px-4 pb-6 text-xs text-foreground">
          <LienWhatsApp libelle="Nous écrire sur WhatsApp" />
        </p>
      </footer>
    </div>
  );
}
