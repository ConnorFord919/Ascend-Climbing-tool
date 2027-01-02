import type { ClimbTimeline, Session, SessionClimb } from "../types/session";
import { testClimb } from "./climb";

// A climb in a session for tests: an unsent project with one note; override what matters.
export function testSessionClimb(overrides: Partial<SessionClimb> = {}): SessionClimb {
  const id = overrides.id ?? 10;
  return {
    id,
    climb: testClimb(),
    attempts: 0,
    sent: false,
    blocks: [{ id: id * 10, sessionClimbId: id, type: "text", text: "Heel hook" }],
    ...overrides,
  };
}

// The timeline of an active project that is in no session yet.
export function testTimeline(overrides: Partial<ClimbTimeline> = {}): ClimbTimeline {
  return {
    climb: testClimb(),
    flashed: false,
    photos: [],
    betaMapPhotoIds: [],
    hasBetaMap: false,
    entries: [],
    ...overrides,
  };
}

// A session with one general note (id 1) and one climb.
export function testSession(overrides: Partial<Session> = {}): Session {
  return {
    id: 5,
    date: "2026-12-23",
    title: "Evening at the crag",
    locationId: null,
    locationName: null,
    rating: null,
    durationMinutes: null,
    startTime: null,
    temperature: null,
    humidity: null,
    friction: null,
    blocks: [{ id: 1, sessionClimbId: null, type: "text", text: "Felt strong" }],
    climbs: [testSessionClimb()],
    ...overrides,
  };
}
