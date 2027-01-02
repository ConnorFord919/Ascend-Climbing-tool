import type { Climb } from "../../types/climb";
import type { ClimbTimelineEntry } from "../../types/session";
import ConfirmDialog from "../ConfirmDialog";

// What goes and what stays. Matches DeleteProjectAsync and DeleteClimbAsync in ClimbService.
function consequences(entries: ClimbTimelineEntry[]): string {
  if (entries.length === 0) {
    return "The climb, its photos and its beta map will be deleted. This can't be undone.";
  }
  if (entries.some((entry) => entry.sent)) {
    return "It will no longer be a project. The climb stays in your logbook with its photos, and your session notes are kept. Its beta map and highpoint are hidden.";
  }
  return "It will no longer be a project. The climb moves to your non-projects with its photos, and your session notes are kept. Its beta map and highpoint are hidden unless you make it a project again.";
}

interface DeleteProjectProps {
  climb: Climb;
  entries: ClimbTimelineEntry[]; // the climb's sessions, which decide what is kept
  onConfirm: () => void;
  onClose: () => void;
}

// Asks before a project or other climb is deleted, saying what that will do.
function DeleteProject({ climb, entries, onConfirm, onClose }: DeleteProjectProps) {
  return (
    <ConfirmDialog
      title={`Delete ${climb.name}?`}
      message={consequences(entries)}
      confirmLabel="Delete"
      onConfirm={onConfirm}
      onClose={onClose}
    />
  );
}

export default DeleteProject;
