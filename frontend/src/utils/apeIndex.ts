import type { UnitSystem } from "../types/account";
import { cmToInches } from "./units";

// Ape index: wingspan minus height, as shown to the user, e.g. "+5 cm" or "-2 in".
// In imperial it subtracts the whole inches the form displays, so it always agrees
// with the height and wingspan shown next to it.
export function formatApeIndex(heightCm: number, wingspanCm: number, unitSystem: UnitSystem): string {
  const isMetric = unitSystem === "metric";
  const difference = isMetric
    ? Math.round((wingspanCm - heightCm) * 10) / 10
    : cmToInches(wingspanCm) - cmToInches(heightCm);

  return `${difference > 0 ? "+" : ""}${difference} ${isMetric ? "cm" : "in"}`;
}
