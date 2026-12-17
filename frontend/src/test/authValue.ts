import { vi } from "vitest";
import type { AuthContextValue } from "../context/AuthContext";

// A complete useAuth() value for tests that mock the context; override what matters.
export function authValue(overrides: Partial<AuthContextValue> = {}): AuthContextValue {
  return {
    user: null,
    token: null,
    isAuthenticated: false,
    isLoading: false,
    login: vi.fn(),
    logout: vi.fn(),
    ...overrides,
  };
}
