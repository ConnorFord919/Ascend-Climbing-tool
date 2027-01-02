import type { BetaMap, BetaMapNode } from "../types/betaMap";
import { testClimb } from "./climb";
import { testPhoto } from "./photo";

// A node without notes, in the middle of photo 1; override what matters.
export function testNode(id: string, overrides: Partial<BetaMapNode> = {}): BetaMapNode {
  return { id, photoId: 1, x: 0.5, y: 0.5, title: "", notes: "", textRevision: 0, ...overrides };
}

// The current map for tests: a and b joined on photo 1, then c on photo 2. Only a has notes.
export function testBetaMap(overrides: Partial<BetaMap> = {}): BetaMap {
  return {
    climb: testClimb(),
    isCurrent: true,
    revision: 3,
    session: null,
    savesTo: { id: 5, date: "2026-12-26" },
    photos: [testPhoto({ id: 1 }), testPhoto({ id: 2 })],
    removedPhotoIds: [],
    nodes: [
      testNode("a", { x: 0.25, title: "Start", notes: "Sit start" }),
      testNode("b", { x: 0.75 }),
      testNode("c", { photoId: 2 }),
    ],
    ...overrides,
  };
}
