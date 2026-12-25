import { useEffect, useRef, useState } from "react";
import { LOCATION_NAME_RULES } from "../../config";
import * as locationService from "../../services/locationService";
import type { Location } from "../../types/location";
import { mergeLocations } from "../../utils/locations";
import Button from "../Button";
import { inputClass, labelClass } from "../formStyles";

// The option that opens the name field instead of picking a location.
const ADD_NEW = "new";

interface LocationSelectProps {
  label: string;
  value: number | null; // a location's id; null means no location
  onChange: (locationId: number | null) => void;
  // Loads the list again when it changes, for when another dropdown may have added to it.
  reloadKey?: unknown;
}

// A dropdown of the user's saved locations, which it loads itself. Its last option adds a new one.
function LocationSelect({ label, value, onChange, reloadKey }: LocationSelectProps) {
  const [locations, setLocations] = useState<Location[] | null>(null);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [isAdding, setIsAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [focusSelect, setFocusSelect] = useState(false);
  const container = useRef<HTMLDivElement>(null);

  // Adding takes a moment, and the parent's form may have changed by the time it's done.
  const latestOnChange = useRef(onChange);
  useEffect(() => {
    latestOnChange.current = onChange;
  }, [onChange]);

  useEffect(() => {
    let cancelled = false;
    locationService
      .getLocations()
      .then((loaded) => {
        if (!cancelled) {
          // Not replaced: a reload can finish after a location added since it started.
          setLocations((current) => mergeLocations(current, loaded));
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Could not load your locations.");
        }
      });

    return () => {
      cancelled = true;
    };
  }, [loadAttempt, reloadKey]);

  // Back to the dropdown, keeping keyboard focus here unless the user has moved on.
  function closeNewLocation() {
    // The Add button loses the focus to the page itself when it's disabled for the save.
    const focused = document.activeElement;
    setFocusSelect(focused === document.body || (container.current?.contains(focused) ?? false));
    setIsAdding(false);
  }

  async function addLocation(name: string) {
    const added = await locationService.addLocation(name);
    setLocations((current) => mergeLocations(current, [added]));
    latestOnChange.current(added.id);
    closeNewLocation();
  }

  return (
    <div ref={container} className="flex min-w-0 flex-col gap-1">
      {isAdding ? (
        <NewLocation onAdd={addLocation} onCancel={closeNewLocation} />
      ) : (
        <label className={labelClass}>
          {label}
          <select
            value={value ?? ""}
            onChange={(e) => {
              if (e.target.value === ADD_NEW) {
                setIsAdding(true);
              } else {
                onChange(e.target.value === "" ? null : Number(e.target.value));
              }
            }}
            disabled={!locations}
            autoFocus={focusSelect}
            className={inputClass}
          >
            <option value="">No location</option>
            {/* Until the list is here, don't let a set location look like "No location". */}
            {!locations && value !== null && <option value={value}>{error ? "Unavailable" : "Loading…"}</option>}
            {locations?.map((location) => (
              <option key={location.id} value={location.id}>
                {location.name}
              </option>
            ))}
            <option value={ADD_NEW}>+ Add new location…</option>
          </select>
        </label>
      )}
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}{" "}
          <button
            type="button"
            onClick={() => setLoadAttempt((attempt) => attempt + 1)}
            className="cursor-pointer font-semibold underline"
          >
            Retry
          </button>
        </p>
      )}
    </div>
  );
}

interface NewLocationProps {
  // Saves the location; a thrown Error's message is shown to the user.
  onAdd: (name: string) => Promise<void>;
  onCancel: () => void;
}

// Not a <form>, because it can sit inside one.
function NewLocation({ onAdd, onCancel }: NewLocationProps) {
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  // Stops a surrounding form from being submitted without the location being typed here.
  useEffect(() => {
    input.current?.setCustomValidity("Add this location first, or cancel it.");
  }, []);

  async function add() {
    if (isSaving) {
      return;
    }
    if (name.trim() === "") {
      setError("Enter a name for the location.");
      return;
    }

    setError(null);
    setIsSaving(true);
    try {
      await onAdd(name.trim());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add the location.");
      setIsSaving(false);
      // Disabling the Add button dropped its focus; go back to the name, which may need changing.
      if (document.activeElement === document.body) {
        input.current?.focus();
      }
    }
  }

  return (
    <>
      <label className={labelClass}>
        New location
        <input
          ref={input}
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault(); // would submit the surrounding form
              void add();
            }
          }}
          maxLength={LOCATION_NAME_RULES.maxLength}
          autoComplete="off"
          autoFocus
          className={inputClass}
        />
      </label>
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
      <div className="flex gap-4 text-sm">
        <Button variant="link" onClick={() => void add()} isLoading={isSaving} loadingLabel="Adding…">
          Add location
        </Button>
        {!isSaving && (
          <button type="button" onClick={onCancel} className="cursor-pointer text-charcoal-brown-600 hover:underline">
            Cancel new location
          </button>
        )}
      </div>
    </>
  );
}

export default LocationSelect;
