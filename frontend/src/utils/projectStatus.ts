import type { ProjectStatus } from "../types/climb";

interface ProjectStatusStyle {
  value: ProjectStatus;
  label: string;
  badge: string; // the text of ProjectBadge
  badgeClass: string;
  tabClass: string;
  selectedTabClass: string;
}

// In the order the tabs are shown.
export const PROJECT_STATUSES: ProjectStatusStyle[] = [
  {
    value: "active",
    label: "Ongoing",
    badge: "Project",
    badgeClass: "bg-periwinkle-100 text-periwinkle-800",
    tabClass: "border-periwinkle-200 bg-periwinkle-50 text-periwinkle-800 hover:border-periwinkle-500",
    selectedTabClass: "border-periwinkle-600 bg-periwinkle-600 text-white",
  },
  {
    value: "sent",
    label: "Completed",
    badge: "Completed project",
    badgeClass: "bg-frozen-water-100 text-frozen-water-900",
    tabClass: "border-frozen-water-600 bg-frozen-water-50 text-frozen-water-900 hover:border-frozen-water-800",
    selectedTabClass: "border-frozen-water-800 bg-frozen-water-800 text-white",
  },
  {
    value: "shelved",
    label: "Shelved",
    badge: "Shelved project",
    badgeClass: "bg-amethyst-100 text-amethyst-800",
    tabClass: "border-amethyst-200 bg-amethyst-50 text-amethyst-800 hover:border-amethyst-500",
    selectedTabClass: "border-amethyst-600 bg-amethyst-600 text-white",
  },
];

// Anything unknown, such as a mistyped address, counts as ongoing.
export function findProjectStatus(value: string | null): ProjectStatusStyle {
  return PROJECT_STATUSES.find((status) => status.value === value) ?? PROJECT_STATUSES[0];
}
