import type { Metadata } from "next";
import { LienWhatsApp } from "@/components/ui/lien-whatsapp";
import { PAYS_OHADA } from "@/lib/pays/registre";
import { NOMS_ANGLAIS } from "@/lib/bibliotheque/noms-anglais";
import { EnTeteBibliotheque } from "@/components/bibliotheque/navigation";

const ETATS = PAYS_OHADA.map((p) => ({ code: p.code, nom: NOMS_ANGLAIS[p.code] ?? p.nom, zone: p.zone === "HORS_ZONE" ? "OHADA" : p.zone }));

export const metadata: Metadata = {
  title: "OHADA Tax Library · FiscLens",
  description:
    "Tax rules of the 17 OHADA States (WAEMU, CEMAC, Guinea, DR Congo, Comoros): country summaries in English, official sources, similarities and differences.",
};

export default function LibraryLayout({ children }: { children: React.ReactNode }) {
  return (
    <div lang="en" className="bibliotheque min-h-screen bg-background text-foreground">
      <EnTeteBibliotheque langue="en" etats={ETATS} />
      <main className="mx-auto max-w-6xl px-4 py-8 animate-in fade-in-0 duration-300">{children}</main>
      <footer className="mt-12 border-t border-foreground/10">
        <p className="mx-auto max-w-6xl px-4 py-6 text-xs text-muted-foreground">
          Summaries generated from the official texts cited, for information only. The legal texts are in French,
          Portuguese or Spanish and only they are authoritative. Rules marked as not yet reviewed have not been checked by a
          local tax professional: verify them before any decision.
        </p>
        <p className="mx-auto max-w-6xl px-4 pb-6 text-xs text-foreground">
          <LienWhatsApp libelle="Message us on WhatsApp" message="Hello, I am contacting you about FiscLens." />
        </p>
      </footer>
    </div>
  );
}
