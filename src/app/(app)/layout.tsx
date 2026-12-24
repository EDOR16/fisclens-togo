import type { Metadata } from "next";
import { Sidebar, Topbar, SidebarProvider } from "@/components/layout/sidebar";
import { AccesApplication } from "@/components/layout/acces-application";
import { RappelDoubleAuth } from "@/components/layout/rappel-double-auth";
import { OfflineBadge } from "@/components/offline-badge";

export const metadata: Metadata = { title: "Application" };

/**
 * Layout principal de l'application (App Router groupe (app)).
 * Toutes les pages protégées héritent de ce layout :
 * - Sidebar responsive : tiroir rétractable sur mobile avec bouton croix / fixe sur desktop
 * - Topbar avec bouton hamburger (3 lignes) sur mobile
 * - Zone principale avec padding adapté mobile et desktop
 */
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <AccesApplication>
    <SidebarProvider>
      <div className="flex h-screen overflow-hidden bg-background text-foreground">
        {/* Sidebar responsive (tiroir sur mobile, fixe sur desktop) */}
        <Sidebar />

        {/* Zone principale */}
        <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
          <Topbar />
          <RappelDoubleAuth />

          {/* Badge offline — flottant en haut à droite de la zone content */}
          <div className="absolute top-16 right-4 z-30 pointer-events-none sm:pointer-events-auto">
            <OfflineBadge />
          </div>

          {/* Contenu scrollable */}
          <main className="app-paper-bg flex-1 overflow-y-auto">
            <div className="mx-auto w-full max-w-[1440px] p-3 sm:p-5 lg:p-8">{children}</div>
          </main>
        </div>
      </div>
    </SidebarProvider>
    </AccesApplication>
  );
}

