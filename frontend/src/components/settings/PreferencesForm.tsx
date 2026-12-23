import { useState } from "react";
import type {
  BoulderGradeSystem,
  Preferences,
  SportGradeSystem,
  UnitSystem,
  UpdatePreferencesRequest,
} from "../../types/account";
import Toggle from "../Toggle";
import SettingsCard from "./SettingsCard";
import { inputClass, labelClass } from "../formStyles";

interface PreferencesFormProps {
  preferences: Preferences;
  onSave: (request: UpdatePreferencesRequest) => Promise<void>;
}

function PreferencesForm({ preferences, onSave }: PreferencesFormProps) {
  const [draft, setDraft] = useState(preferences);
  const update = (changes: Partial<Preferences>) => setDraft((current) => ({ ...current, ...changes }));

  return (
    <SettingsCard title="Preferences" onSave={() => onSave(draft)}>
      <Toggle
        label="Public profile"
        checked={draft.isProfilePublic}
        onChange={(isProfilePublic) => update({ isProfilePublic })}
      />
      <Toggle
        label="Make new projects private by default"
        checked={draft.projectsPrivateByDefault}
        onChange={(projectsPrivateByDefault) => update({ projectsPrivateByDefault })}
      />
      <label className={labelClass}>
        Sport grades
        <select
          value={draft.sportGradeSystem}
          onChange={(e) => update({ sportGradeSystem: e.target.value as SportGradeSystem })}
          className={inputClass}
        >
          <option value="french">French (7a)</option>
          <option value="yds">YDS (5.11d)</option>
          <option value="ewbank">Ewbank (24)</option>
        </select>
      </label>
      <label className={labelClass}>
        Boulder grades
        <select
          value={draft.boulderGradeSystem}
          onChange={(e) => update({ boulderGradeSystem: e.target.value as BoulderGradeSystem })}
          className={inputClass}
        >
          <option value="vScale">Hueco / V-scale (V6)</option>
          <option value="font">Font (7A)</option>
        </select>
      </label>
      <label className={labelClass}>
        Units
        <select
          value={draft.unitSystem}
          onChange={(e) => update({ unitSystem: e.target.value as UnitSystem })}
          className={inputClass}
        >
          <option value="metric">Metric (cm)</option>
          <option value="imperial">Imperial (ft/in)</option>
        </select>
      </label>
    </SettingsCard>
  );
}

export default PreferencesForm;
