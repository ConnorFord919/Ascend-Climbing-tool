import type { Climb, ProjectStatus } from "../types/climb";

// The tabs on ProjectsPage: one per status, and one for unsent climbs that aren't projects.
export type ProjectTab = ProjectStatus | "nonProject";

interface ProjectTabStyle {
  value: ProjectTab;
  label: string;
  tabClass: string;
  selectedTabClass: string;
}

interface ProjectStatusStyle extends ProjectTabStyle {
  value: ProjectStatus;
  badge: string; // the text of ProjectBadge
  badgeClass: string;
}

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

// In the order they are shown.
export const PROJECT_TABS: ProjectTabStyle[] = [
  ...PROJECT_STATUSES,
  {
    value: "nonProject",
    label: "Non-projects",
    tabClass:
      "border-charcoal-brown-300 bg-charcoal-brown-50 text-charcoal-brown-800 hover:border-charcoal-brown-500",
    selectedTabClass: "border-charcoal-brown-700 bg-charcoal-brown-700 text-white",
  },
];

// Anything unknown, such as a mistyped address, is the first tab.
export function findProjectTab(value: string | null): ProjectTabStyle {
  return PROJECT_TABS.find((tab) => tab.value === value) ?? PROJECT_TABS[0];
}

// The tab an unsent climb or a project is listed under.
export function projectTabOf(climb: Climb): ProjectTab {
  return climb.projectStatus ?? "nonProject";
}

export function findProjectStatus(value: string | null): ProjectStatusStyle {
  return PROJECT_STATUSES.find((status) => status.value === value) ?? PROJECT_STATUSES[0];
}
