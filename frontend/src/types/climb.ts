import type { BoulderGradeSystem, SportGradeSystem } from "./account";

// Mirrors backend/Dtos/Climbs.

export type Discipline = "boulder" | "route";
export type GradeSystem = BoulderGradeSystem | SportGradeSystem;
export type ProjectStatus = "active" | "sent" | "shelved";
// What a user can set directly; only a send in a session leads to "sent".
export type SettableProjectStatus = Exclude<ProjectStatus, "sent">;

export interface Climb {
  id: number;
  name: string;
  discipline: Discipline;
  // The grade exactly as it was entered, in gradeSystem. Not converted to a canonical scale.
  gradeSystem: GradeSystem;
  gradeRaw: string;
  locationId: number | null; // one of the user's own locations
  locationName: string | null;
  isProject: boolean;
  projectStatus: ProjectStatus | null; // null unless isProject
}

// GET /api/climbs/logbook
export interface LogbookEntry {
  climb: Climb;
  sentOn: string; // the first send, as yyyy-mm-dd
  flashed: boolean; // sent on the first attempt ever logged
}

// POST /api/climbs
export type CreateClimbRequest = Omit<Climb, "id" | "locationName" | "projectStatus">;
