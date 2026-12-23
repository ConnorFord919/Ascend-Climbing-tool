import type { Location } from "../types/location";

// Adds to the list, or updates entries already in it, keeping it sorted by name.
export function mergeLocations(current: Location[] | null, incoming: Location[]): Location[] {
  const ids = new Set(incoming.map(({ id }) => id));
  return [...(current ?? []).filter(({ id }) => !ids.has(id)), ...incoming].sort((a, b) =>
    a.name.localeCompare(b.name),
  );
}
