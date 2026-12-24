import type { AccountResponse } from "../types/account";

// A complete account for tests: "alice", with a filled-in profile and default preferences.
export function testAccount(): AccountResponse {
  return {
    identity: { id: 1, username: "alice", email: "alice@example.com" },
    profile: {
      heightCm: 170,
      wingspanCm: 175,
      hardestSportSend: "5.11d",
      hardestBoulderSend: "6A+",
      climbsTrad: false,
      climbsSport: true,
      climbsBoulder: false,
      climbingSinceYear: 2019,
    },
    preferences: {
      isProfilePublic: true,
      sportGradeSystem: "french",
      boulderGradeSystem: "vScale",
      projectsPrivateByDefault: false,
      unitSystem: "metric",
    },
  };
}
