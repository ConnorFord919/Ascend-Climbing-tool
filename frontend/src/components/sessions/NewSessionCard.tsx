import { useState, type SubmitEvent } from "react";
import { SESSION_TITLE_RULES } from "../../config";
import type { SaveSessionRequest } from "../../types/session";
import { todayLocal } from "../../utils/dates";
import { inputClass, labelClass } from "../formStyles";
import LocationSelect from "../locations/LocationSelect";

interface NewSessionCardProps {
  // Creates the session; a thrown Error's message is shown to the user.
  onCreate: (request: SaveSessionRequest) => Promise<void>;
}

function NewSessionCard({ onCreate }: NewSessionCardProps) {
  const [date, setDate] = useState(todayLocal);
  const [title, setTitle] = useState("");
  const [locationId, setLocationId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setIsSaving(true);
    try {
      await onCreate({
        date,
        title: title.trim() || null,
        locationId,
        // Filled in on the session's own page.
        rating: null,
        durationMinutes: null,
        startTime: null,
        temperature: null,
        humidity: null,
        friction: null,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create the session.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <form
      aria-label="New session"
      onSubmit={handleSubmit}
      className="w-full max-w-sm rounded-lg border border-charcoal-brown-200 bg-white p-5 shadow-sm"
    >
      <h2 className="mb-4 text-xl font-bold">New session</h2>

      {error && (
        <p role="alert" className="mb-4 rounded bg-red-100 px-3 py-2 text-red-700">
          {error}
        </p>
      )}

      <fieldset disabled={isSaving} className="flex min-w-0 flex-col gap-4">
        <label className={labelClass}>
          Date
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} required className={inputClass} />
        </label>
        <label className={labelClass}>
          Title (optional)
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={SESSION_TITLE_RULES.maxLength}
            autoComplete="off"
            className={inputClass}
          />
        </label>
        <LocationSelect label="Location (optional)" value={locationId} onChange={setLocationId} />
        <button
          type="submit"
          className="cursor-pointer rounded bg-periwinkle-600 px-4 py-2 font-semibold text-white hover:bg-periwinkle-700 disabled:cursor-default disabled:opacity-60"
        >
          {isSaving ? "Starting…" : "Start session"}
        </button>
      </fieldset>
    </form>
  );
}

export default NewSessionCard;
