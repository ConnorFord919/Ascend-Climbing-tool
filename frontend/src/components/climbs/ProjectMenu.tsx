import { useState } from "react";
import { trackSave, waitForSaves } from "../../hooks/useAutosave";
import { climbUploadsKey, useIsUploading } from "../../hooks/usePhotoUploads";
import * as climbService from "../../services/climbService";
import type { Climb, ProjectStatus, SettableProjectStatus } from "../../types/climb";
import type { ClimbTimelineEntry } from "../../types/session";
import DropdownMenu from "../DropdownMenu";
import { menuItemClass } from "../formStyles";
import Spinner from "../Spinner";
import DeleteProject from "./DeleteProject";

// Where each status can go. Nothing leads to "sent": only a send in a session completes a
// project, so a completed one can't be shelved by mistake either.
const MOVES: Record<ProjectStatus, { label: string; to: SettableProjectStatus }> = {
  active: { label: "Shelve", to: "shelved" },
  shelved: { label: "Move to ongoing", to: "active" },
  sent: { label: "Reopen", to: "active" },
};

interface ProjectMenuProps {
  climb: Climb;
  // The climb's sessions, if the page has them; otherwise they're loaded before a delete.
  entries?: ClimbTimelineEntry[];
  // onChanged is also called when a deleted project stays as a non-project.
  // These can be called after the menu itself has gone from the page.
  onChanged: (climb: Climb) => void;
  onDeleted: () => void;
  // Null when something new is tried, to clear the last error.
  onError: (message: string | null) => void;
}

// The dropdown that shelves, reopens or deletes a project, or makes an unsent climb into one.
function ProjectMenu({ climb, entries, onChanged, onDeleted, onError }: ProjectMenuProps) {
  const [isBusy, setIsBusy] = useState(false);
  const [confirming, setConfirming] = useState<ClimbTimelineEntry[] | null>(null);
  // A photo that arrived after the climb was deleted would be stored but shown nowhere.
  const isUploading = useIsUploading(climbUploadsKey(climb.id));
  const move = climb.projectStatus && MOVES[climb.projectStatus];

  async function run(action: () => Promise<void>, fallback: string) {
    onError(null);
    setIsBusy(true);
    try {
      await action();
    } catch (err) {
      onError(err instanceof Error ? err.message : fallback);
    } finally {
      setIsBusy(false);
    }
  }

  // Changes are tracked, so a list opened meanwhile loads with them made.
  const changeStatus = () =>
    run(
      async () =>
        onChanged(
          await trackSave(
            move ? climbService.updateProjectStatus(climb.id, move.to) : climbService.makeProject(climb.id),
          ),
        ),
      "Could not update the climb.",
    );

  const askToDelete = () =>
    run(async () => {
      let sessions = entries;
      if (!sessions) {
        await waitForSaves();
        sessions = (await climbService.getClimbTimeline(climb.id)).entries;
      }
      if (!climb.isProject && sessions.length > 0) {
        throw new Error(`${climb.name} is in a session. Remove it from its sessions before deleting it.`);
      }
      setConfirming(sessions);
    }, "Could not load the climb.");

  const deleteClimb = (sessions: ClimbTimelineEntry[]) =>
    run(async () => {
      await trackSave(climb.isProject ? climbService.deleteProject(climb.id) : climbService.deleteClimb(climb.id));
      // Matches ClimbService.DeleteProjectAsync: only a climb in no session is really deleted,
      // and one that has been sent is left to the logbook.
      if (sessions.length > 0 && !sessions.some((entry) => entry.sent)) {
        onChanged({ ...climb, isProject: false, projectStatus: null });
      } else {
        onDeleted();
      }
    }, "Could not delete the climb.");

  return (
    <>
      <DropdownMenu
        buttonLabel={`Options for ${climb.name}`}
        isBusy={isBusy}
        buttonClass="flex size-9 cursor-pointer items-center justify-center rounded text-xl font-bold text-charcoal-brown-700 hover:bg-charcoal-brown-100"
        button={() => (isBusy ? <Spinner size="sm" /> : <span aria-hidden="true">⋯</span>)}
      >
        <li>
          <button
            type="button"
            disabled={isBusy}
            onClick={() => void changeStatus()}
            className={menuItemClass}
          >
            {move ? move.label : "Make project"}
          </button>
        </li>
        <li>
          <button
            type="button"
            disabled={isBusy || isUploading}
            onClick={() => void askToDelete()}
            className={`${menuItemClass} text-red-700`}
          >
            Delete
          </button>
        </li>
      </DropdownMenu>
      {confirming && (
        <DeleteProject
          climb={climb}
          entries={confirming}
          onConfirm={() => void deleteClimb(confirming)}
          onClose={() => setConfirming(null)}
        />
      )}
    </>
  );
}

export default ProjectMenu;
