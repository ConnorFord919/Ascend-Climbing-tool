import { useState } from "react";
import { CLIMBING_SINCE_MIN_YEAR, HEIGHT_CM_RULES, WINGSPAN_CM_RULES } from "../../config";
import type { Preferences, Profile, UnitSystem, UpdateProfileRequest } from "../../types/account";
import { formatApeIndex } from "../../utils/apeIndex";
import { boulderGradeOptions, sportGradeOptions, type GradeOption } from "../../utils/grades";
import Toggle from "../Toggle";
import LengthInput from "./LengthInput";
import SettingsCard from "./SettingsCard";
import { inputClass, labelClass } from "../formStyles";

interface GradeSelectProps {
  label: string;
  options: GradeOption[];
  value: string | null;
  onChange: (value: string | null) => void;
}

function GradeSelect({ label, options, value, onChange }: GradeSelectProps) {
  return (
    <label className={labelClass}>
      {label}
      <select value={value ?? ""} onChange={(e) => onChange(e.target.value || null)} className={inputClass}>
        <option value="">Not set</option>
        {options.map((option) => (
          <option key={option.label} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

interface ApeIndexProps {
  heightCm: number | null;
  wingspanCm: number | null;
  unitSystem: UnitSystem;
}

const isWithin = (value: number | null, limits: { min: number; max: number }): value is number =>
  value !== null && value >= limits.min && value <= limits.max;

// Worked out from the draft as the user types; never saved.
function ApeIndex({ heightCm, wingspanCm, unitSystem }: ApeIndexProps) {
  return (
    <div className={labelClass}>
      Ape index
      <p className="rounded bg-charcoal-brown-100 px-3 py-2 font-normal">
        {isWithin(heightCm, HEIGHT_CM_RULES) && isWithin(wingspanCm, WINGSPAN_CM_RULES)
          ? formatApeIndex(heightCm, wingspanCm, unitSystem)
          : "Add your height and wingspan"}
      </p>
    </div>
  );
}

interface ProfileFormProps {
  profile: Profile;
  // The saved preferences decide which units and grades are displayed.
  preferences: Preferences;
  onSave: (request: UpdateProfileRequest) => Promise<void>;
}

function ProfileForm({ profile, preferences, onSave }: ProfileFormProps) {
  // The draft is always metric with canonical grades, so changing a display
  // preference only re-renders it: unsaved edits survive. The length inputs are keyed
  // by unit so they rebuild their text from the draft.
  const [draft, setDraft] = useState(profile);
  const update = (changes: Partial<Profile>) => setDraft((current) => ({ ...current, ...changes }));
  const [currentYear] = useState(() => new Date().getFullYear());
  const { unitSystem, sportGradeSystem, boulderGradeSystem } = preferences;

  return (
    <SettingsCard title="Profile" onSave={() => onSave(draft)}>
      <p className="text-sm text-charcoal-brown-600">Everything here is optional.</p>
      <LengthInput
        key={`height-${unitSystem}`}
        label="Height"
        limits={HEIGHT_CM_RULES}
        unitSystem={unitSystem}
        value={draft.heightCm}
        onChange={(heightCm) => update({ heightCm })}
      />
      <LengthInput
        key={`wingspan-${unitSystem}`}
        label="Wingspan"
        limits={WINGSPAN_CM_RULES}
        unitSystem={unitSystem}
        value={draft.wingspanCm}
        onChange={(wingspanCm) => update({ wingspanCm })}
      />
      <ApeIndex heightCm={draft.heightCm} wingspanCm={draft.wingspanCm} unitSystem={unitSystem} />
      <GradeSelect
        label="Hardest sport send"
        options={sportGradeOptions(sportGradeSystem, draft.hardestSportSend)}
        value={draft.hardestSportSend}
        onChange={(hardestSportSend) => update({ hardestSportSend })}
      />
      <GradeSelect
        label="Hardest boulder send"
        options={boulderGradeOptions(boulderGradeSystem, draft.hardestBoulderSend)}
        value={draft.hardestBoulderSend}
        onChange={(hardestBoulderSend) => update({ hardestBoulderSend })}
      />
      <fieldset>
        <legend className="mb-1 font-medium">Disciplines</legend>
        <div className="flex flex-wrap gap-6">
          <Toggle label="Trad" checked={draft.climbsTrad} onChange={(climbsTrad) => update({ climbsTrad })} />
          <Toggle label="Sport" checked={draft.climbsSport} onChange={(climbsSport) => update({ climbsSport })} />
          <Toggle label="Boulder" checked={draft.climbsBoulder} onChange={(climbsBoulder) => update({ climbsBoulder })} />
        </div>
      </fieldset>
      <label className={labelClass}>
        Climbing since (year)
        <input
          type="number"
          min={CLIMBING_SINCE_MIN_YEAR}
          max={currentYear}
          value={draft.climbingSinceYear ?? ""}
          onChange={(e) => update({ climbingSinceYear: e.target.value === "" ? null : Number(e.target.value) })}
          className={inputClass}
        />
      </label>
    </SettingsCard>
  );
}

export default ProfileForm;
