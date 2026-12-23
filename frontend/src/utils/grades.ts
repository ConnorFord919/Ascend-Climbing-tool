import type { BoulderGradeSystem, SportGradeSystem } from "../types/account";

// Grade conversion, easiest first. Conversions are approximate: published charts
// disagree by a grade here and there.
//
// Every column must match its scale in backend/Validation/GradeScales.cs. `yds` and
// `font` are the canonical values stored for profile sends. Each is the finer scale of its table, so one
// French, Ewbank or V grade can cover two rows.
const SPORT_GRADES: Record<SportGradeSystem, string>[] = [
  { yds: "5.4", french: "4a", ewbank: "12" },
  { yds: "5.5", french: "4b", ewbank: "13" },
  { yds: "5.6", french: "4c", ewbank: "14" },
  { yds: "5.7", french: "5a", ewbank: "15" },
  { yds: "5.8", french: "5b", ewbank: "16" },
  { yds: "5.9", french: "5c", ewbank: "17" },
  { yds: "5.10a", french: "6a", ewbank: "18" },
  { yds: "5.10b", french: "6a+", ewbank: "19" },
  { yds: "5.10c", french: "6b", ewbank: "20" },
  { yds: "5.10d", french: "6b+", ewbank: "21" },
  { yds: "5.11a", french: "6c", ewbank: "22" },
  { yds: "5.11b", french: "6c", ewbank: "23" },
  { yds: "5.11c", french: "6c+", ewbank: "23" },
  { yds: "5.11d", french: "7a", ewbank: "24" },
  { yds: "5.12a", french: "7a+", ewbank: "25" },
  { yds: "5.12b", french: "7b", ewbank: "26" },
  { yds: "5.12c", french: "7b+", ewbank: "27" },
  { yds: "5.12d", french: "7c", ewbank: "28" },
  { yds: "5.13a", french: "7c+", ewbank: "29" },
  { yds: "5.13b", french: "8a", ewbank: "30" },
  { yds: "5.13c", french: "8a+", ewbank: "31" },
  { yds: "5.13d", french: "8b", ewbank: "32" },
  { yds: "5.14a", french: "8b+", ewbank: "33" },
  { yds: "5.14b", french: "8c", ewbank: "34" },
  { yds: "5.14c", french: "8c+", ewbank: "34" },
  { yds: "5.14d", french: "9a", ewbank: "35" },
  { yds: "5.15a", french: "9a+", ewbank: "36" },
  { yds: "5.15b", french: "9b", ewbank: "37" },
  { yds: "5.15c", french: "9b+", ewbank: "38" },
  { yds: "5.15d", french: "9c", ewbank: "39" },
];

const BOULDER_GRADES: Record<BoulderGradeSystem, string>[] = [
  { font: "3", vScale: "VB" },
  { font: "4", vScale: "V0" },
  { font: "5", vScale: "V1" },
  { font: "5+", vScale: "V2" },
  { font: "6A", vScale: "V3" },
  { font: "6A+", vScale: "V3" },
  { font: "6B", vScale: "V4" },
  { font: "6B+", vScale: "V4" },
  { font: "6C", vScale: "V5" },
  { font: "6C+", vScale: "V5" },
  { font: "7A", vScale: "V6" },
  { font: "7A+", vScale: "V7" },
  { font: "7B", vScale: "V8" },
  { font: "7B+", vScale: "V8" },
  { font: "7C", vScale: "V9" },
  { font: "7C+", vScale: "V10" },
  { font: "8A", vScale: "V11" },
  { font: "8A+", vScale: "V12" },
  { font: "8B", vScale: "V13" },
  { font: "8B+", vScale: "V14" },
  { font: "8C", vScale: "V15" },
  { font: "8C+", vScale: "V16" },
  { font: "9A", vScale: "V17" },
];

export interface GradeOption {
  value: string; // canonical grade to store
  label: string; // the same grade in the user's preferred system
}

// One dropdown option per distinct label. When a label covers two canonical grades,
// the option stands for the stored one if there is one (so an untouched 6A+ shown as
// "V3" stays 6A+), otherwise for the easier one.
function toOptions(grades: GradeOption[], stored: string | null): GradeOption[] {
  const byLabel = new Map<string, GradeOption>();
  for (const grade of grades) {
    if (!byLabel.has(grade.label) || grade.value === stored) {
      byLabel.set(grade.label, grade);
    }
  }
  return [...byLabel.values()];
}

export function sportGradeOptions(system: SportGradeSystem, stored: string | null): GradeOption[] {
  return toOptions(SPORT_GRADES.map((g) => ({ value: g.yds, label: g[system] })), stored);
}

export function boulderGradeOptions(system: BoulderGradeSystem, stored: string | null): GradeOption[] {
  return toOptions(BOULDER_GRADES.map((g) => ({ value: g.font, label: g[system] })), stored);
}
