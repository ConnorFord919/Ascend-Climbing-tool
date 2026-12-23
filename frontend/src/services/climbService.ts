import { apiClient } from "./apiClient";
import { toError } from "./apiError";
import type { Climb, CreateClimbRequest, LogbookEntry, SettableProjectStatus } from "../types/climb";
import type { ClimbTimeline } from "../types/session";

// All of these rely on the request interceptor to send the stored token.

// Every climb, projects included, newest first.
export async function getClimbs(): Promise<Climb[]> {
  try {
    const { data } = await apiClient.get<Climb[]>("/climbs");
    return data;
  } catch (error) {
    throw toError(error, "Could not load your climbs.");
  }
}

export async function getProjects(): Promise<Climb[]> {
  try {
    const { data } = await apiClient.get<Climb[]>("/climbs", { params: { project: true } });
    return data;
  } catch (error) {
    throw toError(error, "Could not load your projects.");
  }
}

// Every climb sent at least once, latest first send first.
export async function getLogbook(): Promise<LogbookEntry[]> {
  try {
    const { data } = await apiClient.get<LogbookEntry[]>("/climbs/logbook");
    return data;
  } catch (error) {
    throw toError(error, "Could not load your logbook.");
  }
}

// The climb with its notes from every session, oldest first.
export async function getClimbTimeline(climbId: number): Promise<ClimbTimeline> {
  try {
    const { data } = await apiClient.get<ClimbTimeline>(`/climbs/${climbId}/timeline`);
    return data;
  } catch (error) {
    throw toError(error, "Could not load the climb.");
  }
}

export async function createClimb(request: CreateClimbRequest): Promise<Climb> {
  try {
    const { data } = await apiClient.post<Climb>("/climbs", request);
    return data;
  } catch (error) {
    throw toError(error, "Could not add the climb.");
  }
}

export async function updateProjectStatus(
  climbId: number,
  projectStatus: SettableProjectStatus,
): Promise<Climb> {
  try {
    const { data } = await apiClient.put<Climb>(`/climbs/${climbId}/project-status`, { projectStatus });
    return data;
  } catch (error) {
    throw toError(error, "Could not update the project.");
  }
}

// The climb itself stays if it is in any session, but no longer as a project.
export async function deleteProject(climbId: number): Promise<void> {
  try {
    await apiClient.delete(`/climbs/${climbId}/project`);
  } catch (error) {
    throw toError(error, "Could not delete the project.");
  }
}
