import { expect, it, vi } from "vitest";
import { httpError } from "../test/httpError";
import { apiClient } from "./apiClient";
import * as highPointService from "./highPointService";

vi.mock("./apiClient", () => ({ apiClient: { put: vi.fn(), delete: vi.fn() } }));

it("calls the matching route for each action", async () => {
  vi.mocked(apiClient.put).mockResolvedValue({ data: {} });
  vi.mocked(apiClient.delete).mockResolvedValue({ data: {} });
  const mark = { nodeId: "a", currentNodeId: null, currentPhotoIds: [9], textRevision: 0 };
  const note = { note: "Last move", textRevision: 1 };

  await highPointService.markHighPoint(1, 5, mark);
  await highPointService.saveHighPointNote(1, 5, note);
  await highPointService.deleteHighPointPhoto(1, 5, 9);

  expect(vi.mocked(apiClient.put).mock.calls).toEqual([
    ["/climbs/1/sessions/5/high-point/node", mark],
    ["/climbs/1/sessions/5/high-point/note", note],
  ]);
  expect(apiClient.delete).toHaveBeenCalledWith("/climbs/1/sessions/5/high-point/photos/9");
});

it("passes on the status of a conflict", async () => {
  vi.mocked(apiClient.put).mockRejectedValue(httpError(409, { detail: "Changed somewhere else." }));

  await expect(highPointService.saveHighPointNote(1, 5, { note: "", textRevision: 0 })).rejects.toMatchObject({
    message: "Changed somewhere else.",
    status: 409,
  });
});
