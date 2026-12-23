import type { Climb } from "../../types/climb";
import { findProjectStatus } from "../../utils/projectStatus";

// Marks a project, and whether it's finished or shelved. Shows nothing for other climbs.
function ProjectBadge({ climb }: { climb: Climb }) {
  if (!climb.isProject) {
    return null;
  }

  const { badge, badgeClass } = findProjectStatus(climb.projectStatus);
  return <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${badgeClass}`}>{badge}</span>;
}

export default ProjectBadge;
