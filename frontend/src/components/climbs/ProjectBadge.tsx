import type { Climb } from "../../types/climb";

// Marks a project, and whether it's finished. Shows nothing for other climbs.
function ProjectBadge({ climb }: { climb: Climb }) {
  if (!climb.isProject) {
    return null;
  }

  const isCompleted = climb.projectStatus === "sent";
  return (
    <span
      className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${
        isCompleted ? "bg-frozen-water-100 text-frozen-water-900" : "bg-royal-orchid-100 text-royal-orchid-800"
      }`}
    >
      {isCompleted ? "Completed project" : "Project"}
    </span>
  );
}

export default ProjectBadge;
