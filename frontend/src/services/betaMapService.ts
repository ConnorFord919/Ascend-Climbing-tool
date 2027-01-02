import { apiClient } from "./apiClient";
import { toError } from "./apiError";
import type { BetaMap, SaveBetaMapRequest, SaveNodeTextRequest } from "../types/betaMap";

// All of these rely on the login cookie, which apiClient sends.
// A save that fails with status 409 means the map was changed elsewhere.

// The current map, or the one a session had.
export async function getBetaMap(climbId: number, sessionId: number | null): Promise<BetaMap> {
  try {
    const { data } = await apiClient.get<BetaMap>(`/climbs/${climbId}/beta-map`, {
      params: sessionId === null ? {} : { sessionId },
    });
    return data;
  } catch (error) {
    throw toError(error, "Could not load the beta map.");
  }
}

// Replaces the nodes and their places. Returns the current map.
export async function saveBetaMap(climbId: number, request: SaveBetaMapRequest): Promise<BetaMap> {
  try {
    const { data } = await apiClient.put<BetaMap>(`/climbs/${climbId}/beta-map`, request);
    return data;
  } catch (error) {
    throw toError(error, "Could not save the beta map.");
  }
}

// Returns the current map.
export async function saveNodeText(
  climbId: number,
  nodeId: string,
  request: SaveNodeTextRequest,
): Promise<BetaMap> {
  try {
    const { data } = await apiClient.put<BetaMap>(`/climbs/${climbId}/beta-map/nodes/${nodeId}`, request);
    return data;
  } catch (error) {
    throw toError(error, "Could not save the node.");
  }
}
