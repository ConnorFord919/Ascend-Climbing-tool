import { useState } from "react";
import type { Preferences } from "../../types/account";
import type { Climb } from "../../types/climb";
import type { AddSessionClimbRequest } from "../../types/session";
import AddClimbCard from "../climbs/AddClimbCard";
import Dialog from "../Dialog";
import { inputClass } from "../formStyles";

interface ClimbGroupProps {
  title: string;
  climbs: Climb[];
  onPick: (climb: Climb) => void;
}

function ClimbGroup({ title, climbs, onPick }: ClimbGroupProps) {
  if (climbs.length === 0) {
    return null;
  }

  return (
    <div>
      <h3 className="mb-1 text-sm font-semibold text-charcoal-brown-600">{title}</h3>
      <ul aria-label={title} className="flex flex-col">
        {climbs.map((climb) => (
          <li key={climb.id}>
            <button
              type="button"
              onClick={() => onPick(climb)}
              className="flex w-full cursor-pointer justify-between gap-3 rounded px-2 py-2 text-left hover:bg-charcoal-brown-50"
            >
              <span className="min-w-0 wrap-break-word">
                {climb.name}
                {climb.locationName && (
                  <span className="block text-sm text-charcoal-brown-600">{climb.locationName}</span>
                )}
              </span>
              <span className="shrink-0 font-semibold">{climb.gradeRaw}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

interface AddClimbDialogProps {
  // The user's climbs that aren't in the session yet, newest first.
  climbs: Climb[];
  preferences: Preferences;
  // Adds the climb and closes the dialog; a thrown Error's message is shown to the user.
  onAdd: (request: AddSessionClimbRequest) => Promise<void>;
  onClose: () => void;
}

// Offers the user's existing climbs first, so repeating one doesn't create it twice.
function AddClimbDialog({ climbs, preferences, onAdd, onClose }: AddClimbDialogProps) {
  const [isNew, setIsNew] = useState(climbs.length === 0);
  const [search, setSearch] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isAdding, setIsAdding] = useState(false);

  async function pick(climb: Climb) {
    setError(null);
    setIsAdding(true);
    try {
      await onAdd({ climbId: climb.id });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add the climb.");
    } finally {
      setIsAdding(false);
    }
  }

  if (isNew) {
    return (
      <Dialog label="Log a new climb" onClose={onClose}>
        <AddClimbCard
          preferences={preferences}
          defaultIsProject={false}
          onAdd={(newClimb) => onAdd({ newClimb })}
          onCancel={climbs.length === 0 ? onClose : () => setIsNew(false)}
        />
      </Dialog>
    );
  }

  const query = search.trim().toLowerCase();
  const matches = climbs.filter((climb) =>
    `${climb.name} ${climb.locationName ?? ""}`.toLowerCase().includes(query),
  );
  const isOngoingProject = (climb: Climb) => climb.projectStatus === "active";

  return (
    <Dialog label="Add a climb" onClose={onClose}>
      <div className="rounded-lg bg-white p-5 text-charcoal-brown-900 shadow-sm">
        <h2 className="mb-4 text-xl font-bold">Add a climb</h2>
        {error && (
          <p role="alert" className="mb-4 rounded bg-red-100 px-3 py-2 text-red-700">
            {error}
          </p>
        )}
        <fieldset disabled={isAdding} className="flex min-w-0 flex-col gap-4">
          <input
            type="search"
            aria-label="Search your climbs"
            placeholder="Search your climbs"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className={inputClass}
          />
          <div className="flex max-h-72 flex-col gap-3 overflow-y-auto">
            <ClimbGroup title="Ongoing projects" climbs={matches.filter(isOngoingProject)} onPick={pick} />
            <ClimbGroup title="Other climbs" climbs={matches.filter((climb) => !isOngoingProject(climb))} onPick={pick} />
            {matches.length === 0 && <p className="text-charcoal-brown-600">No climbs match.</p>}
          </div>
          <button
            type="button"
            onClick={() => setIsNew(true)}
            className="cursor-pointer rounded bg-periwinkle-600 px-4 py-2 font-semibold text-white hover:bg-periwinkle-700"
          >
            Log a new climb
          </button>
          <button type="button" onClick={onClose} className="cursor-pointer text-charcoal-brown-600 hover:underline">
            Cancel
          </button>
        </fieldset>
      </div>
    </Dialog>
  );
}

export default AddClimbDialog;
