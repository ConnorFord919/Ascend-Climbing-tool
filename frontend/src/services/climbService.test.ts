import { describe, expect, it, vi } from "vitest";
import { testClimb } from "../test/climb";
import { httpError } from "../test/httpError";
import { apiClient } from "./apiClient";
import {
  createClimb,
  deleteClimb,
  getClimbTimeline,
  getLogbook,
  getNonProjects,
  getProjects,
  getUnsentClimbs,
  makeProject,
  updateProjectStatus,
} from "./climbService";

vi.mock("./apiClient", () => ({ apiClient: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() } }));

const { id: _id, locationName: _locationName, projectStatus: _projectStatus, ...request } = testClimb();

describe("climbService", () => {
  it("asks only for projects", async () => {
    vi.mocked(apiClient.get).mockResolvedValue({ data: [testClimb()] });

    await expect(getProjects()).resolves.toEqual([testClimb()]);
    expect(apiClient.get).toHaveBeenCalledWith("/climbs", { params: { project: true } });
  });

  it("leaves out sent climbs, with or without the projects", async () => {
    vi.mocked(apiClient.get).mockResolvedValue({ data: [testClimb()] });

    await expect(getUnsentClimbs()).resolves.toEqual([testClimb()]);
    expect(apiClient.get).toHaveBeenLastCalledWith("/climbs", { params: { sent: false } });
    await expect(getNonProjects()).resolves.toEqual([testClimb()]);
    expect(apiClient.get).toHaveBeenLastCalledWith("/climbs", { params: { project: false, sent: false } });
  });

  it("makes a climb a project", async () => {
    vi.mocked(apiClient.put).mockResolvedValue({ data: testClimb() });

    await expect(makeProject(1)).resolves.toEqual(testClimb());
    expect(apiClient.put).toHaveBeenCalledWith("/climbs/1/project");
  });

  it("deletes a climb, passing on the server's reason if it refuses", async () => {
    vi.mocked(apiClient.delete).mockResolvedValueOnce({});
    await deleteClimb(1);
    expect(apiClient.delete).toHaveBeenCalledWith("/climbs/1");

    vi.mocked(apiClient.delete).mockRejectedValueOnce(httpError(409, { detail: "This climb is in a session." }));
    await expect(deleteClimb(1)).rejects.toThrow("This climb is in a session.");
  });

  it("loads the logbook", async () => {
    const entries = [{ climb: testClimb(), sentOn: "2026-12-20", flashed: true }];
    vi.mocked(apiClient.get).mockResolvedValue({ data: entries });

    await expect(getLogbook()).resolves.toEqual(entries);
    expect(apiClient.get).toHaveBeenCalledWith("/climbs/logbook");
  });

  it("loads a climb's timeline", async () => {
    vi.mocked(apiClient.get).mockResolvedValue({ data: { climb: testClimb(), entries: [] } });

    await expect(getClimbTimeline(1)).resolves.toEqual({ climb: testClimb(), entries: [] });
    expect(apiClient.get).toHaveBeenCalledWith("/climbs/1/timeline");
  });

  it("updates a project's status", async () => {
    vi.mocked(apiClient.put).mockResolvedValue({ data: testClimb({ projectStatus: "shelved" }) });

    await expect(updateProjectStatus(1, "shelved")).resolves.toMatchObject({ projectStatus: "shelved" });
    expect(apiClient.put).toHaveBeenCalledWith("/climbs/1/project-status", { projectStatus: "shelved" });
  });

  it("posts a new climb and returns the saved one", async () => {
    vi.mocked(apiClient.post).mockResolvedValue({ data: testClimb() });

    await expect(createClimb(request)).resolves.toEqual(testClimb());
    expect(apiClient.post).toHaveBeenCalledWith("/climbs", request);
  });

  it("re-throws a rejected climb as an Error with the server's message", async () => {
    vi.mocked(apiClient.post).mockRejectedValue(httpError(400, { errors: { GradeRaw: ["Bad grade."] } }));

    await expect(createClimb(request)).rejects.toThrow("Bad grade.");
  });
});
