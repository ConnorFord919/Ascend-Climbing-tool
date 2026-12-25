import type { Conditions } from "../types/session";

export interface ConditionTag {
  value: string;
  label: string; // under its category's heading
  fullLabel: string; // on its own
  colorClass: string;
}

interface ConditionCategory {
  key: keyof Conditions;
  label: string;
  tags: ConditionTag[];
}

// Checks that every tag is one the API knows for that category.
function category<K extends keyof Conditions>(
  key: K,
  label: string,
  tags: (ConditionTag & { value: NonNullable<Conditions[K]> })[],
): ConditionCategory {
  return { key, label, tags };
}

// Each category has its own colours, which change along its scale.
export const CONDITION_CATEGORIES: ConditionCategory[] = [
  category("temperature", "Temperature", [
    { value: "cold", label: "Cold", fullLabel: "Cold", colorClass: "bg-periwinkle-600 text-white" },
    { value: "cool", label: "Cool", fullLabel: "Cool", colorClass: "bg-periwinkle-200 text-periwinkle-900" },
    {
      value: "moderate",
      label: "Moderate",
      fullLabel: "Moderate temperature",
      colorClass: "bg-amethyst-200 text-amethyst-900",
    },
    { value: "warm", label: "Warm", fullLabel: "Warm", colorClass: "bg-royal-orchid-200 text-royal-orchid-900" },
    { value: "hot", label: "Hot", fullLabel: "Hot", colorClass: "bg-royal-orchid-600 text-white" },
  ]),
  category("humidity", "Humidity", [
    { value: "dry", label: "Dry", fullLabel: "Dry", colorClass: "bg-frozen-water-100 text-frozen-water-900" },
    {
      value: "moderate",
      label: "Moderate",
      fullLabel: "Moderate humidity",
      colorClass: "bg-frozen-water-300 text-frozen-water-900",
    },
    { value: "humid", label: "Humid", fullLabel: "Humid", colorClass: "bg-frozen-water-800 text-white" },
  ]),
  category("friction", "Friction", [
    { value: "good", label: "Good", fullLabel: "Good friction", colorClass: "bg-charcoal-brown-700 text-white" },
    {
      value: "average",
      label: "Average",
      fullLabel: "Average friction",
      colorClass: "bg-charcoal-brown-300 text-charcoal-brown-900",
    },
    {
      value: "poor",
      label: "Poor",
      fullLabel: "Poor friction",
      colorClass: "bg-charcoal-brown-100 text-charcoal-brown-800",
    },
  ]),
];

// The tags that are set, in the order of the categories.
export function selectedTags(conditions: Conditions): ConditionTag[] {
  return CONDITION_CATEGORIES.flatMap(({ key, tags }) => tags.filter((tag) => tag.value === conditions[key]));
}
