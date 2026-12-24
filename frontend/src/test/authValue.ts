import { vi } from "vitest";
import type { AuthContextValue } from "../context/AuthContext";

// A complete useAuth() value for tests that mock the context; override what matters.
export function authValue(overrides: Partial<AuthContextValue> = {}): AuthContextValue {
  return {
    user: null,
    isAuthenticated: false,
    isLoading: false,
    loadError: null,
    retryLoad: vi.fn(),
    isSessionExpired: false,
    register: vi.fn(),
    login: vi.fn(),
    logout: vi.fn(),
    logoutEverywhere: vi.fn(),
    updateUser: vi.fn(),
    ...overrides,
  };
}
