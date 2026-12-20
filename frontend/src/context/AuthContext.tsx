import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import * as accountService from "../services/accountService";
import { setSessionExpiredHandler } from "../services/apiClient";
import * as authService from "../services/authService";
import { clearStoredToken, getStoredToken, setStoredToken } from "../services/tokenStorage";
import type { LoginRequest, User } from "../types/auth";

export interface AuthContextValue {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  // True while a token found in storage is being re-validated on app load.
  isLoading: boolean;
  // True after the server rejected the session, until the next login or logout.
  isSessionExpired: boolean;
  login: (request: LoginRequest) => Promise<void>;
  logout: () => void;
  // Call after the user changes their own details, so the whole app shows the new ones.
  updateUser: (user: User) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(() => getStoredToken() !== null);
  const [isSessionExpired, setIsSessionExpired] = useState(false);

  // A stored token is never trusted blindly: ask the backend who it belongs to.
  // Any failure (expired, invalid, or /me unreachable) purges it: fail closed.
  useEffect(() => {
    const storedToken = getStoredToken();
    if (storedToken === null) {
      return;
    }

    let cancelled = false;
    accountService
      .getAccount()
      .then(({ identity }) => {
        if (!cancelled) {
          setUser({ id: identity.id, username: identity.username });
          setToken(storedToken);
        }
      })
      .catch(() => {
        if (!cancelled) {
          clearStoredToken();
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoading(false);
        }
      });

    // StrictMode runs effects twice in dev; ignore the first run's late result.
    return () => {
      cancelled = true;
    };
  }, []);

  const login = useCallback(async (request: LoginRequest) => {
    const response = await authService.login(request);

    // Persist first so the interceptor can attach it to the very next request.
    setStoredToken(response.token);
    setToken(response.token);
    setUser({ id: response.id, username: response.username });
    setIsSessionExpired(false);
  }, []);

  // Pure JWT has no server session, so logging out is discarding the token.
  const logout = useCallback(() => {
    clearStoredToken();
    setToken(null);
    setUser(null);
    setIsSessionExpired(false);
  }, []);

  // Tokens expire while the app is open, so any API call can find the session over.
  useEffect(() => {
    setSessionExpiredHandler(() => {
      logout();
      setIsSessionExpired(true);
    });
    return () => setSessionExpiredHandler(null);
  }, [logout]);

  // Ignored when signed out, so a save that finishes after logout can't sign the user back in.
  const updateUser = useCallback((updated: User) => {
    setUser((current) => (current === null ? null : updated));
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({ user, token, isAuthenticated: user !== null, isLoading, isSessionExpired, login, logout, updateUser }),
    [user, token, isLoading, isSessionExpired, login, logout, updateUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// Bundled with the provider by convention (see CLAUDE.md).
// eslint-disable-next-line react/only-export-components
export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (context === null) {
    throw new Error("useAuth must be used inside <AuthProvider>.");
  }
  return context;
}
