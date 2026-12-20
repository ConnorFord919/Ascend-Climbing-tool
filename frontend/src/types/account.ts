// Mirrors backend/Dtos/Account. camelCase because System.Text.Json serializes that way.

export type SportGradeSystem = "french" | "yds" | "ewbank";
export type BoulderGradeSystem = "vScale" | "font";
export type UnitSystem = "metric" | "imperial";

export interface Identity {
  id: number;
  username: string;
  email: string | null;
}

export interface Profile {
  // Always metric and always canonical grades (YDS / Font); converted for display only.
  heightCm: number | null;
  wingspanCm: number | null;
  hardestSportSend: string | null;
  hardestBoulderSend: string | null;
  climbsTrad: boolean;
  climbsSport: boolean;
  climbsBoulder: boolean;
  climbingSinceYear: number | null;
}

export interface Preferences {
  isProfilePublic: boolean;
  sportGradeSystem: SportGradeSystem;
  boulderGradeSystem: BoulderGradeSystem;
  projectsPrivateByDefault: boolean;
  unitSystem: UnitSystem;
}

// GET /api/account/me
export interface AccountResponse {
  identity: Identity;
  profile: Profile;
  preferences: Preferences;
}

// PUT /api/account/identity
export interface UpdateIdentityRequest {
  username: string;
  email: string | null;
}

// PUT /api/account/profile and /preferences replace the whole section.
export type UpdateProfileRequest = Profile;
export type UpdatePreferencesRequest = Preferences;
