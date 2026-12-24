import { describe, expect, it, vi } from "vitest";
import { httpError } from "../test/httpError";
import { apiClient } from "./apiClient";
import { login, logout } from "./authService";

vi.mock("./apiClient", () => ({ apiClient: { get: vi.fn(), post: vi.fn() } }));

const request = { login: "alice", password: "password123" };

describe("authService", () => {
  it("login posts the credentials and returns the response body", async () => {
    const body = { id: 1, username: "alice" };
    vi.mocked(apiClient.post).mockResolvedValue({ data: body });

    await expect(login(request)).resolves.toEqual(body);
    expect(apiClient.post).toHaveBeenCalledWith("/auth/login", request);
  });

  it("re-throws a failed call as an Error with the server's message", async () => {
    vi.mocked(apiClient.post).mockRejectedValue(httpError(401, { detail: "Incorrect password." }));

    await expect(login(request)).rejects.toThrow("Incorrect password.");
  });

  it("logout asks the server, which is all that can remove the cookie", async () => {
    vi.mocked(apiClient.post).mockResolvedValue({ data: null });

    await logout();

    expect(apiClient.post).toHaveBeenLastCalledWith("/auth/logout");
  });
});
