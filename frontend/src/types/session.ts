import type { Climb, CreateClimbRequest } from "./climb";
import type { Photo } from "./photo";

// Mirrors backend/Dtos/Sessions.

interface BlockBase {
  id: number;
  sessionClimbId: number | null; // null: general session notes
  text: string; // a photo's caption
}

export interface TextBlock extends BlockBase {
  type: "text";
}

export interface PhotoBlock extends BlockBase {
  type: "photo";
  photo: Photo;
}

export type Block = TextBlock | PhotoBlock; // videos aren't built yet

export interface SessionClimb {
  id: number;
  climb: Climb;
  attempts: number;
  // Sent in this session. Whether a project is finished is climb.projectStatus.
  sent: boolean;
  blocks: Block[];
}

// How it was on the day, with at most one of each kind. Null: not set.
export interface Conditions {
  temperature: "cold" | "cool" | "moderate" | "warm" | "hot" | null;
  humidity: "dry" | "moderate" | "humid" | null;
  friction: "good" | "average" | "poor" | null;
}

export interface Session extends Conditions {
  id: number;
  date: string; // the user's local date, as yyyy-mm-dd
  title: string | null;
  locationId: number | null; // one of the user's own locations
  locationName: string | null;
  rating: number | null; // 1 to 5 stars; null: unrated
  durationMinutes: number | null;
  // Local time as hh:mm, only set along with durationMinutes. The end is never stored.
  startTime: string | null;
  blocks: Block[]; // general notes only
  climbs: SessionClimb[];
}

export interface SessionSummary {
  id: number;
  date: string;
  title: string | null;
  locationName: string | null;
  durationMinutes: number | null;
  climbCount: number;
  sentCount: number;
}

// The highpoint set in a session, with its node as the beta map was then.
export interface TimelineHighPoint {
  nodeNumber: number | null; // from 1; null, like nodeTitle, when no node is marked
  nodeTitle: string | null;
  note: string;
  photos: Photo[];
}

// How a climb went in one session, as shown on the climb's own page.
export interface ClimbTimelineEntry extends Pick<SessionClimb, "attempts" | "sent" | "blocks"> {
  highPoint: TimelineHighPoint | null; // only if set or changed in this session
  hasBetaMap: boolean; // as of this session; only shown for projects
  sessionId: number;
  date: string;
  sessionTitle: string | null;
  sessionLocationName: string | null;
}

// GET /api/climbs/{id}/timeline
export interface ClimbTimeline {
  climb: Climb;
  flashed: boolean; // sent on the first attempt ever logged
  photos: Photo[]; // of the climb itself; those in notes are in the entries
  betaMapPhotoIds: number[]; // those in photos that the beta map uses, in any version
  hasBetaMap: boolean; // now; only shown for projects
  entries: ClimbTimelineEntry[]; // oldest first
}

// POST /api/sessions and PUT /api/sessions/{id}
export type SaveSessionRequest = Pick<
  Session,
  "date" | "title" | "locationId" | "rating" | "durationMinutes" | "startTime" | keyof Conditions
>;

// POST /api/sessions/{id}/climbs
export type AddSessionClimbRequest = { climbId: number } | { newClimb: CreateClimbRequest };

// PUT /api/session-climbs/{id}
export type UpdateSessionClimbRequest = Pick<SessionClimb, "attempts" | "sent">;

// POST /api/sessions/{id}/blocks and PUT /api/blocks/{id}
export type SaveBlockRequest = Pick<Block, "sessionClimbId" | "text">;
