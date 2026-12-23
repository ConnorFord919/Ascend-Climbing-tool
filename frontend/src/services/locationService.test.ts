import { describe, expect, it, vi } from "vitest";
import { httpError } from "../test/httpError";
import { apiClient } from "./apiClient";
import { addLocation, getLocations, renameLocation } from "./locationService";

vi.mock("./apiClient", () => ({ apiClient: { get: vi.fn(), post: vi.fn(), put: vi.fn() } }));

describe("locationService", () => {
  it("loads the user's locations", async () => {
    vi.mocked(apiClient.get).mockResolvedValue({ data: [{ id: 1, name: "Castle Hill" }] });

    await expect(getLocations()).resolves.toEqual([{ id: 1, name: "Castle Hill" }]);
    expect(apiClient.get).toHaveBeenCalledWith("/locations");
  });

  it("posts a new location, or throws the server's message", async () => {
    vi.mocked(apiClient.post).mockResolvedValueOnce({ data: { id: 2, name: "Gym" } });
    await expect(addLocation("Gym")).resolves.toEqual({ id: 2, name: "Gym" });
    expect(apiClient.post).toHaveBeenCalledWith("/locations", { name: "Gym" });

    vi.mocked(apiClient.post).mockRejectedValueOnce(httpError(400, { errors: { Name: ["Too long."] } }));
    await expect(addLocation("Gym")).rejects.toThrow("Too long.");
  });

  it("renames a location, or throws the server's message", async () => {
    vi.mocked(apiClient.put).mockResolvedValueOnce({ data: { id: 2, name: "Gym" } });
    await expect(renameLocation(2, "Gym")).resolves.toEqual({ id: 2, name: "Gym" });
    expect(apiClient.put).toHaveBeenCalledWith("/locations/2", { name: "Gym" });

    vi.mocked(apiClient.put).mockRejectedValueOnce(httpError(409, { detail: "Name taken." }));
    await expect(renameLocation(2, "Gym")).rejects.toThrow("Name taken.");
  });
});
