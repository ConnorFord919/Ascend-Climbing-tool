import type { AxiosAdapter, InternalAxiosRequestConfig } from "axios";
import { afterEach, describe, expect, it, vi } from "vitest";
import { httpError } from "../test/httpError";
import { apiClient, setSessionExpiredHandler } from "./apiClient";
import { setStoredToken } from "./tokenStorage";

// Instead of hitting the network, capture the request exactly as it would be sent
// (i.e. after the request interceptor has run).
async function sendAndCapture(): Promise<InternalAxiosRequestConfig> {
  let captured: InternalAxiosRequestConfig | undefined;
  const adapter: AxiosAdapter = async (config) => {
    captured = config;
    return { data: null, status: 200, statusText: "OK", headers: {}, config };
  };
  await apiClient.get("/anything", { adapter });
  return captured!;
}

describe("apiClient request interceptor", () => {
  it("attaches the stored token as a Bearer Authorization header", async () => {
    setStoredToken("abc.def.ghi");

    const request = await sendAndCapture();

    expect(request.headers.get("Authorization")).toBe("Bearer abc.def.ghi");
  });

  it("sends no Authorization header when no token is stored", async () => {
    const request = await sendAndCapture();

    expect(request.headers.has("Authorization")).toBe(false);
  });
});

describe("apiClient session expiry", () => {
  afterEach(() => setSessionExpiredHandler(null));

  // The server answers with `status`; returns how often the session was reported expired.
  async function expiryReports(url: string, status: number): Promise<number> {
    const handler = vi.fn();
    setSessionExpiredHandler(handler);
    const adapter: AxiosAdapter = async (config) => {
      const error = httpError(status, null);
      error.config = config;
      throw error;
    };
    await expect(apiClient.get(url, { adapter })).rejects.toThrow();
    return handler.mock.calls.length;
  }

  it("reports a 401 for the stored token", async () => {
    setStoredToken("expired");
    expect(await expiryReports("/account/me", 401)).toBe(1);
  });

  it("ignores failed logins, other errors and calls made while signed out", async () => {
    expect(await expiryReports("/account/me", 401)).toBe(0);
    setStoredToken("valid");
    expect(await expiryReports("/auth/login", 401)).toBe(0);
    expect(await expiryReports("/account/profile", 400)).toBe(0);
  });
});
