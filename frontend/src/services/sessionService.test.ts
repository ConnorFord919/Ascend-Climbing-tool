import { beforeEach, describe, expect, it, vi } from "vitest";
import { httpError } from "../test/httpError";
import type { SaveSessionRequest } from "../types/session";
import { apiClient } from "./apiClient";
import * as sessionService from "./sessionService";

vi.mock("./apiClient", () => ({
  apiClient: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
}));

describe("sessionService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    for (const method of [apiClient.get, apiClient.post, apiClient.put, apiClient.delete]) {
      vi.mocked(method).mockResolvedValue({ data: {} });
    }
  });

  it("calls the matching route for each action", async () => {
    const details: SaveSessionRequest = {
      date: "2026-12-23",
      title: null,
      locationId: null,
      rating: 4,
      durationMinutes: 90,
      startTime: "12:00",
      temperature: "cold",
      humidity: "dry",
      friction: null,
    };
    const result = { attempts: 1, sent: true, highPoint: null };
    const note = { sessionClimbId: null, text: "x" };

    await sessionService.getSessions();
    await sessionService.getSession(5);
    await sessionService.createSession(details);
    await sessionService.addSessionClimb(5, { climbId: 1 });
    await sessionService.createBlock(5, note);
    await sessionService.updateSession(5, details);
    await sessionService.updateSessionClimb(10, result);
    await sessionService.updateBlock(1, note);
    await sessionService.deleteSession(5);
    await sessionService.removeSessionClimb(10);
    await sessionService.deleteBlock(1);

    expect(vi.mocked(apiClient.get).mock.calls).toEqual([["/sessions"], ["/sessions/5"]]);
    expect(vi.mocked(apiClient.post).mock.calls).toEqual([
      ["/sessions", details],
      ["/sessions/5/climbs", { climbId: 1 }],
      ["/sessions/5/blocks", note],
    ]);
    expect(vi.mocked(apiClient.put).mock.calls).toEqual([
      ["/sessions/5", details],
      ["/session-climbs/10", result],
      ["/blocks/1", note],
    ]);
    expect(vi.mocked(apiClient.delete).mock.calls).toEqual([["/sessions/5"], ["/session-climbs/10"], ["/blocks/1"]]);
  });

  it("re-throws a failure as an Error with the server's message", async () => {
    vi.mocked(apiClient.get).mockRejectedValue(httpError(404, { detail: "Session not found." }));

    await expect(sessionService.getSession(5)).rejects.toThrow("Session not found.");
  });
});
