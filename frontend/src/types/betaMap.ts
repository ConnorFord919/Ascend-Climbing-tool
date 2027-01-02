import type { Climb } from "./climb";
import type { Photo } from "./photo";

// Mirrors backend/Dtos/BetaMaps.

// Where a node is: all that the drawing needs.
export interface NodePlace {
  id: string; // a UUID, kept in every version of the map
  photoId: number;
  // Relative to the photo, 0 to 1 from its top left corner.
  x: number;
  y: number;
}

export interface BetaMapNode extends NodePlace {
  title: string;
  notes: string;
  photos: Photo[]; // part of its notes
  textRevision: number; // sent back when saving the title and notes
}

// The furthest point reached from the start in one go: a marked node, a note and photos, or
// any of those.
export interface HighPoint {
  nodeId: string | null; // null: none marked, or no longer on the map
  note: string;
  textRevision: number; // sent back when saving the note
  photos: Photo[];
}

export interface BetaMapSession {
  id: number;
  date: string; // yyyy-mm-dd
}

// GET /api/climbs/{id}/beta-map
export interface BetaMap {
  climb: Climb;
  revision: number; // sent back when saving the drawing; 0 when there is no map yet
  lastRevision: number; // the highest of any session's version; the next save gets the one after it
  session: BetaMapSession | null; // the session it was asked for
  // That session, or else the climb's latest. Null: in no session yet, so the starting version.
  savesTo: BetaMapSession | null;
  photos: Photo[];
  removedPhotoIds: number[]; // no longer the climb's; new nodes can't go on them
  nodes: BetaMapNode[]; // in order, across all the photos
  highPoint: HighPoint | null; // null: none has been set
}

// PUT /api/climbs/{id}/beta-map
export interface SaveBetaMapRequest {
  revision: number;
  // notePhotoIds is only for putting back a node that the server's map has lost.
  nodes: (NodePlace & { notePhotoIds?: number[] })[];
}

// PUT /api/climbs/{id}/beta-map/nodes/{nodeId}
export type SaveNodeTextRequest = Pick<BetaMapNode, "title" | "notes" | "textRevision">;

// PUT /api/climbs/{id}/sessions/{sessionId}/high-point/node
export interface MarkHighPointRequest {
  nodeId: string | null; // null removes the mark
  // The highpoint as it was here, so a note or photo not seen yet isn't cleared.
  currentNodeId: string | null;
  currentPhotoIds: number[];
  textRevision: number;
}

// PUT /api/climbs/{id}/sessions/{sessionId}/high-point/note
export type SaveHighPointNoteRequest = Pick<HighPoint, "note" | "textRevision">;
