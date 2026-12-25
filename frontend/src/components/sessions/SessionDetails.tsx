import { useState } from "react";
import { SESSION_TITLE_RULES } from "../../config";
import { useAutosave } from "../../hooks/useAutosave";
import type { SaveSessionRequest, Session } from "../../types/session";
import { inputClass, labelClass } from "../formStyles";
import LocationSelect from "../locations/LocationSelect";
import SaveIndicator from "./SaveIndicator";
import SessionConditions from "./SessionConditions";
import SessionTimes from "./SessionTimes";
import StarRating from "./StarRating";

interface SessionDetailsProps {
  session: Session;
  onSave: (request: SaveSessionRequest) => Promise<void>;
  // Changes when the list of locations may have been added to elsewhere on the page.
  locationsKey: unknown;
}

// The top of the session document: title, rating, date, location, times and conditions, saved as they're edited.
function SessionDetails({ session, onSave, locationsKey }: SessionDetailsProps) {
  const { initial, status, error, schedule, flush } = useAutosave<SaveSessionRequest>({
    key: `session.${session.id}`,
    saved: {
      date: session.date,
      title: session.title,
      locationId: session.locationId,
      rating: session.rating,
      durationMinutes: session.durationMinutes,
      startTime: session.startTime,
      temperature: session.temperature,
      humidity: session.humidity,
      friction: session.friction,
    },
    save: onSave,
  });
  const [draft, setDraft] = useState({ ...initial, title: initial.title ?? "" });

  function update(changes: Partial<typeof draft>) {
    const next = { ...draft, ...changes };
    setDraft(next);
    schedule({
      ...next,
      // A date input is empty while a date is half typed. A session always has a date, so keep the last one.
      date: next.date || session.date,
      title: next.title.trim() || null,
    });
  }

  return (
    <div
      className="flex flex-col gap-4"
      onBlur={() => {
        if (!draft.date) {
          setDraft({ ...draft, date: session.date });
        }
        void flush();
      }}
    >
      <input
        aria-label="Session title"
        placeholder="Untitled session"
        value={draft.title}
        onChange={(e) => update({ title: e.target.value })}
        maxLength={SESSION_TITLE_RULES.maxLength}
        autoComplete="off"
        className="w-full rounded text-3xl font-bold placeholder:text-charcoal-brown-400 focus:ring-2 focus:ring-periwinkle-200 focus:outline-none"
      />
      <StarRating
        label="Session rating"
        value={draft.rating}
        onChange={(rating) => {
          update({ rating });
          void flush();
        }}
      />
      <div className="flex flex-wrap items-end gap-4">
        <label className={`${labelClass} text-sm`}>
          Date
          <input
            type="date"
            value={draft.date}
            onChange={(e) => update({ date: e.target.value })}
            className={inputClass}
          />
        </label>
        <div className="min-w-40 flex-1 text-sm">
          <LocationSelect
            label="Location"
            value={draft.locationId}
            onChange={(locationId) => update({ locationId })}
            reloadKey={locationsKey}
          />
        </div>
      </div>
      <SessionTimes durationMinutes={draft.durationMinutes} startTime={draft.startTime} onChange={update} />
      <SessionConditions
        conditions={draft}
        onChange={(conditions) => {
          update(conditions);
          void flush();
        }}
      />
      <SaveIndicator status={status} error={error} onRetry={() => void flush()} />
    </div>
  );
}

export default SessionDetails;
