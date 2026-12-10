import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

import { authService } from "../services/auth";
import type { LoginInput } from "../schemas/auth";
import type { Role, User } from "../types/api";
import { AUTH_LOGOUT_EVENT, tokenStorage } from "../utils/tokenStorage";

interface AuthState {
  user: User | null;
  /** true while we are checking a saved token on first load */
  loading: boolean;
  login: (input: LoginInput) => Promise<User>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  setUser: (user: User) => void;
}

const AuthContext = createContext<AuthState | null>(null);

/** Where each role lands after login. */
export const homeFor = (role: Role) => (role === "STUDENT" ? "/" : role === "CANTEEN_ADMIN" ? "/admin" : "/super");

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(() => !!tokenStorage.getAccess());

  // Restore the session from the real backend (never trust a locally stored role).
  useEffect(() => {
    if (!tokenStorage.getAccess()) return;
    let cancelled = false;
    authService
      .me()
      .then((u) => !cancelled && setUser(u))
      .catch(() => tokenStorage.clear())
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, []);

  // The Axios interceptor fires this when a token refresh fails.
  useEffect(() => {
    const onForcedLogout = () => setUser(null);
    window.addEventListener(AUTH_LOGOUT_EVENT, onForcedLogout);
    return () => window.removeEventListener(AUTH_LOGOUT_EVENT, onForcedLogout);
  }, []);

  const login = useCallback(async (input: LoginInput) => {
    const u = await authService.login(input);
    setUser(u);
    return u;
  }, []);

  const logout = useCallback(async () => {
    try {
      await authService.logout();
    } catch {
      /* token is cleared in `finally` even if the server call fails */
    }
    localStorage.removeItem("jntua_cart");
    setUser(null);
  }, []);

  const refreshUser = useCallback(async () => setUser(await authService.me()), []);

  const value = useMemo(() => ({ user, loading, login, logout, refreshUser, setUser }), [user, loading, login, logout, refreshUser]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
