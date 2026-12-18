import type { Metadata } from "next";
import Link from "next/link";
import { BookOpen } from "lucide-react";

export const metadata: Metadata = {
  title: "OHADA Tax Library · FiscLens",
  description:
    "Tax rules of the 17 OHADA States (WAEMU, CEMAC, Guinea, DR Congo, Comoros): country summaries in English, official sources, similarities and differences.",
};

export default function LibraryLayout({ children }: { children: React.ReactNode }) {
  return (
    <div lang="en" className="min-h-screen bg-background text-foreground">
      <header className="border-b">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <Link href="/library" className="flex items-center gap-2 font-semibold">
            <BookOpen className="h-5 w-5" /> FiscLens · Tax Library
          </Link>
          <nav className="flex items-center gap-4 text-sm">
            <Link href="/library" className="hover:underline">
              States
            </Link>
            <Link href="/library/compare" className="hover:underline">
              Compare
            </Link>
            <Link href="/library/taxes" className="hover:underline">
              Taxes
            </Link>
            <Link href="/library/texts" className="hover:underline">
              Texts
            </Link>
            <Link href="/library/customs" className="hover:underline">
              Customs
            </Link>
            <Link href="/bibliotheque" className="hover:underline" hrefLang="fr">
              Français
            </Link>
            <Link href="/register" className="rounded-md bg-primary px-3 py-1.5 text-primary-foreground">
              Subscribe
            </Link>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8">{children}</main>
      <footer className="border-t">
        <p className="mx-auto max-w-6xl px-4 py-6 text-xs text-muted-foreground">
          Summaries generated from the official texts cited, for information only. The legal texts are in French,
          Portuguese or Spanish and only they are authoritative. Rules marked as not yet reviewed have not been checked by a
          local tax professional: verify them before any decision.
        </p>
      </footer>
    </div>
  );
}
