import type { BetaMap, BetaMapNode, HighPoint } from "../types/betaMap";
import { testClimb } from "./climb";
import { testPhoto } from "./photo";

// A node without notes, in the middle of photo 1; override what matters.
export function testNode(id: string, overrides: Partial<BetaMapNode> = {}): BetaMapNode {
  return { id, photoId: 1, x: 0.5, y: 0.5, title: "", notes: "", photos: [], textRevision: 0, ...overrides };
}

// The map of session 5 for tests: a and b joined on photo 1, then c on photo 2. Only a has notes.
export function testBetaMap(overrides: Partial<BetaMap> = {}): BetaMap {
  return {
    climb: testClimb(),
    revision: 3,
    lastRevision: overrides.revision ?? 3,
    session: { id: 5, date: "2026-12-26" },
    savesTo: { id: 5, date: "2026-12-26" },
    photos: [testPhoto({ id: 1 }), testPhoto({ id: 2 })],
    removedPhotoIds: [],
    nodes: [
      testNode("a", { x: 0.25, title: "Start", notes: "Sit start" }),
      testNode("b", { x: 0.75 }),
      testNode("c", { photoId: 2 }),
    ],
    highPoint: null,
    ...overrides,
  };
}

// An empty highpoint; override what matters.
export function testHighPoint(overrides: Partial<HighPoint> = {}): HighPoint {
  return { nodeId: null, note: "", textRevision: 0, photos: [],...overrides };
}
