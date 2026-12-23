import { useState, type SubmitEvent } from "react";
import { LOCATION_NAME_RULES } from "../../config";
import type { Location } from "../../types/location";
import Dialog from "../Dialog";
import { inputClass, labelClass } from "../formStyles";

interface LocationDialogProps {
  // The location to rename, or null to add a new one.
  location: Location | null;
  // Saves the name and closes the dialog; a thrown Error's message is shown to the user.
  onSave: (name: string) => Promise<void>;
  onClose: () => void;
}

function LocationDialog({ location, onSave, onClose }: LocationDialogProps) {
  const [name, setName] = useState(location?.name ?? "");
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const title = location ? "Edit location" : "Add a location";

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    // `required` accepts a name of only spaces, which the server would reject.
    if (name.trim() === "") {
      setError("Enter a name for the location.");
      return;
    }

    setError(null);
    setIsSaving(true);
    try {
      await onSave(name.trim());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the location.");
      setIsSaving(false);
    }
  }

  return (
    <Dialog label={title} onClose={onClose} isBusy={isSaving}>
      <form onSubmit={handleSubmit} className="rounded-lg bg-white p-5 text-charcoal-brown-900 shadow-sm">
        <h2 className="mb-4 text-xl font-bold">{title}</h2>
        {error && (
          <p role="alert" className="mb-4 rounded bg-red-100 px-3 py-2 text-red-700">
            {error}
          </p>
        )}
        <fieldset disabled={isSaving} className="flex min-w-0 flex-col gap-4">
          <label className={labelClass}>
            Name
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              maxLength={LOCATION_NAME_RULES.maxLength}
              autoComplete="off"
              className={inputClass}
            />
          </label>
          <button
            type="submit"
            className="cursor-pointer rounded bg-periwinkle-600 px-4 py-2 font-semibold text-white hover:bg-periwinkle-700 disabled:cursor-default disabled:opacity-60"
          >
            {isSaving ? "Saving…" : "Save"}
          </button>
          <button type="button" onClick={onClose} className="cursor-pointer text-charcoal-brown-600 hover:underline">
            Cancel
          </button>
        </fieldset>
      </form>
    </Dialog>
  );
}

export default LocationDialog;
