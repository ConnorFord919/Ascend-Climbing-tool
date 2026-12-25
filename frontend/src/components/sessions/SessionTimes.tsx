import { useId, useState, type FocusEvent } from "react";
import { SESSION_DURATION_RULES } from "../../config";
import type { Session } from "../../types/session";
import { formatDuration, formatTimeRange, parseDuration } from "../../utils/sessionTime";
import Toggle from "../Toggle";
import SessionTimeline from "./SessionTimeline";

const LENGTH_CHANGES = [
  { label: "-1 hour", minutes: -60 },
  { label: "-30 minutes", minutes: -30 },
  { label: "+30 minutes", minutes: 30 },
  { label: "+1 hour", minutes: 60 },
];

// Where the timeline starts out when it is switched on with nothing to go by.
const DEFAULT_START = "12:00";
const DEFAULT_LENGTH = 120;

type Times = Pick<Session, "durationMinutes" | "startTime">;

interface SessionTimesProps extends Times {
  // Only called with times that can be saved.
  onChange: (times: Times) => void;
}

function toFields(length: number | null, start: string | null) {
  return {
    length,
    start,
    hours: length === null ? "" : String(Math.floor(length / 60)),
    minutes: length === null ? "" : String(length % 60),
  };
}

// How long the session was and, if the user wants, when. The length and start are what is
// saved; the end follows from them.
function SessionTimes({ durationMinutes, startTime, onChange }: SessionTimesProps) {
  const errorId = useId();
  // `length` is the last valid one. The hours and minutes are as typed, so they may be
  // unfinished or invalid.
  const [fields, setFields] = useState(() => toFields(durationMinutes ?? null, startTime ?? null));
  // Put back if the timeline is switched off and on again.
  const [lastStart, setLastStart] = useState(DEFAULT_START);
  const { length, start, hours, minutes } = fields;
  const isInvalid = parseDuration(hours, minutes) === "invalid";

  // `typed` keeps the text being edited, which mustn't change under the user.
  function apply(newLength: number | null, newStart: string | null, typed: Partial<typeof fields> = {}) {
    setFields({ ...toFields(newLength, newStart), ...typed });
    onChange({ durationMinutes: newLength, startTime: newStart });
  }

  function changeText(typed: { hours: string; minutes: string }) {
    const parsed = parseDuration(typed.hours, typed.minutes);
    if (typeof parsed === "number") {
      apply(parsed, start, typed);
    } else {
      // Blank may only be on the way to a new length, so handleLengthBlur decides.
      setFields({ ...fields, ...typed });
    }
  }

  function handleLengthBlur(event: FocusEvent) {
    // Still the active element: only the window lost focus, not the field.
    if (event.currentTarget.contains(event.relatedTarget) || document.activeElement === event.target) {
      return;
    }
    const parsed = parseDuration(hours, minutes);
    if (typeof parsed === "number") {
      setFields(toFields(parsed, start)); // 90 minutes becomes 1 h 30 min
    } else if (parsed === null && length !== null) {
      apply(null, null); // cleared, and a start needs a length
    } else if (parsed === null) {
      setFields(toFields(null, null));
    }
  }

  function toggleTimeline(isOn: boolean) {
    // The text boxes may have just been blanked and not left yet.
    const kept = parseDuration(hours, minutes) === null ? null : length;
    if (isOn) {
      apply(kept ?? DEFAULT_LENGTH, lastStart);
    } else {
      setLastStart(start ?? DEFAULT_START);
      apply(kept, null);
    }
  }

  const textBoxes = [
    { label: "Hours", unit: "hours", value: hours, change: (text: string) => changeText({ hours: text, minutes }) },
    { label: "Minutes", unit: "minutes", value: minutes, change: (text: string) => changeText({ hours, minutes: text }) },
  ];

  return (
    <div role="group" aria-label="Session time" className="flex flex-col gap-4 text-sm">
      {/* The switch counts as part of the length fields: if moving to it from blank ones cleared
          the times, it would already be off, and using it would switch it back on. */}
      <div onBlur={handleLengthBlur} className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div role="group" aria-label="Session duration" className="flex flex-col gap-1">
          <span className="font-medium">Session duration</span>
          <div className="flex gap-3">
            {textBoxes.map(({ label, unit, value, change }) => (
              <label
                key={label}
                className="flex cursor-text items-baseline gap-1.5 rounded bg-charcoal-brown-50 px-3 py-1.5 text-charcoal-brown-600 focus-within:bg-charcoal-brown-100 hover:bg-charcoal-brown-100"
              >
                <input
                  aria-label={label}
                  inputMode="numeric"
                  autoComplete="off"
                  maxLength={4}
                  placeholder="0"
                  value={value}
                  onChange={(e) => change(e.target.value)}
                  aria-invalid={isInvalid}
                  aria-describedby={isInvalid ? errorId : undefined}
                  className="w-10 border-b border-transparent bg-transparent text-right text-lg font-semibold text-charcoal-brown-900 placeholder:text-charcoal-brown-400 focus:border-periwinkle-500 focus:outline-none"
                />
                {unit}
              </label>
            ))}
          </div>
        </div>
        {/* For Safari, as with the buttons below. */}
        <div onMouseDown={(e) => e.preventDefault()}>
          <Toggle label="Set specific times" checked={start !== null} onChange={toggleTimeline} />
        </div>
      </div>

      {isInvalid && (
        <p id={errorId} role="alert" className="text-red-700">
          Length must be whole hours and minutes, from 1 minute to 24 hours.
        </p>
      )}

      {start !== null && length !== null && (
        <SessionTimeline
          start={start}
          durationMinutes={length}
          onChange={(newStart, newLength) => apply(newLength, newStart)}
        />
      )}

      <div role="group" aria-label="Change the duration" className="flex flex-wrap justify-center gap-2">
        {LENGTH_CHANGES.map((change) => {
          const newLength = (length ?? 0) + change.minutes;
          return (
            <button
              key={change.label}
              type="button"
              disabled={newLength < SESSION_DURATION_RULES.minMinutes || newLength > SESSION_DURATION_RULES.maxMinutes}
              // Safari doesn't focus a clicked button, so the text boxes would think they had
              // been left, and clear the times if they were blank.
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => apply(newLength, start)}
              className="cursor-pointer rounded-full border border-charcoal-brown-300 px-3 py-1 hover:bg-charcoal-brown-50 disabled:cursor-default disabled:opacity-50"
            >
              {change.label}
            </button>
          );
        })}
      </div>

      {length !== null && (
        <p className="text-center text-base font-medium text-charcoal-brown-700">
          {formatDuration(length)}
          {start !== null && ` · ${formatTimeRange(start, length)}`}
        </p>
      )}
    </div>
  );
}

export default SessionTimes;
