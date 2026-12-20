import { vi } from "vitest";
import type { AuthContextValue } from "../context/AuthContext";

// A complete useAuth() value for tests that mock the context; override what matters.
export function authValue(overrides: Partial<AuthContextValue> = {}): AuthContextValue {
  return {
    user: null,
    token: null,
    isAuthenticated: false,
    isLoading: false,
    isSessionExpired: false,
    login: vi.fn(),
    logout: vi.fn(),
    updateUser: vi.fn(),
    ...overrides,
  };
}
