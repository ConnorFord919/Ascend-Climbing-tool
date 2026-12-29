import { expect, it, vi } from "vitest";
import { httpError } from "../test/httpError";
import { apiClient } from "./apiClient";
import * as betaMapService from "./betaMapService";

vi.mock("./apiClient", () => ({ apiClient: { get: vi.fn(), put: vi.fn() } }));

it("calls the matching route for each action", async () => {
  vi.mocked(apiClient.get).mockResolvedValue({ data: {} });
  vi.mocked(apiClient.put).mockResolvedValue({ data: {} });
  const drawing = { revision: 3, nodes: [] };
  const text = { title: "Start", notes: "", textRevision: 1 };

  await betaMapService.getBetaMap(1, null);
  await betaMapService.getBetaMap(1, 5);
  await betaMapService.saveBetaMap(1, drawing);
  await betaMapService.saveNodeText(1, "a", text);

  expect(vi.mocked(apiClient.get).mock.calls).toEqual([
    ["/climbs/1/beta-map", { params: {} }],
    ["/climbs/1/beta-map", { params: { sessionId: 5 } }],
  ]);
  expect(vi.mocked(apiClient.put).mock.calls).toEqual([
    ["/climbs/1/beta-map", drawing],
    ["/climbs/1/beta-map/nodes/a", text],
  ]);
});

it("passes on the status of a conflict", async () => {
  vi.mocked(apiClient.put).mockRejectedValue(httpError(409, { detail: "Changed somewhere else." }));

  await expect(betaMapService.saveBetaMap(1, { revision: 3, nodes: [] })).rejects.toMatchObject({
    message: "Changed somewhere else.",
    status: 409,
  });
});
