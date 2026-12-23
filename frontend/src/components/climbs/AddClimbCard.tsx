import { useState, type SubmitEvent } from "react";
import { CLIMB_NAME_RULES } from "../../config";
import type { Preferences } from "../../types/account";
import type { CreateClimbRequest, Discipline } from "../../types/climb";
import { boulderGradeOptions, sportGradeOptions } from "../../utils/grades";
import { inputClass, labelClass } from "../formStyles";
import LocationSelect from "../locations/LocationSelect";
import Toggle from "../Toggle";

interface AddClimbCardProps {
  // The user's preferred grade systems decide which grades are offered.
  preferences: Pick<Preferences, "boulderGradeSystem" | "sportGradeSystem">;
  // Saves the climb; a thrown Error's message is shown to the user.
  onAdd: (request: CreateClimbRequest) => Promise<void>;
  defaultIsProject?: boolean;
  // Shows a Cancel button, for use in a popup.
  onCancel?: () => void;
}

// Self-contained, so it can sit on a page or inside a popup.
function AddClimbCard({ preferences, onAdd, defaultIsProject = true, onCancel }: AddClimbCardProps) {
  const [name, setName] = useState("");
  const [locationId, setLocationId] = useState<number | null>(null);
  const [discipline, setDiscipline] = useState<Discipline>("boulder");
  const [gradeRaw, setGradeRaw] = useState("");
  const [isProject, setIsProject] = useState(defaultIsProject);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const { boulderGradeSystem, sportGradeSystem } = preferences;
  const gradeSystem = discipline === "boulder" ? boulderGradeSystem : sportGradeSystem;
  // Climbs keep the grade as entered, so only the labels are used, not the canonical values.
  const grades = (
    discipline === "boulder"
      ? boulderGradeOptions(boulderGradeSystem, null)
      : sportGradeOptions(sportGradeSystem, null)
  ).map((option) => option.label);

  function changeDiscipline(next: Discipline) {
    setDiscipline(next);
    setGradeRaw(""); // the old grade belongs to the other scale
  }

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    // `required` accepts a name of only spaces, which the server would reject.
    if (name.trim() === "") {
      setError("Enter a name for the climb.");
      return;
    }

    setIsSaving(true);
    try {
      await onAdd({
        name: name.trim(),
        discipline,
        gradeSystem,
        gradeRaw,
        locationId,
        isProject,
      });
      // Ready for the next climb. Discipline and the project toggle are likely to be the same again.
      setName("");
      setLocationId(null);
      setGradeRaw("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add the climb.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <form
      aria-label="Add a climb"
      onSubmit={handleSubmit}
      className="w-full max-w-sm rounded-lg border border-charcoal-brown-200 bg-white p-5 text-charcoal-brown-900 shadow-sm"
    >
      <h2 className="mb-4 text-xl font-bold">Add a climb</h2>

      {error && (
        <p role="alert" className="mb-4 rounded bg-red-100 px-3 py-2 text-red-700">
          {error}
        </p>
      )}

      {/* min-w-0: a fieldset otherwise refuses to shrink below its content on narrow screens. */}
      <fieldset disabled={isSaving} className="flex min-w-0 flex-col gap-4">
        <label className={labelClass}>
          Name
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            maxLength={CLIMB_NAME_RULES.maxLength}
            autoComplete="off"
            className={inputClass}
          />
        </label>
        <LocationSelect label="Location (optional)" value={locationId} onChange={setLocationId} />
        <div className="grid grid-cols-2 gap-4">
          <label className={labelClass}>
            Discipline
            <select
              value={discipline}
              onChange={(e) => changeDiscipline(e.target.value as Discipline)}
              className={inputClass}
            >
              <option value="boulder">Boulder</option>
              <option value="route">Route</option>
            </select>
          </label>
          <label className={labelClass}>
            Grade
            <select value={gradeRaw} onChange={(e) => setGradeRaw(e.target.value)} required className={inputClass}>
              <option value="">Select…</option>
              {grades.map((grade) => (
                <option key={grade} value={grade}>
                  {grade}
                </option>
              ))}
            </select>
          </label>
        </div>
        <Toggle label="Project" checked={isProject} onChange={setIsProject} />
        {isProject && (
          <p className="text-sm text-charcoal-brown-600">You can add photos on the project's page afterwards.</p>
        )}
        <button
          type="submit"
          className="cursor-pointer rounded bg-periwinkle-600 px-4 py-2 font-semibold text-white hover:bg-periwinkle-700 disabled:cursor-default disabled:opacity-60"
        >
          {isSaving ? "Adding…" : "Add climb"}
        </button>
        {onCancel && (
          <button type="button" onClick={onCancel} className="cursor-pointer text-charcoal-brown-600 hover:underline">
            Cancel
          </button>
        )}
      </fieldset>
    </form>
  );
}

export default AddClimbCard;
