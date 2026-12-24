"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { api, ApiException } from "@/lib/api-client";
import { suiteEchecSession } from "@/lib/session-etat";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type Role = "GERANT" | "COMPTABLE" | "LECTURE" | "CABINET" | "ADMIN_SYS";

export type SubscriptionPlan = "STARTER" | "PRO" | "PREMIUM";

export type TenantSummary = {
  id: string;
  name: string;
  regime: string;
  /** NORMAL, SMT ou SYCEBNL ; absent avec une ancienne session. */
  systemeComptable?: string;
  pays?: string;
  exerciceOuvert: boolean;
  plan: SubscriptionPlan;
};

export type SessionUser = {
  userId: string;
  email: string;
  name: string;
  role: Role;
  isSuperAdmin?: boolean;
  tenantIds: string[];
  tenants: TenantSummary[];
  require2fa: boolean;
  /** A_CONFIGURER : la 2FA est obligatoire pour ce compte mais pas encore en place. */
  doubleAuth?: "ACTIVE" | "A_CONFIGURER" | "INACTIVE";
};

type AuthState = {
  user: SessionUser | null;
  currentTenantId: string | null;
  expertMode: boolean;
  isLoading: boolean;
  /** Le compte n'a pas pu être chargé (panne passagère) : la session n'est pas terminée. */
  erreurSession: boolean;
};

type AuthActions = {
  login: (token: string, tenantId: string) => Promise<void>;
  logout: () => void;
  switchTenant: (tenantId: string) => void;
  toggleExpertMode: () => void;
  refreshSession: () => Promise<void>;
};

type AuthContextValue = AuthState & AuthActions;

const statutDe = (err: unknown) => (err instanceof ApiException ? err.status : undefined);

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AuthState>({
    user: null,
    currentTenantId: null,
    expertMode: false,
    isLoading: true,
    erreurSession: false,
  });

  const refreshSession = useCallback(async () => {
    const token = localStorage.getItem("fl_token");

    if (!token) {
      setState((s) => ({ ...s, user: null, currentTenantId: null, isLoading: false, erreurSession: false }));
      return;
    }

    // Au premier chargement ou après une panne : on affiche l'attente.
    setState((s) => (s.user ? s : { ...s, isLoading: true, erreurSession: false }));

    try {
      const user = await api.get<SessionUser>("/api/v1/auth/me").catch((err) => {
        const suite = suiteEchecSession(statutDe(err), !!localStorage.getItem("fl_tenant_id"));
        if (suite !== "OUBLIER_DOSSIER") throw err;
        localStorage.removeItem("fl_tenant_id");
        return api.get<SessionUser>("/api/v1/auth/me");
      });

      const storedTenant = localStorage.getItem("fl_tenant_id");
      const tenantId =
        storedTenant && user.tenantIds.includes(storedTenant)
          ? storedTenant
          : user.tenantIds[0] ?? null;

      if (tenantId) {
        localStorage.setItem("fl_tenant_id", tenantId);
      }

      setState((s) => ({ ...s, user, currentTenantId: tenantId, isLoading: false, erreurSession: false }));
    } catch (err) {
      // Une panne passagère ne doit pas déconnecter : on garde la session et on propose de réessayer.
      if (suiteEchecSession(statutDe(err), false) === "REESSAYER") {
        setState((s) => ({ ...s, isLoading: false, erreurSession: !s.user }));
        return;
      }

      localStorage.removeItem("fl_token");
      localStorage.removeItem("fl_tenant_id");
      
      document.cookie = "fl_token=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax";
      document.cookie = "fl_tenant_id=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax";

      setState((s) => ({ ...s, user: null, currentTenantId: null, isLoading: false, erreurSession: false }));
    }
  }, []);

  useEffect(() => {
    void refreshSession();
    const stored = localStorage.getItem("fl_expert_mode");
    if (stored === "true") {
      setState((s) => ({ ...s, expertMode: true }));
    }
  }, [refreshSession]);

  const login = useCallback(
    async (token: string, tenantId: string) => {
      localStorage.setItem("fl_token", token);
      localStorage.setItem("fl_tenant_id", tenantId);

      const expires = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toUTCString();
      document.cookie = `fl_token=${token}; path=/; expires=${expires}; SameSite=Lax`;
      document.cookie = `fl_tenant_id=${tenantId}; path=/; expires=${expires}; SameSite=Lax`;

      await refreshSession();
    },
    [refreshSession]
  );

  const logout = useCallback(() => {
    localStorage.removeItem("fl_token");
    localStorage.removeItem("fl_tenant_id");
    localStorage.removeItem("fl_expert_mode");

    document.cookie = "fl_token=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax";
    document.cookie = "fl_tenant_id=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax";

    setState({ user: null, currentTenantId: null, expertMode: false, isLoading: false, erreurSession: false });
  }, []);

  const switchTenant = useCallback((tenantId: string) => {
    localStorage.setItem("fl_tenant_id", tenantId);
    
    const token = localStorage.getItem("fl_token");
    const expires = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toUTCString();
    if (token) {
        document.cookie = `fl_token=${token}; path=/; expires=${expires}; SameSite=Lax`;
    }
    document.cookie = `fl_tenant_id=${tenantId}; path=/; expires=${expires}; SameSite=Lax`;

    setState((s) => ({ ...s, currentTenantId: tenantId }));
    // Le rôle dépend du dossier ouvert.
    void refreshSession();
  }, [refreshSession]);

  const toggleExpertMode = useCallback(() => {
    setState((s) => {
      const next = !s.expertMode;
      localStorage.setItem("fl_expert_mode", String(next));
      return { ...s, expertMode: next };
    });
  }, []);

  return (
    <AuthContext.Provider
      value={{ ...state, login, logout, switchTenant, toggleExpertMode, refreshSession }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}

export function useHasRole(...roles: Role[]): boolean {
  const { user } = useAuth();
  if (!user) return false;
  return roles.includes(user.role);
}