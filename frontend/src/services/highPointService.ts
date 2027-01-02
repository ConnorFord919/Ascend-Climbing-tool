import { apiClient } from "./apiClient";
import { toError } from "./apiError";
import type { HighPoint, MarkHighPointRequest, SaveHighPointNoteRequest } from "../types/betaMap";

// All of these rely on the login cookie, which apiClient sends.
// They work in any session the climb is in. The highpoint is
// loaded as part of the beta map, and its photos are added with photoService.

const urlOf = (climbId: number, sessionId: number) => `/climbs/${climbId}/sessions/${sessionId}/high-point`;

// Marks a node, or none. Moving the mark to another node clears the note and photos.
export async function markHighPoint(
  climbId: number,
  sessionId: number,
  request: MarkHighPointRequest,
): Promise<HighPoint> {
  try {
    const { data } = await apiClient.put<HighPoint>(`${urlOf(climbId, sessionId)}/node`, request);
    return data;
  } catch (error) {
    throw toError(error, "Could not save the highpoint.");
  }
}

// Status 409 can also mean the note was changed elsewhere.
export async function saveHighPointNote(
  climbId: number,
  sessionId: number,
  request: SaveHighPointNoteRequest,
): Promise<HighPoint> {
  try {
    const { data } = await apiClient.put<HighPoint>(`${urlOf(climbId, sessionId)}/note`, request);
    return data;
  } catch (error) {
    throw toError(error, "Could not save the note.");
  }
}

export async function deleteHighPointPhoto(
  climbId: number,
  sessionId: number,
  photoId: number,
): Promise<HighPoint> {
  try {
    const { data } = await apiClient.delete<HighPoint>(`${urlOf(climbId, sessionId)}/photos/${photoId}`);
    return data;
  } catch (error) {
    throw toError(error, "Could not delete the photo.");
  }
}
