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
  textRevision: number; // sent back when saving the title and notes
}

export interface BetaMapSession {
  id: number;
  date: string; // yyyy-mm-dd
}

// GET /api/climbs/{id}/beta-map
export interface BetaMap {
  climb: Climb;
  isCurrent: boolean; // only the current map can be edited
  revision: number; // sent back when saving the drawing; 0 when there is no map yet
  session: BetaMapSession | null; // the session it was asked for
  savesTo: BetaMapSession | null; // null: in no session yet, so the starting version
  photos: Photo[];
  removedPhotoIds: number[]; // no longer the climb's; new nodes can't go on them
  nodes: BetaMapNode[]; // in order, across all the photos
}

// PUT /api/climbs/{id}/beta-map
export interface SaveBetaMapRequest {
  revision: number;
  nodes: NodePlace[];
}

// PUT /api/climbs/{id}/beta-map/nodes/{nodeId}
export type SaveNodeTextRequest = Pick<BetaMapNode, "title" | "notes" | "textRevision">;
