import type { AxiosAdapter, InternalAxiosRequestConfig } from "axios";
import { afterEach, describe, expect, it, vi } from "vitest";
import { httpError } from "../test/httpError";
import { apiClient, setUnauthorizedHandler } from "./apiClient";

describe("apiClient", () => {
  afterEach(() => setUnauthorizedHandler(null));

  it("lets the browser send the login cookie", async () => {
    let sent: InternalAxiosRequestConfig | undefined;
    const adapter: AxiosAdapter = async (config) => {
      sent = config;
      return { data: null, status: 200, statusText: "OK", headers: {}, config };
    };

    await apiClient.get("/anything", { adapter });

    expect(sent!.withCredentials).toBe(true);
  });

  // The server answers with `status`; returns how often that was reported as unauthorized.
  async function reports(url: string, status: number): Promise<number> {
    const handler = vi.fn();
    setUnauthorizedHandler(handler);
    const adapter: AxiosAdapter = async (config) => {
      const error = httpError(status, null);
      error.config = config;
      throw error;
    };
    await expect(apiClient.get(url, { adapter })).rejects.toThrow();
    return handler.mock.calls.length;
  }

  it("reports a 401, but not a failed login or another error", async () => {
    expect(await reports("/climbs", 401)).toBe(1);
    expect(await reports("/auth/login", 401)).toBe(0);
    expect(await reports("/account/profile", 400)).toBe(0);
  });
});
