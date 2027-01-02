import { apiClient } from "./apiClient";
import { toError } from "./apiError";
import type { BetaMap, SaveBetaMapRequest, SaveNodeTextRequest } from "../types/betaMap";

// All of these rely on the login cookie, which apiClient sends.
// A save that fails with status 409 means the map was changed elsewhere.
// Each takes the session whose map it is; null is the current map.

const inSession = (sessionId: number | null) => ({ params: sessionId === null ? {} : { sessionId } });

export async function getBetaMap(climbId: number, sessionId: number | null): Promise<BetaMap> {
  try {
    const { data } = await apiClient.get<BetaMap>(`/climbs/${climbId}/beta-map`, inSession(sessionId));
    return data;
  } catch (error) {
    throw toError(error, "Could not load the beta map.");
  }
}

// Replaces the nodes and their places. Returns the saved map.
export async function saveBetaMap(
  climbId: number,
  sessionId: number | null,
  request: SaveBetaMapRequest,
): Promise<BetaMap> {
  try {
    const { data } = await apiClient.put<BetaMap>(`/climbs/${climbId}/beta-map`, request, inSession(sessionId));
    return data;
  } catch (error) {
    throw toError(error, "Could not save the beta map.");
  }
}

// Returns the saved map.
export async function saveNodeText(
  climbId: number,
  sessionId: number | null,
  nodeId: string,
  request: SaveNodeTextRequest,
): Promise<BetaMap> {
  try {
    const { data } = await apiClient.put<BetaMap>(
      `/climbs/${climbId}/beta-map/nodes/${nodeId}`,
      request,
      inSession(sessionId),
    );
    return data;
  } catch (error) {
    throw toError(error, "Could not save the node.");
  }
}

// Photos are added with photoService. Returns the saved map.
export async function deleteNodePhoto(
  climbId: number,
  sessionId: number | null,
  nodeId: string,
  photoId: number,
): Promise<BetaMap> {
  try {
    const { data } = await apiClient.delete<BetaMap>(
      `/climbs/${climbId}/beta-map/nodes/${nodeId}/photos/${photoId}`,
      inSession(sessionId),
    );
    return data;
  } catch (error) {
    throw toError(error, "Could not delete the photo.");
  }
}
