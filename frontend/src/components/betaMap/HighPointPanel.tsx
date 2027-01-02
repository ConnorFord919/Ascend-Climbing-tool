import { useRef, useState } from "react";
import { HIGH_POINT_RULES, PHOTO_LIMITS } from "../../config";
import { trackSave, useAutosave, waitForSaves } from "../../hooks/useAutosave";
import { useIsUploading } from "../../hooks/usePhotoUploads";
import { ApiError } from "../../services/apiError";
import * as betaMapService from "../../services/betaMapService";
import { getDraft } from "../../services/draftStorage";
import * as highPointService from "../../services/highPointService";
import * as photoService from "../../services/photoService";
import type { HighPoint } from "../../types/betaMap";
import AutoGrowTextarea from "../AutoGrowTextarea";
import Button from "../Button";
import ConfirmDialog from "../ConfirmDialog";
import { inputClass, labelClass } from "../formStyles";
import NotePhotos from "../photos/NotePhotos";
import SaveIndicator from "../sessions/SaveIndicator";
import HighPointSection from "./HighPointSection";

interface NoteText {
  note: string;
}

// Changed elsewhere since: keep both for the user to tidy up, as in a session.
const keepBothNotes = (saved: NoteText, draft: NoteText): NoteText => ({
  note: [saved.note, draft.note].filter((text) => text.trim() !== "").join("\n\n--- Unsaved version ---\n"),
});

interface HighPointPanelProps {
  climbId: number;
  sessionId: number;
  highPoint: HighPoint | null;
  // With changes that have arrived but not been rendered yet, for after waiting for a save.
  getHighPoint: () => HighPoint | null;
  markedName: string | null; // the marked node, if the map has one
  selectedId: string | null;
  isOpen: boolean;
  onToggle: () => void;
  takesFocus: boolean;
  // Only what was changed, so that a slow answer can't undo something newer.
  onChanged: (changes: Partial<HighPoint>) => void;
  // It was changed elsewhere.
  onConflict: () => void;
}

// Marks the selected node as the highpoint, and edits the highpoint's note and photos. Every
// change is saved at once, apart from the map's own. Give it a new key to load it again.
function HighPointPanel({
  climbId,
  sessionId,
  highPoint,
  getHighPoint,
  markedName,
  selectedId,
  isOpen,
  onToggle,
  takesFocus,
  onChanged,
  onConflict,
}: HighPointPanelProps) {
  const key = `highPoint.${climbId}.${sessionId}`;
  const isUploading = useIsUploading(key);
  // The revision this editor's note is based on. Never taken from a newer map, or an edit
  // made elsewhere would be overwritten instead of noticed.
  const textRevision = useRef(highPoint?.textRevision ?? 0);
  // Notes that were sent without an answer, so any may have been saved.
  const unanswered = useRef<string[]>([]);
  const [isBusy, setIsBusy] = useState(false);
  const [isAskingToMove, setIsAskingToMove] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const { initial, status, error, schedule, flush } = useAutosave<NoteText>({
    key,
    saved: { note: highPoint?.note ?? "" },
    save: async ({ note }) => {
      try {
        const saved = await sendNote(note);
        textRevision.current = saved.textRevision;
        unanswered.current = [];
        onChanged({ note: saved.note, textRevision: saved.textRevision });
      } catch (err) {
        if (!(err instanceof ApiError) || err.status === undefined) {
          unanswered.current = [...unanswered.current, note];
        }
        noticeConflict(err);
        throw err;
      }
    },
    merge: keepBothNotes,
  });
  const [note, setNote] = useState(initial.note);

  function noticeConflict(err: unknown) {
    if (err instanceof ApiError && (err.status === 409 || err.status === 404)) {
      onConflict();
    }
  }

  // If an earlier try was saved but its answer got lost, the conflict is with ourselves.
  async function sendNote(text: string): Promise<HighPoint> {
    try {
      return await highPointService.saveHighPointNote(climbId, sessionId, {
        note: text,
        textRevision: textRevision.current,
      });
    } catch (err) {
      if (!(err instanceof ApiError && err.status === 409) || unanswered.current.length === 0) {
        throw err;
      }
      const stored = (await betaMapService.getBetaMap(climbId, sessionId)).highPoint;
      if (!stored || !unanswered.current.includes(stored.note)) {
        throw err;
      }
      return highPointService.saveHighPointNote(climbId, sessionId, { note: text, textRevision: stored.textRevision });
    }
  }

  async function run(action: () => Promise<void>) {
    setIsBusy(true);
    setActionError(null);
    try {
      await action();
    } catch (err) {
      noticeConflict(err);
      setActionError(err instanceof Error ? err.message : "Could not save the highpoint.");
    } finally {
      setIsBusy(false);
    }
  }

  const mark = (nodeId: string | null) =>
    run(async () => {
      // A note or photo still on its way belongs to the highpoint as it was.
      await flush();
      await waitForSaves();
      if (getDraft(key) !== null) {
        throw new Error("The highpoint's note isn't saved yet, so the mark wasn't changed.");
      }
      const current = getHighPoint();
      const saved = await trackSave(
        highPointService.markHighPoint(climbId, sessionId, {
          nodeId,
          currentNodeId: current?.nodeId ?? null,
          currentPhotoIds: (current?.photos ?? []).map(({ id }) => id),
          textRevision: textRevision.current,
        }),
      );
      textRevision.current = saved.textRevision;
      setNote(saved.note);
      onChanged(saved);
    });

  const deletePhoto = (photoId: number) =>
    run(async () => {
      const saved = await trackSave(highPointService.deleteHighPointPhoto(climbId, sessionId, photoId));
      onChanged({ photos: saved.photos });
    });

  const photos = highPoint?.photos ?? [];
  const isSelectedMarked = markedName !== null && selectedId === highPoint?.nodeId;

  function askToMark() {
    if (markedName !== null && (note.trim() !== "" || photos.length > 0 || isUploading)) {
      setIsAskingToMove(true);
    } else {
      void mark(selectedId);
    }
  }

  return (
    <>
      {selectedId !== null &&
        (isSelectedMarked ? (
          <Button variant="secondary" onClick={() => void mark(null)} isLoading={isBusy} loadingLabel="Saving…">
            Remove highpoint mark
          </Button>
        ) : (
          <Button variant="secondary" onClick={askToMark} isLoading={isBusy} loadingLabel="Saving…">
            Mark as highpoint
          </Button>
        ))}
      {actionError && (
        <p role="alert" className="text-sm text-red-700">
          {actionError}
        </p>
      )}

      {/* Opens by itself if the note can't be saved, which would otherwise go unseen. */}
      <HighPointSection isOpen={isOpen || status === "error"} onToggle={onToggle} takesFocus={takesFocus}>
        <p className="wrap-break-word text-charcoal-brown-600">
          {markedName ?? "No move is marked. You can describe the highpoint here instead."}
        </p>
        <label className={labelClass}>
          Highpoint note
          <AutoGrowTextarea
            value={note}
            readOnly={isBusy}
            onChange={(e) => {
              setNote(e.target.value);
              schedule({ note: e.target.value });
            }}
            onBlur={() => void flush()}
            maxLength={HIGH_POINT_RULES.noteMaxLength}
            placeholder="How far did you get?"
            className={`${inputClass} min-h-24`}
          />
        </label>
        <div className="min-h-6">
          <SaveIndicator status={status} error={error} onRetry={() => void flush()} />
        </div>
        <NotePhotos
          photos={photos}
          limit={PHOTO_LIMITS.highPoint}
          caption="Highpoint"
          deleteMessage="It is removed from the highpoint. Earlier sessions keep theirs."
          isBusy={isBusy}
          onDelete={(photoId) => void deletePhoto(photoId)}
          uploadsKey={key}
          upload={(file, uploadId) => photoService.addHighPointPhoto(climbId, sessionId, file, uploadId)}
          onAdded={(added) => onChanged({ photos: added.photos })}
        />
      </HighPointSection>

      {isAskingToMove && (
        <ConfirmDialog
          title="Set a new highpoint?"
          message="The current highpoint's note and any photo are cleared, ready for the new one. Earlier sessions keep theirs."
          confirmLabel="Set highpoint"
          onConfirm={() => void mark(selectedId)}
          onClose={() => setIsAskingToMove(false)}
        />
      )}
    </>
  );
}

export default HighPointPanel;
