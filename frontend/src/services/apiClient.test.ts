import type { AxiosAdapter, InternalAxiosRequestConfig } from "axios";
import { describe, expect, it } from "vitest";
import { apiClient } from "./apiClient";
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
