import type { Climb } from "../../types/climb";
import type { ClimbTimelineEntry } from "../../types/session";
import ConfirmDialog from "../ConfirmDialog";

// What goes and what stays. Matches ClimbService.DeleteProjectAsync.
function consequences(entries: ClimbTimelineEntry[]): string {
  if (entries.length === 0) {
    return "The climb and its photos will be deleted. This can't be undone.";
  }
  if (entries.some((entry) => entry.sent)) {
    return "It will no longer be a project. The climb stays in your logbook with its photos, and your session notes are kept.";
  }
  return "Photos you added to the project itself will be deleted. Your sessions keep the climb, with their notes and photos, but it will no longer be a project. This can't be undone.";
}

interface DeleteProjectProps {
  climb: Climb;
  entries: ClimbTimelineEntry[]; // the climb's sessions, which decide what is kept
  onConfirm: () => void;
  onClose: () => void;
}

// Asks before a project is deleted, saying what that will do.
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
