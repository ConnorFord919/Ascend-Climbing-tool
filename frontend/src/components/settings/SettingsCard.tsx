import { useState, type ReactNode, type SubmitEvent } from "react";

interface SettingsCardProps {
  title: string;
  // Saves the section; a thrown Error's message is shown to the user.
  onSave: () => Promise<void>;
  children: ReactNode;
}

// The shell shared by every settings section: a form with its own Save button and
// its own success/error message.
function SettingsCard({ title, onSave, children }: SettingsCardProps) {
  const [error, setError] = useState<string | null>(null);
  const [isSaved, setIsSaved] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setIsSaved(false);
    setIsSaving(true);
    try {
      await onSave();
      setIsSaved(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <form
      aria-label={title}
      onSubmit={handleSubmit}
      onChange={() => setIsSaved(false)}
      className="rounded-lg border border-charcoal-brown-200 bg-white p-6 shadow-sm"
    >
      <h1 className="mb-4 text-center text-2xl font-bold">{title}</h1>

      {error && (
        <p role="alert" className="mb-4 rounded bg-red-100 px-3 py-2 text-red-700">
          {error}
        </p>
      )}

      {/* Disabled while saving, so nothing typed mid-request is overwritten by the response. */}
      <fieldset disabled={isSaving} className="flex flex-col gap-4">
        {children}
        <div className="flex items-center gap-3">
          <button
            type="submit"
            className="cursor-pointer rounded bg-periwinkle-600 px-4 py-2 font-semibold text-white hover:bg-periwinkle-700 disabled:cursor-default disabled:opacity-60"
          >
            {isSaving ? "Saving…" : "Save"}
          </button>
          <span role="status" className="text-frozen-water-800">
            {isSaved ? "Saved." : ""}
          </span>
        </div>
      </fieldset>
    </form>
  );
}

export default SettingsCard;
