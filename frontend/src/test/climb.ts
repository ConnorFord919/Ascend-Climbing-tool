import type { Climb } from "../types/climb";

// A saved climb for tests: an active boulder project; override what matters.
export function testClimb(overrides: Partial<Climb> = {}): Climb {
  return {
    id: 1,
    name: "The Slab",
    discipline: "boulder",
    gradeSystem: "vScale",
    gradeRaw: "V3",
    locationId: 1,
    locationName: "Castle Hill",
    isProject: true,
    projectStatus: "active",
    ...overrides,
  };
}
