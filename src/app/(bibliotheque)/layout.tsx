import type { Metadata } from "next";
import Link from "next/link";
import { BookOpen } from "lucide-react";

export const metadata: Metadata = {
  title: "Bibliothèque fiscale OHADA · FiscLens",
  description:
    "Codes des impôts et règles fiscales des États de l'UEMOA et de la CEMAC : fiches pays, sources officielles et comparateur des similitudes et divergences.",
};

export default function BibliothequeLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <Link href="/bibliotheque" className="flex items-center gap-2 font-semibold">
            <BookOpen className="h-5 w-5" /> FiscLens · Bibliothèque fiscale
          </Link>
          <nav className="flex items-center gap-4 text-sm">
            <Link href="/bibliotheque" className="hover:underline">
              États
            </Link>
            <Link href="/bibliotheque/comparer" className="hover:underline">
              Comparer
            </Link>
            <Link href="/bibliotheque/impots" className="hover:underline">
              Impôts
            </Link>
            <Link href="/bibliotheque/textes" className="hover:underline">
              Textes
            </Link>
            <Link href="/bibliotheque/douane" className="hover:underline">
              Douane
            </Link>
            <Link href="/library" className="hover:underline" hrefLang="en">
              English
            </Link>
            <Link href="/login?redirect=/bibliotheque" className="hover:underline">
              Se connecter
            </Link>
            <Link href="/register" className="rounded-md bg-primary px-3 py-1.5 text-primary-foreground">
              S&apos;abonner
            </Link>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8">{children}</main>
      <footer className="border-t">
        <p className="mx-auto max-w-6xl px-4 py-6 text-xs text-muted-foreground">
          Informations reprises des textes officiels cités, à titre documentaire. Tant qu&apos;une règle porte la mention
          « à valider », elle n&apos;a pas été relue par un professionnel du pays : vérifiez-la avant toute décision.
        </p>
      </footer>
    </div>
  );
}
