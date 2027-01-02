import { expect, it, vi } from "vitest";
import { httpError } from "../test/httpError";
import { apiClient } from "./apiClient";
import * as betaMapService from "./betaMapService";

vi.mock("./apiClient", () => ({ apiClient: { get: vi.fn(), put: vi.fn(), delete: vi.fn() } }));

it("calls the matching route for each action", async () => {
  vi.mocked(apiClient.get).mockResolvedValue({ data: {} });
  vi.mocked(apiClient.put).mockResolvedValue({ data: {} });
  vi.mocked(apiClient.delete).mockResolvedValue({ data: {} });
  const drawing = { revision: 3, nodes: [] };
  const text = { title: "Start", notes: "", textRevision: 1 };

  await betaMapService.getBetaMap(1, null);
  await betaMapService.getBetaMap(1, 5);
  await betaMapService.saveBetaMap(1, null, drawing);
  await betaMapService.saveBetaMap(1, 5, drawing);
  await betaMapService.saveNodeText(1, 5, "a", text);
  await betaMapService.deleteNodePhoto(1, 5, "a", 9);

  const inSession = { params: { sessionId: 5 } };
  expect(vi.mocked(apiClient.get).mock.calls).toEqual([
    ["/climbs/1/beta-map", { params: {} }],
    ["/climbs/1/beta-map", inSession],
  ]);
  expect(vi.mocked(apiClient.put).mock.calls).toEqual([
    ["/climbs/1/beta-map", drawing, { params: {} }],
    ["/climbs/1/beta-map", drawing, inSession],
    ["/climbs/1/beta-map/nodes/a", text, inSession],
  ]);
  expect(apiClient.delete).toHaveBeenCalledWith("/climbs/1/beta-map/nodes/a/photos/9", inSession);
});

it("passes on the status of a conflict", async () => {
  vi.mocked(apiClient.put).mockRejectedValue(httpError(409, { detail: "Changed somewhere else." }));

  await expect(betaMapService.saveBetaMap(1, 5, { revision: 3, nodes: [] })).rejects.toMatchObject({
    message: "Changed somewhere else.",
    status: 409,
  });
});
