import { useEffect, useRef, useState } from "react";
import { BETA_MAP_RULES, PHOTO_LIMITS } from "../../config";
import { trackSave, useAutosave } from "../../hooks/useAutosave";
import type { BetaMap, BetaMapNode, SaveNodeTextRequest } from "../../types/betaMap";
import { nodeDraftKey } from "../../utils/betaMap";
import AutoGrowTextarea from "../AutoGrowTextarea";
import { inputClass, labelClass } from "../formStyles";
import NotePhotos from "../photos/NotePhotos";
import SaveIndicator from "../sessions/SaveIndicator";

type NodeText = Pick<BetaMapNode, "title" | "notes">;

// Changed elsewhere since: keep both notes for the user to tidy up, as in a session.
// There is only room for one title, so the other goes with the unsaved notes.
function keepBothNotes(saved: NodeText, draft: NodeText): NodeText {
  const isOtherTitle = saved.title.trim() !== "" && draft.title.trim() !== "" && draft.title !== saved.title;
  const unsaved = [isOtherTitle ? draft.title : "", saved.notes === draft.notes ? "" : draft.notes];
  const notes = [saved.notes, unsaved.filter((text) => text.trim() !== "").join("\n")];
  return {
    title: saved.title.trim() === "" ? draft.title : saved.title,
    // If this is too long, the server refuses it and the user can shorten it: cutting it
    // here would lose text without a word.
    notes: notes.filter((text) => text.trim() !== "").join("\n\n--- Unsaved version ---\n"),
  };
}

interface NodePanelProps {
  climbId: number;
  sessionId: number | null; // whose map it is; null for the starting version
  node: BetaMapNode;
  // Kept on the page while another node is shown, so a save that fails isn't forgotten.
  isHidden: boolean;
  // Saves anything still waiting, because the map is about to be edited.
  isClosing: boolean;
  // Saves the text and returns the node's new textRevision.
  onSave: (nodeId: string, request: SaveNodeTextRequest) => Promise<number>;
  onAddPhoto: (nodeId: string, photo: Blob, uploadId: string) => Promise<BetaMap>;
  // Shows the map with the added photo, which may have been added by an earlier visit.
  onPhotoAdded: (map: BetaMap) => void;
  // Shows the result itself.
  onDeletePhoto: (nodeId: string, photoId: number) => Promise<void>;
}

// The selected node's title, notes and photos, saved as the user types. Give it the node as its key.
function NodePanel({
  climbId,
  sessionId,
  node,
  isHidden,
  isClosing,
  onSave,
  onAddPhoto,
  onPhotoAdded,
  onDeletePhoto,
}: NodePanelProps) {
  const key = nodeDraftKey(climbId, sessionId, node.id);
  // The revision this editor's text is based on. Never taken from a newer map, or an edit
  // made elsewhere would be overwritten instead of noticed.
  const textRevision = useRef(node.textRevision);
  const { initial, status, error, schedule, flush } = useAutosave<NodeText>({
    key,
    saved: { title: node.title, notes: node.notes },
    save: async (text) => {
      textRevision.current = await onSave(node.id, { ...text, textRevision: textRevision.current });
    },
    merge: keepBothNotes,
  });
  const [draft, setDraft] = useState(initial);
  const [isDeleting, setIsDeleting] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);

  useEffect(() => {
    if (isClosing) {
      void flush();
    }
  }, [isClosing, flush]);

  function update(changes: Partial<NodeText>) {
    const next = { ...draft, ...changes };
    setDraft(next);
    schedule(next);
  }

  async function deletePhoto(photoId: number) {
    setIsDeleting(true);
    setPhotoError(null);
    try {
      await trackSave(onDeletePhoto(node.id, photoId));
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : "Could not delete the photo.");
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <div hidden={isHidden} className="flex flex-col gap-4 [&[hidden]]:hidden">
      <label className={labelClass}>
        Title (optional)
        <input
          value={draft.title}
          onChange={(e) => update({ title: e.target.value })}
          onBlur={() => void flush()}
          maxLength={BETA_MAP_RULES.titleMaxLength}
          autoComplete="off"
          placeholder="Such as: left heel hook"
          className={inputClass}
        />
      </label>
      <label className={labelClass}>
        Notes
        <AutoGrowTextarea
          value={draft.notes}
          onChange={(e) => update({ notes: e.target.value })}
          onBlur={() => void flush()}
          maxLength={BETA_MAP_RULES.notesMaxLength}
          placeholder="What works here?"
          className={`${inputClass} min-h-32`}
        />
      </label>
      <div className="min-h-6">
        <SaveIndicator status={status} error={error} onRetry={() => void flush()} />
      </div>
      {photoError && (
        <p role="alert" className="text-sm text-red-700">
          {photoError}
        </p>
      )}
      <NotePhotos
        photos={node.photos}
        limit={PHOTO_LIMITS.betaMapNode}
        caption="Move"
        deleteMessage="It is removed from this move. Older sessions keep theirs."
        isBusy={isDeleting}
        onDelete={(photoId) => void deletePhoto(photoId)}
        uploadsKey={key}
        upload={(file, uploadId) => onAddPhoto(node.id, file, uploadId)}
        onAdded={onPhotoAdded}
      />
    </div>
  );
}

export default NodePanel;
