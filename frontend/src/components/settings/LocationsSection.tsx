import { useEffect, useState } from "react";
import * as locationService from "../../services/locationService";
import type { Location } from "../../types/location";
import { mergeLocations } from "../../utils/locations";
import LocationDialog from "../locations/LocationDialog";

// The user's saved locations, shown below the profile form. Each is added or renamed in a popup.
function LocationsSection() {
  const [locations, setLocations] = useState<Location[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  // What the popup is for: a location to rename, "new", or null when it's closed.
  const [editing, setEditing] = useState<Location | "new" | null>(null);

  useEffect(() => {
    let cancelled = false;
    locationService
      .getLocations()
      .then((loaded) => {
        if (!cancelled) {
          setLocations(loaded);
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
  }, []);

  async function save(name: string) {
    const saved =
      editing === "new" || editing === null
        ? await locationService.addLocation(name)
        : await locationService.renameLocation(editing.id, name);
    setLocations((current) => mergeLocations(current, [saved]));
    // Browsers can force a popup closed, so by now another one may be open.
    setEditing((current) => (current === editing ? null : current));
  }

  return (
    <section aria-labelledby="my-locations" className="mt-6 rounded-lg border border-charcoal-brown-200 bg-white p-6 shadow-sm">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 id="my-locations" className="text-2xl font-bold">
          My locations
        </h2>
        {locations && (
          <button
            type="button"
            onClick={() => setEditing("new")}
            className="cursor-pointer rounded bg-periwinkle-600 px-4 py-2 font-semibold text-white hover:bg-periwinkle-700"
          >
            + Add location
          </button>
        )}
      </div>

      {error && (
        <p role="alert" className="rounded bg-red-100 px-3 py-2 text-red-700">
          {error}
        </p>
      )}
      {!locations && !error && <p className="text-charcoal-brown-600">Loading your locations…</p>}
      {locations?.length === 0 && (
        <p className="text-charcoal-brown-600">No locations yet. Add the crags and gyms you climb at.</p>
      )}
      {locations && locations.length > 0 && (
        <ul aria-label="Your locations" className="divide-y divide-charcoal-brown-200">
          {locations.map((location) => (
            <li key={location.id} className="flex items-center justify-between gap-4 py-3">
              <span className="min-w-0 wrap-break-word">{location.name}</span>
              <button
                type="button"
                aria-label={`Edit ${location.name}`}
                onClick={() => setEditing(location)}
                className="shrink-0 cursor-pointer text-periwinkle-600 hover:underline"
              >
                Edit
              </button>
            </li>
          ))}
        </ul>
      )}

      {editing && (
        <LocationDialog
          location={editing === "new" ? null : editing}
          onSave={save}
          onClose={() => setEditing(null)}
        />
      )}
    </section>
  );
}

export default LocationsSection;
