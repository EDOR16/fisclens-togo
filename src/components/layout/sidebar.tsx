"use client";

import { createContext, useContext, useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard, BookOpen, Receipt, AlertTriangle,
  BarChart3, CalendarDays, Settings, LogOut, ChevronsUpDown,
  Users, ChevronRight, Building2, Sun, Moon, Calculator,
  Menu, X, ShieldCheck, CreditCard, Flag, Activity, Sparkles, ChevronDown,
  Briefcase, ExternalLink, Wallet,
} from "lucide-react";
import { useAuth, useHasRole, type Role, type SessionUser } from "@/lib/auth-context";
import { useAppTheme } from "@/components/theme/theme-provider";
import { cn } from "@/lib/utils";
import { api } from "@/lib/api-client";
import { calculsFiscauxAutorises, reglesFiscalesConsultables } from "@/lib/pays/registre";
import { NetworkStatus } from "@/components/offline-badge";
const ROLE_SHORT: Record<string, string> = {
  GERANT: "Gérant",
  COMPTABLE: "Comptable",
  LECTURE: "Lecture seule",
  CABINET: "Cabinet",
  ADMIN_SYS: "Admin système",
};

// ---------------------------------------------------------------------------
// Contexte d'état responsive de la Sidebar (Tiroir Mobile)
// ---------------------------------------------------------------------------

type SidebarContextType = {
  isOpen: boolean;
  open: () => void;
  close: () => void;
  toggle: () => void;
  /** Le propriétaire de FiscLens regarde l'application comme un client (menu comptable). */
  vueClient: boolean;
  setVueClient: (v: boolean) => void;
};

const CLE_VUE_CLIENT = "fl_vue_client";

/** Compte du propriétaire de FiscLens : son espace n'est ni celui d'une entreprise ni celui d'un cabinet. */
const estProprietaire = (user: SessionUser | null) => !!user && (!!user.isSuperAdmin || user.role === "ADMIN_SYS");

const SidebarContext = createContext<SidebarContextType>({
  isOpen: false,
  open: () => {},
  close: () => {},
  toggle: () => {},
  vueClient: false,
  setVueClient: () => {},
});

export const useSidebar = () => useContext(SidebarContext);

export function SidebarProvider({ children }: { children: React.ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const [vueClient, setVue] = useState(false);

  useEffect(() => setVue(localStorage.getItem(CLE_VUE_CLIENT) === "1"), []);
  const setVueClient = useCallback((v: boolean) => {
    if (v) localStorage.setItem(CLE_VUE_CLIENT, "1");
    else localStorage.removeItem(CLE_VUE_CLIENT);
    setVue(v);
  }, []);
  const pathname = usePathname();

  // Fermer automatiquement le menu lors d'un changement de page
  useEffect(() => {
    setIsOpen(false);
  }, [pathname]);

  // Fermer avec la touche Échap
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const open = useCallback(() => setIsOpen(true), []);
  const close = useCallback(() => setIsOpen(false), []);
  const toggle = useCallback(() => setIsOpen((prev) => !prev), []);

  return (
    <SidebarContext.Provider value={{ isOpen, open, close, toggle, vueClient, setVueClient }}>
      {children}
    </SidebarContext.Provider>
  );
}

// ---------------------------------------------------------------------------
// Définition de la navigation — filtrée par rôle côté UI
// ---------------------------------------------------------------------------

type NavItem = {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  roles?: Role[];           // undefined = accessible à tous les rôles connectés
  systemes?: string[];      // undefined = tous les systèmes comptables (NORMAL, SMT, SYCEBNL)
  fiscal?: boolean;         // true = masqué si le pays du dossier n'a pas de calculs fiscaux validés
  regles?: boolean;         // true = visible dès que les règles fiscales du pays sont enregistrées
  children?: NavItem[];
};

const NAV_ITEMS: NavItem[] = [
  {
    label: "Tableau de bord",
    href: "/dashboard",
    icon: LayoutDashboard,
  },
  {
    label: "Portefeuille Clients",
    href: "/cabinet/portefeuille",
    icon: Briefcase,
    roles: ["CABINET", "ADMIN_SYS"],
  },
  {
    label: "Comptabilité",
    href: "/comptabilite",
    icon: BookOpen,
    children: [
      { label: "Recettes & dépenses", href: "/comptabilite/recettes-depenses", icon: Wallet, systemes: ["SMT"] },
      { label: "Scanner Facture (IA)", href: "/comptabilite/saisie?tab=ocr", icon: Sparkles, roles: ["GERANT", "COMPTABLE"] },
      { label: "Saisie d'écritures", href: "/comptabilite/saisie?tab=manual", icon: ChevronRight, roles: ["GERANT", "COMPTABLE"] },
      { label: "Journaux", href: "/comptabilite/journaux", icon: ChevronRight },
      { label: "Grand livre", href: "/comptabilite/grand-livre", icon: ChevronRight },
      { label: "Balance", href: "/comptabilite/balance", icon: ChevronRight },
      { label: "États financiers", href: "/comptabilite/etats-financiers", icon: ChevronRight },
      { label: "Analytique", href: "/comptabilite/analytique", icon: ChevronRight },
      { label: "Rapprochement", href: "/comptabilite/rapprochement", icon: ChevronRight, roles: ["GERANT", "COMPTABLE"] },
      { label: "Clôture", href: "/comptabilite/cloture", icon: ChevronRight, roles: ["GERANT"] },
    ],
  },
  {
    label: "Fiscal",
    href: "/fiscal",
    icon: Receipt,
    regles: true,
    children: [
      { label: "Règles fiscales du pays", href: "/fiscal/regles", icon: BookOpen, regles: true },
      { label: "TVA & Précompte", href: "/fiscal/tva", icon: ChevronRight, fiscal: true },
      { label: "IS / MFP", href: "/fiscal/is", icon: ChevronRight, fiscal: true },
      { label: "IRPP / Paie", href: "/fiscal/irpp", icon: ChevronRight, fiscal: true },
      { label: "Patente & TPU", href: "/fiscal/patente", icon: ChevronRight, fiscal: true },
      { label: "Taxes Foncières", href: "/fiscal/foncier", icon: ChevronRight, fiscal: true },
      { label: "Retenues à la source", href: "/fiscal/retenues", icon: ChevronRight, fiscal: true },
      { label: "Centre des Déclarations", href: "/fiscal/declarations", icon: ChevronRight, fiscal: true },
      { label: "Simulateur Global OTR", href: "/fiscal/simulateur", icon: Calculator, fiscal: true },
      { label: "Auto-diagnostic fiscal", href: "/fiscal/revue-csp", icon: ShieldCheck, fiscal: true },
    ],
  },
  {
    label: "Contrôle",
    href: "/controle",
    icon: AlertTriangle,
    children: [
      { label: "Anomalies", href: "/controle/anomalies", icon: ChevronRight },
      { label: "Risque clients", href: "/controle/risque-clients", icon: ChevronRight, roles: ["GERANT", "COMPTABLE"] },
    ],
  },
  {
    label: "Workspace BI",
    href: "/workspace-bi",
    icon: BarChart3,
  },
  {
    label: "Analyse",
    href: "/analyse",
    icon: BarChart3,
    children: [
      { label: "Vue générale", href: "/analyse/dashboard", icon: ChevronRight },
      { label: "RFM clients", href: "/analyse/rfm", icon: ChevronRight },
      { label: "Concentration", href: "/analyse/concentration", icon: ChevronRight },
      { label: "Trésorerie", href: "/analyse/tresorerie", icon: ChevronRight },
    ],
  },
  {
    label: "Bibliothèque fiscale",
    href: "/bibliotheque",
    icon: BookOpen,
  },
  {
    label: "Calendrier",
    href: "/calendrier",
    icon: CalendarDays,
    fiscal: true,
  },
  {
    label: "Paramètres",
    href: "/parametres",
    icon: Settings,
    children: [
      { label: "Fiche Entreprise (CFE / OTR)", href: "/parametres/entreprise", icon: ChevronRight },
      { label: "Plan de comptes", href: "/parametres/plan-comptes", icon: ChevronRight },
      { label: "Comptabilité analytique", href: "/parametres/analytique", icon: ChevronRight },
      { label: "Paramètres fiscaux", href: "/parametres/parametres-fiscaux", icon: ChevronRight, roles: ["ADMIN_SYS"] },
      { label: "Utilisateurs", href: "/parametres/utilisateurs", icon: ChevronRight, roles: ["GERANT"] },
      { label: "Sécurité", href: "/parametres/securite", icon: ChevronRight },
      { label: "Abonnement", href: "/parametres/abonnement", icon: ChevronRight, roles: ["GERANT", "CABINET"] },
    ],
  },
];

// ---------------------------------------------------------------------------
// Composants Navigation
// ---------------------------------------------------------------------------

function NavLink({ item, depth = 0 }: { item: NavItem; depth?: number }) {
  const pathname = usePathname();
  const { user, currentTenantId } = useAuth();
  const { close } = useSidebar();
  const isActive = pathname === item.href || pathname.startsWith(item.href + "/");

  // Filtre par rôle côté UI
  if (item.roles && user && !item.roles.includes(user.role)) return null;
  // Filtre par système comptable du dossier ouvert (défaut : système normal)
  if (item.systemes) {
    const tenant = user?.tenants.find((t) => t.id === currentTenantId) ?? user?.tenants[0];
    if (!item.systemes.includes(tenant?.systemeComptable || "NORMAL")) return null;
  }
  // Fiscalité : seulement pour un pays dont les règles sont validées (défaut : Togo)
  if (item.fiscal || item.regles) {
    const tenant = user?.tenants.find((t) => t.id === currentTenantId) ?? user?.tenants[0];
    const pays = tenant?.pays || "TG";
    if (item.fiscal && !calculsFiscauxAutorises(pays)) return null;
    if (item.regles && !reglesFiscalesConsultables(pays)) return null;
  }

  const Icon = item.icon;

  return (
    <Link
      href={item.href as any}
      onClick={() => {
        if (typeof window !== "undefined" && window.innerWidth < 768) {
          close();
        }
      }}
      aria-current={isActive ? "page" : undefined}
      className={cn(
        "relative flex items-center gap-2.5 rounded-md px-3 transition-colors",
        depth > 0
          ? "ml-[22px] border-l border-sidebar-border py-1.5 pl-3 text-[13px] rounded-l-none"
          : "py-2 text-sm font-medium",
        isActive
          ? "nav-ledger-active"
          : "text-sidebar-muted hover:bg-sidebar-accent/70 hover:text-sidebar-foreground"
      )}
    >
      {depth === 0 || item.icon !== ChevronRight ? (
        <Icon className={cn("shrink-0", depth > 0 ? "h-3.5 w-3.5" : "h-4 w-4")} />
      ) : null}
      <span className="truncate">{item.label}</span>
    </Link>
  );
}

function NavSection({ item }: { item: NavItem }) {
  const pathname = usePathname();
  const { user, currentTenantId } = useAuth();
  const { close } = useSidebar();

  // Le groupe est actif si on est sur sa page ou une sous-page
  const isGroupActive = pathname === item.href || pathname.startsWith(item.href + "/");

  // État d'expansion locale (toggle manuel par l'utilisateur)
  const [isExpanded, setIsExpanded] = useState(isGroupActive);

  // Sync automatique : si on navigue vers une sous-page, ouvrir le groupe
  useEffect(() => {
    if (isGroupActive) setIsExpanded(true);
  }, [isGroupActive]);

  if (item.roles && user && !item.roles.includes(user.role)) return null;
  if (item.fiscal || item.regles) {
    const tenant = user?.tenants.find((t) => t.id === currentTenantId) ?? user?.tenants[0];
    const pays = tenant?.pays || "TG";
    if (item.fiscal && !calculsFiscauxAutorises(pays)) return null;
    if (item.regles && !reglesFiscalesConsultables(pays)) return null;
  }

  const Icon = item.icon;
  const hasChildren = !!item.children && item.children.length > 0;

  const handleClick = (e: React.MouseEvent) => {
    if (hasChildren) {
      // Toggle au lieu de naviguer — empêche la redirection
      e.preventDefault();
      setIsExpanded((prev) => !prev);
    } else if (typeof window !== "undefined" && window.innerWidth < 768) {
      close();
    }
  };

  return (
    <div>
      <button
        type="button"
        onClick={handleClick}
        aria-expanded={hasChildren ? isExpanded : undefined}
        className={cn(
          "w-full flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium transition-colors",
          isGroupActive
            ? "text-sidebar-foreground"
            : "text-sidebar-muted hover:bg-sidebar-accent/70 hover:text-sidebar-foreground"
        )}
      >
        <Icon className={cn("h-4 w-4 shrink-0", isGroupActive && "text-sidebar-primary")} />
        <span className="flex-1 text-left">{item.label}</span>
        {hasChildren && (
          <ChevronDown
            className={cn(
              "h-3.5 w-3.5 shrink-0 transition-transform",
              isExpanded ? "rotate-180" : "rotate-0"
            )}
          />
        )}
      </button>
      {hasChildren && isExpanded && (
        <div className="mt-0.5 mb-1 space-y-px">
          {item.children!.map((child) => (
            <NavLink key={child.href} item={child} depth={1} />
          ))}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Sélecteur de dossier (mode Cabinet — CABINET peut switcher de tenant)
// ---------------------------------------------------------------------------

function DossierSelector() {
  const { user, currentTenantId, switchTenant } = useAuth();
  const isCabinet = useHasRole("CABINET");
  const isAdmin = useHasRole("ADMIN_SYS") || user?.isSuperAdmin;
  
  // Une personne invitée peut avoir plusieurs dossiers quel que soit son rôle.
  if (!user?.tenants || user.tenants.length <= 1) return null;

  return (
    <div className="px-3 py-3 border-b border-sidebar-border">
      <div className="flex items-center justify-between mb-1">
        <p className="text-[10px] font-mono font-medium text-sidebar-muted uppercase tracking-wider">
          {isAdmin ? "Dossier sous audit" : isCabinet ? "Dossier client" : "Dossier"}
        </p>
        {(isCabinet || isAdmin) && <Link
          href="/cabinet/portefeuille"
          className="text-[10px] font-mono text-sidebar-primary hover:underline flex items-center gap-0.5"
          title="Ouvrir le hub portefeuille"
        >
          Hub <ExternalLink className="h-2.5 w-2.5" />
        </Link>}
      </div>
      <div className="relative">
        <select
          value={currentTenantId ?? ""}
          onChange={(e) => {
            if (e.target.value) switchTenant(e.target.value);
          }}
          className="w-full appearance-none rounded-md border border-sidebar-border bg-sidebar-accent pl-8 pr-7 py-1.5 text-xs font-medium text-sidebar-foreground hover:border-sidebar-muted/50 focus:outline-none focus:ring-1 focus:ring-sidebar-primary cursor-pointer truncate"
        >
          {user.tenants.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
        <Building2 className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-sidebar-muted" />
        <ChevronsUpDown className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-sidebar-muted" />
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Section de navigation Admin (visible uniquement pour les SuperAdmins)
// ---------------------------------------------------------------------------

const ADMIN_NAV: Array<{ label: string; href: string; icon: React.ComponentType<{ className?: string }> }> = [
  { label: "Gains de FiscLens",    href: "/dashboard",           icon: LayoutDashboard },
  { label: "Workspace FiscLens",   href: "/admin/workspace",     icon: BarChart3 },
  { label: "Paiements reçus",      href: "/admin/abonnements",   icon: CreditCard },
  { label: "Abonnés",              href: "/admin",               icon: ShieldCheck },
  { label: "Forfaits des clients", href: "/admin/tenants",       icon: Building2 },
  { label: "Comptes utilisateurs", href: "/admin/utilisateurs",  icon: Users },
  { label: "Fautes signalées",     href: "/admin/signalements",  icon: Flag },
  { label: "Journal d'activité",   href: "/admin/audit-logs",    icon: Activity },
  { label: "Bibliothèque fiscale", href: "/bibliotheque",        icon: BookOpen },
];

function AdminNavSection({ onClose }: { onClose: () => void }) {
  const pathname = usePathname();
  // Paiements T-Money déclarés par les clients et pas encore vérifiés.
  const [paiementsEnAttente, setPaiementsEnAttente] = useState(0);
  // Fautes signalées dans les textes de la bibliothèque et pas encore relues.
  const [fautes, setFautes] = useState(0);

  useEffect(() => {
    let actif = true;
    const lire = () => {
      api
        .get<{ enAttente: number }>("/admin/paiements?statut=EN_ATTENTE")
        .then((r) => actif && setPaiementsEnAttente(r.enAttente || 0))
        .catch(() => undefined);
      api
        .get<{ aTraiter: number }>("/admin/signalements?statut=A_TRAITER")
        .then((r) => actif && setFautes(r.aTraiter || 0))
        .catch(() => undefined);
    };
    lire();
    const minuterie = window.setInterval(lire, 60_000);
    return () => {
      actif = false;
      window.clearInterval(minuterie);
    };
  }, [pathname]);

  return (
    <div className="space-y-0.5">
      <p className="px-3 mb-1.5 text-[10px] font-mono font-semibold uppercase tracking-widest text-sidebar-primary flex items-center gap-1">
        <ShieldCheck className="h-2.5 w-2.5" />
        Administration de FiscLens
      </p>
      {ADMIN_NAV.map((item) => {
        // « /admin » est aussi le début des autres pages : il n'est actif que sur sa propre page.
        const isActive = pathname === item.href || (item.href !== "/admin" && pathname.startsWith(item.href + "/"));
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href as any}
            onClick={() => {
              if (typeof window !== "undefined" && window.innerWidth < 768) onClose();
            }}
            className={cn(
              "relative flex items-center gap-2.5 rounded-md px-3 py-2 text-[13px] font-medium transition-colors",
              isActive
                ? "nav-ledger-active"
                : "text-sidebar-muted hover:bg-sidebar-accent/70 hover:text-sidebar-foreground"
            )}
          >
            <Icon className="h-3.5 w-3.5 shrink-0" />
            {item.label}
            {item.href === "/admin/abonnements" && paiementsEnAttente > 0 && (
              <span
                className="ml-auto rounded-full bg-amber-500 px-1.5 text-[10px] font-bold leading-4 text-white"
                title="Paiements T-Money à vérifier"
              >
                {paiementsEnAttente}
              </span>
            )}
            {item.href === "/admin/signalements" && fautes > 0 && (
              <span className="ml-auto rounded-full bg-amber-500 px-1.5 text-[10px] font-bold leading-4 text-white" title="Fautes à vérifier">
                {fautes}
              </span>
            )}
          </Link>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Sidebar principale (Drawer sur mobile avec croix, fixe sur desktop)
// ---------------------------------------------------------------------------

export function Sidebar() {
  const { user, logout } = useAuth();
  const { isOpen, close, vueClient, setVueClient } = useSidebar();
  const proprietaire = estProprietaire(user);
  const espaceProprietaire = proprietaire && !vueClient;

  return (
    <>
      {/* Fond sombre transparent avec flou sur mobile quand le menu est ouvert */}
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm transition-opacity md:hidden animate-in fade-in"
          onClick={close}
          aria-hidden="true"
        />
      )}

      {/* Barre verticale (Drawer sur mobile, colonne fixe sur desktop) */}
      <aside
        className={cn(
          "sidebar-ledger flex h-screen w-72 md:w-60 shrink-0 flex-col transition-transform duration-300 ease-in-out",
          // Position fixe sur mobile avec z-index élevé, statique sur écran standard (>= md)
          "fixed inset-y-0 left-0 z-50 md:static md:translate-x-0",
          isOpen ? "translate-x-0 shadow-2xl" : "-translate-x-full"
        )}
      >
        {/* En-tête : Logo + Bouton Croix (Fermer) */}
        <div className="flex h-16 items-center justify-between px-4 border-b border-sidebar-border">
          <Link
            href="/"
            onClick={() => {
              if (typeof window !== "undefined" && window.innerWidth < 768) close();
            }}
            className="flex items-center gap-2.5 transition-opacity hover:opacity-90 group rounded-md p-1 -ml-1"
            title="Retour à l'accueil"
          >
            {/* Tampon circulaire */}
            <div className="stamp-circle shrink-0 text-sidebar-primary" style={{ width: 34, height: 34, fontSize: 14 }}>
              <span className="font-extrabold">F</span>
            </div>
            <div className="leading-none">
              <span className="font-hand text-[1.35rem] font-semibold text-sidebar-foreground">FiscLens</span>
              <span className="block mt-0.5 text-[9px] font-mono text-sidebar-muted tracking-[0.25em] uppercase">{espaceProprietaire ? "Administration" : "Togo · SYSCOHADA"}</span>
            </div>
          </Link>

          {/* Bouton croix pour fermer / réduire la barre verticale sur mobile */}
          <button
            onClick={close}
            aria-label="Fermer le menu"
            className="md:hidden flex h-8 w-8 items-center justify-center rounded-md border border-sidebar-border text-sidebar-foreground hover:bg-sidebar-accent active:scale-95 transition-all"
            title="Réduire la page verticale"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Sélecteur cabinet */}
        {!espaceProprietaire && <DossierSelector />}

        {/* Navigation */}
        <nav aria-label="Navigation principale" className="flex-1 overflow-y-auto px-2 py-3 space-y-0.5 [scrollbar-width:thin]">
          {espaceProprietaire ? (
            <AdminNavSection onClose={close} />
          ) : (
            NAV_ITEMS.map((item) =>
              item.children ? <NavSection key={item.href} item={item} /> : <NavLink key={item.href} item={item} />
            )
          )}
        </nav>

        {/* Pied de sidebar — utilisateur */}
        {user && (
          <div className="border-t border-sidebar-border px-3 py-3">
            <div className="flex items-center gap-2.5 mb-2">
              <div className="h-9 w-9 rounded-full flex items-center justify-center shrink-0 font-display font-semibold text-sm bg-sidebar-primary text-[hsl(var(--gold-foreground))]">
                {(user.name || user.email || "?").charAt(0).toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold truncate text-sidebar-foreground">{user.name}</p>
                <p className="text-[11px] font-mono uppercase tracking-wider text-sidebar-muted">{proprietaire ? "Propriétaire" : ROLE_SHORT[user.role] ?? user.role}</p>
              </div>
            </div>
            {proprietaire && (
              <button
                type="button"
                onClick={() => setVueClient(!vueClient)}
                className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-xs text-sidebar-muted hover:bg-sidebar-accent hover:text-sidebar-foreground transition-colors font-mono tracking-wide"
              >
                {vueClient ? <ShieldCheck className="h-3.5 w-3.5" /> : <ExternalLink className="h-3.5 w-3.5" />}
                {vueClient ? "Retour administration" : "Voir le menu client"}
              </button>
            )}
            <button
              onClick={() => {
                if (typeof window !== "undefined" && window.innerWidth < 768) close();
                logout();
              }}
              className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-xs text-sidebar-muted hover:bg-sidebar-accent hover:text-sidebar-foreground transition-colors font-mono tracking-wide"
            >
              <LogOut className="h-3.5 w-3.5" />
              Déconnexion
            </button>
          </div>
        )}
      </aside>
    </>
  );
}

// ---------------------------------------------------------------------------
// Sélecteur de thème clair/sombre
// ---------------------------------------------------------------------------

function ThemeToggle() {
  const { theme, toggleTheme } = useAppTheme();
  const isDark = theme !== "light";

  return (
    <button
      onClick={toggleTheme}
      aria-label={isDark ? "Passer au thème clair" : "Passer au thème sombre"}
      title={isDark ? "Passer au thème clair" : "Passer au thème sombre"}
      className="flex h-9 w-9 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
    >
      {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
    </button>
  );
}

// ---------------------------------------------------------------------------
// Topbar (avec barre de trois lignes / Hamburger sur mobile)
// ---------------------------------------------------------------------------

/** Retrouve la rubrique et la page courantes à partir de la navigation. */
function useBreadcrumb(): { section?: string; page?: string } {
  const pathname = usePathname();
  const { user } = useAuth();
  let best: { section?: string; page?: string; len: number } = { len: 0 };
  const consider = (href: string, page: string, section?: string) => {
    const path = href.split("?")[0];
    if ((pathname === path || pathname.startsWith(path + "/")) && path.length > best.len) {
      best = { section, page, len: path.length };
    }
  };
  // À longueur égale le premier gagne : « /dashboard » est la page des gains pour le propriétaire.
  if (estProprietaire(user)) ADMIN_NAV.forEach((a) => consider(a.href, a.label, "Administration de FiscLens"));
  for (const item of NAV_ITEMS) {
    consider(item.href, item.label);
    item.children?.forEach((c) => consider(c.href, c.label, item.label));
  }
  return best;
}

export function Topbar({ title }: { title?: string }) {
  const { user, expertMode, toggleExpertMode } = useAuth();
  const { toggle, vueClient } = useSidebar();
  const crumb = useBreadcrumb();
  const pageTitle = title ?? crumb.page;

  return (
    <header className="flex h-16 items-center justify-between gap-3 px-3 sm:px-6 shrink-0 border-b border-border bg-card/80 backdrop-blur supports-[backdrop-filter]:bg-card/70">
      <div className="flex items-center gap-3 min-w-0">
        {/* Bouton menu — visible sur mobile */}
        <button
          onClick={toggle}
          aria-label="Ouvrir le menu de navigation"
          className="md:hidden flex h-9 w-9 items-center justify-center rounded-md border border-border bg-card text-foreground shadow-sm hover:bg-accent active:scale-95 transition-all shrink-0"
          title="Ouvrir le menu"
        >
          <Menu className="h-5 w-5" />
        </button>

        {/* Fil d'Ariane : rubrique › page */}
        <nav aria-label="Fil d'Ariane" className="min-w-0">
          {crumb.section && (
            <p className="eyebrow truncate leading-none mb-1">{crumb.section}</p>
          )}
          {pageTitle && (
            <h1 className="font-display text-lg font-semibold leading-tight text-foreground truncate">
              {pageTitle}
            </h1>
          )}
        </nav>
      </div>

      <div className="flex items-center gap-1 sm:gap-2 shrink-0">
        {/* Statut réseau */}
        <NetworkStatus />

        {/* Toggle mode expert (cabinet) */}
        {user?.role === "CABINET" && (
          <button
            onClick={toggleExpertMode}
            className={cn(
              "hidden sm:inline-flex rounded-full border px-3 py-1 text-xs font-medium transition-colors",
              expertMode
                ? "border-info/30 bg-info/10 text-info"
                : "border-border bg-muted text-muted-foreground hover:bg-accent"
            )}
          >
            {expertMode ? "Mode expert" : "Mode simple"}
          </button>
        )}

        {/* Calendrier des échéances fiscales (sans objet pour le propriétaire) */}
        {(!estProprietaire(user) || vueClient) && (
          <Link
            href="/calendrier"
            className="flex h-9 w-9 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
            title="Calendrier des échéances"
            aria-label="Calendrier des échéances"
          >
            <CalendarDays className="h-4 w-4" />
          </Link>
        )}

        {/* Sélecteur Papier / Encre */}
        <ThemeToggle />
      </div>
    </header>
  );
}
