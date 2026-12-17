import { describe, expect, it, vi } from "vitest";
import { httpError } from "../test/httpError";
import { apiClient } from "./apiClient";
import { login } from "./authService";

vi.mock("./apiClient", () => ({ apiClient: { get: vi.fn(), post: vi.fn() } }));

const request = { username: "alice", password: "password123" };

describe("authService.login", () => {
  it("posts the credentials and returns the response body", async () => {
    const body = { id: 1, username: "alice", token: "jwt" };
    vi.mocked(apiClient.post).mockResolvedValue({ data: body });

    await expect(login(request)).resolves.toEqual(body);
    expect(apiClient.post).toHaveBeenCalledWith("/auth/login", request);
  });

  it("re-throws a failed call as an Error with the server's message", async () => {
    vi.mocked(apiClient.post).mockRejectedValue(httpError(401, { detail: "Invalid username or password." }));

    await expect(login(request)).rejects.toThrow("Invalid username or password.");
  });
});
