import type { RefObject } from "react";
import type { Climb, ProjectStatus } from "../../types/climb";
import { PROJECT_STATUSES } from "../../utils/projectStatus";

interface ProjectStatusTabsProps {
  projects: Climb[]; // all of them, for the counts
  selected: ProjectStatus;
  selectedRef: RefObject<HTMLButtonElement | null>; // the selected tab's button
  onSelect: (status: ProjectStatus) => void;
}

// One coloured tile per status; the selected one is filled in.
function ProjectStatusTabs({ projects, selected, selectedRef, onSelect }: ProjectStatusTabsProps) {
  return (
    <div role="group" aria-label="Project status" className="grid grid-cols-3 gap-2 sm:gap-4">
      {PROJECT_STATUSES.map(({ value, label, tabClass, selectedTabClass }) => {
        const isSelected = value === selected;
        return (
          <button
            key={value}
            ref={isSelected ? selectedRef : undefined}
            type="button"
            aria-pressed={isSelected}
            onClick={() => onSelect(value)}
            className={`flex min-w-0 cursor-pointer flex-col rounded-lg border-2 px-3 py-2 text-left font-semibold sm:flex-row sm:items-center sm:justify-between sm:px-4 sm:py-3 ${
              isSelected ? selectedTabClass : tabClass
            }`}
          >
            <span className="text-sm sm:text-base">{label}</span>{" "}
            <span className="text-xl sm:text-2xl">
              {projects.filter((project) => project.projectStatus === value).length}
            </span>
          </button>
        );
      })}
    </div>
  );
}

export default ProjectStatusTabs;
