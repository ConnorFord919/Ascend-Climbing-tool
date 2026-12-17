import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import * as authService from "../services/authService";
import { clearStoredToken, getStoredToken, setStoredToken } from "../services/tokenStorage";
import type { LoginRequest, User } from "../types/auth";

export interface AuthContextValue {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  // True while a token found in storage is being re-validated on app load.
  isLoading: boolean;
  login: (request: LoginRequest) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(() => getStoredToken() !== null);

  // A stored token is never trusted blindly: ask the backend who it belongs to.
  // Any failure (expired, invalid, or /me unreachable) purges it: fail closed.
  useEffect(() => {
    const storedToken = getStoredToken();
    if (storedToken === null) {
      return;
    }

    let cancelled = false;
    authService
      .getCurrentUser()
      .then((currentUser) => {
        if (!cancelled) {
          setUser(currentUser);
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
  }, []);

  // Pure JWT has no server session, so logging out is discarding the token.
  const logout = useCallback(() => {
    clearStoredToken();
    setToken(null);
    setUser(null);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({ user, token, isAuthenticated: user !== null, isLoading, login, logout }),
    [user, token, isLoading, login, logout],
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
