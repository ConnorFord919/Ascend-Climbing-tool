import { describe, expect, it, vi } from "vitest";
import { testAccount } from "../test/account";
import { httpError } from "../test/httpError";
import { getAccount, updateIdentity, updatePreferences, updateProfile } from "./accountService";
import { apiClient } from "./apiClient";

vi.mock("./apiClient", () => ({ apiClient: { get: vi.fn(), put: vi.fn() } }));

describe("accountService", () => {
  it("loads the account from /account/me", async () => {
    vi.mocked(apiClient.get).mockResolvedValue({ data: testAccount() });

    await expect(getAccount()).resolves.toEqual(testAccount());
    expect(apiClient.get).toHaveBeenCalledWith("/account/me");
  });

  it("puts each section to its own route", async () => {
    const { identity, profile, preferences } = testAccount();
    vi.mocked(apiClient.put).mockResolvedValue({ data: {} });

    await updateIdentity(identity);
    await updateProfile(profile);
    await updatePreferences(preferences);

    expect(vi.mocked(apiClient.put).mock.calls).toEqual([
      ["/account/identity", identity],
      ["/account/profile", profile],
      ["/account/preferences", preferences],
    ]);
  });

  it("re-throws a failed save as an Error with the server's message", async () => {
    vi.mocked(apiClient.put).mockRejectedValue(httpError(409, { detail: "Username is already taken." }));

    await expect(updateIdentity({ username: "bob", email: "a@example.com" })).rejects.toThrow("Username is already taken.");
  });
});
