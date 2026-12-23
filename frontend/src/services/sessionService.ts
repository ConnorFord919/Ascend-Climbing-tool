import { apiClient } from "./apiClient";
import { toError } from "./apiError";
import type {
  AddSessionClimbRequest,
  Block,
  SaveBlockRequest,
  SaveSessionRequest,
  Session,
  SessionClimb,
  SessionSummary,
  UpdateSessionClimbRequest,
} from "../types/session";

// All of these rely on the request interceptor to send the stored token.

export async function getSessions(): Promise<SessionSummary[]> {
  try {
    const { data } = await apiClient.get<SessionSummary[]>("/sessions");
    return data;
  } catch (error) {
    throw toError(error, "Could not load your sessions.");
  }
}

export async function getSession(id: number): Promise<Session> {
  try {
    const { data } = await apiClient.get<Session>(`/sessions/${id}`);
    return data;
  } catch (error) {
    throw toError(error, "Could not load the session.");
  }
}

export async function createSession(request: SaveSessionRequest): Promise<Session> {
  try {
    const { data } = await apiClient.post<Session>("/sessions", request);
    return data;
  } catch (error) {
    throw toError(error, "Could not create the session.");
  }
}

export async function updateSession(id: number, request: SaveSessionRequest): Promise<Session> {
  try {
    const { data } = await apiClient.put<Session>(`/sessions/${id}`, request);
    return data;
  } catch (error) {
    throw toError(error, "Could not save the session.");
  }
}

export async function deleteSession(id: number): Promise<void> {
  try {
    await apiClient.delete(`/sessions/${id}`);
  } catch (error) {
    throw toError(error, "Could not delete the session.");
  }
}

export async function addSessionClimb(sessionId: number, request: AddSessionClimbRequest): Promise<SessionClimb> {
  try {
    const { data } = await apiClient.post<SessionClimb>(`/sessions/${sessionId}/climbs`, request);
    return data;
  } catch (error) {
    throw toError(error, "Could not add the climb.");
  }
}

export async function updateSessionClimb(id: number, request: UpdateSessionClimbRequest): Promise<SessionClimb> {
  try {
    const { data } = await apiClient.put<SessionClimb>(`/session-climbs/${id}`, request);
    return data;
  } catch (error) {
    throw toError(error, "Could not save the climb.");
  }
}

export async function removeSessionClimb(id: number): Promise<void> {
  try {
    await apiClient.delete(`/session-climbs/${id}`);
  } catch (error) {
    throw toError(error, "Could not remove the climb.");
  }
}

export async function createBlock(sessionId: number, request: SaveBlockRequest): Promise<Block> {
  try {
    const { data } = await apiClient.post<Block>(`/sessions/${sessionId}/blocks`, request);
    return data;
  } catch (error) {
    throw toError(error, "Could not add a note.");
  }
}

export async function updateBlock(id: number, request: SaveBlockRequest): Promise<Block> {
  try {
    const { data } = await apiClient.put<Block>(`/blocks/${id}`, request);
    return data;
  } catch (error) {
    throw toError(error, "Could not save the note.");
  }
}

export async function deleteBlock(id: number): Promise<void> {
  try {
    await apiClient.delete(`/blocks/${id}`);
  } catch (error) {
    throw toError(error, "Could not delete the note.");
  }
}
