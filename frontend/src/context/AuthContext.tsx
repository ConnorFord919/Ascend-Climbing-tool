import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import * as accountService from "../services/accountService";
import { setUnauthorizedHandler } from "../services/apiClient";
import { ApiError } from "../services/apiError";
import * as authService from "../services/authService";
import type { LoginRequest, RegisterRequest, User } from "../types/auth";

export interface AuthContextValue {
  user: User | null;
  isAuthenticated: boolean;
  // True while the server is being asked who is signed in, on app load or on a retry.
  // On a retry, loadError is still set.
  isLoading: boolean;
  // Why that failed, when it wasn't a clear "nobody". The user may well be signed in.
  loadError: string | null;
  retryLoad: () => void;
  // True after the server ended the session, until the next login or logout.
  isSessionExpired: boolean;
  register: (request: RegisterRequest) => Promise<void>;
  login: (request: LoginRequest) => Promise<void>;
  // Both throw, and leave the user signed in, if the server can't be reached: only it can
  // remove the login cookie.
  logout: () => Promise<void>;
  logoutEverywhere: () => Promise<void>;
  // Call after the user changes their own details, so the whole app shows the new ones.
  updateUser: (user: User) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isSessionExpired, setIsSessionExpired] = useState(false);

  const isSignedIn = useRef(false);
  // Goes up with every login and logout, so an older check that finishes later is ignored.
  const sessionNumber = useRef(0);
  const runningCheck = useRef<Promise<void> | null>(null);

  const signIn = useCallback((signedIn: User) => {
    sessionNumber.current += 1;
    isSignedIn.current = true;
    setUser(signedIn);
    setLoadError(null);
    setIsLoading(false); // a check still running no longer matters
    setIsSessionExpired(false);
  }, []);

  const signOut = useCallback((isExpired: boolean) => {
    sessionNumber.current += 1;
    isSignedIn.current = false;
    setUser(null);
    setLoadError(null);
    setIsLoading(false); // a check still running no longer matters
    setIsSessionExpired(isExpired);
  }, []);

  // The cookie can't be read here, so ask the server who it belongs to. Only its 401 signs
  // the user out: any other failure says nothing about whether they are signed in.
  const checkSession = useCallback((): Promise<void> => {
    // One at a time. This also stops the check's own 401 from starting another.
    if (runningCheck.current) {
      return runningCheck.current;
    }

    async function check(number: number) {
      try {
        const { identity } = await accountService.getAccount();
        if (number === sessionNumber.current) {
          signIn({ id: identity.id, username: identity.username });
        }
      } catch (error) {
        if (number !== sessionNumber.current) {
          return;
        }
        if (error instanceof ApiError && error.status === 401) {
          signOut(isSignedIn.current);
        } else if (!isSignedIn.current) {
          setLoadError(error instanceof Error ? error.message : "Could not check whether you are logged in.");
        }
      } finally {
        runningCheck.current = null;
        setIsLoading(false);
      }
    }

    runningCheck.current = check(sessionNumber.current);
    return runningCheck.current;
  }, [signIn, signOut]);

  useEffect(() => {
    void checkSession();
  }, [checkSession]);

  // A session can end while the app is open, so any API call can be the one to find out.
  useEffect(() => {
    setUnauthorizedHandler(() => {
      if (isSignedIn.current) {
        void checkSession();
      }
    });
    return () => setUnauthorizedHandler(null);
  }, [checkSession]);

  // The error stays until there is an answer, so the page can stay too.
  const retryLoad = useCallback(() => {
    setIsLoading(true);
    void checkSession();
  }, [checkSession]);

  const register = useCallback(
    async (request: RegisterRequest) => signIn(await authService.register(request)),
    [signIn],
  );

  const login = useCallback(async (request: LoginRequest) => signIn(await authService.login(request)), [signIn]);

  const logout = useCallback(async () => {
    await authService.logout();
    signOut(false);
  }, [signOut]);

  const logoutEverywhere = useCallback(async () => {
    await accountService.logoutEverywhere();
    signOut(false);
  }, [signOut]);

  // Ignored when signed out, so a save that finishes after logout can't sign the user back in.
  const updateUser = useCallback((updated: User) => {
    setUser((current) => (current === null ? null : updated));
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isAuthenticated: user !== null,
      isLoading,
      loadError,
      retryLoad,
      isSessionExpired,
      register,
      login,
      logout,
      logoutEverywhere,
      updateUser,
    }),
    [user, isLoading, loadError, retryLoad, isSessionExpired, register, login, logout, logoutEverywhere, updateUser],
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
