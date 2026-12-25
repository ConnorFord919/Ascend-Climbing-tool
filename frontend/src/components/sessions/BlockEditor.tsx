import { useState } from "react";
import { BLOCK_TEXT_RULES } from "../../config";
import { useAutosave } from "../../hooks/useAutosave";
import type { Block, SaveBlockRequest } from "../../types/session";
import AutoGrowTextarea from "../AutoGrowTextarea";
import ConfirmDialog from "../ConfirmDialog";
import { CrossIcon } from "../icons";
import PhotoThumbnail from "../photos/PhotoThumbnail";
import SaveIndicator from "./SaveIndicator";

// Somewhere a block can live: the general notes (id null) or one of the session's climbs.
export interface NoteSection {
  id: number | null;
  name: string;
}

// Notes are too valuable to drop either version, so leave both for the user to tidy up.
function keepBothTexts(saved: SaveBlockRequest, draft: SaveBlockRequest): SaveBlockRequest {
  const texts = saved.text === draft.text ? [saved.text] : [saved.text, draft.text];
  return { ...saved, text: texts.filter((text) => text.trim() !== "").join("\n\n--- Unsaved version ---\n") };
}

interface BlockEditorProps {
  block: Block;
  sections: NoteSection[];
  autoFocus: boolean;
  onSave: (request: SaveBlockRequest) => Promise<void>;
  onDelete: () => void;
}

// One text block, or a photo with its caption, saved as the user types.
function BlockEditor({ block, sections, autoFocus, onSave, onDelete }: BlockEditorProps) {
  const { initial, status, error, schedule, flush } = useAutosave<SaveBlockRequest>({
    key: `block.${block.id}`,
    saved: { sessionClimbId: block.sessionClimbId, text: block.text },
    save: onSave,
    merge: keepBothTexts,
  });
  const [draft, setDraft] = useState(initial);
  const [isConfirming, setIsConfirming] = useState(false);
  const isPhoto = block.type === "photo";
  const noun = isPhoto ? "photo" : "note";
  // Once a move is saved, this editor is replaced by one in the new section. Anything
  // typed in between would vanish from view, so pause typing until then.
  const isMoving = draft.sessionClimbId !== block.sessionClimbId && status !== "error";

  function update(changes: Partial<SaveBlockRequest>) {
    const next = { ...draft, ...changes };
    setDraft(next);
    schedule(next);
  }

  function moveTo(sectionIndex: string) {
    update({ sessionClimbId: sections[Number(sectionIndex)].id });
    // Moves share the text's save queue, so a slower text save can't undo one.
    void flush();
  }

  return (
    // One highlight around the whole block, so it's clear what belongs together. Photos are
    // always shaded, to set their captions apart from the notes around them.
    <div
      className={`rounded-lg p-1 has-[textarea:focus]:ring-2 has-[textarea:focus]:ring-periwinkle-300 ${
        isPhoto
          ? "border border-charcoal-brown-200 bg-charcoal-brown-50 hover:bg-charcoal-brown-100"
          : "border border-transparent hover:bg-charcoal-brown-50"
      }`}
    >
      {isPhoto && (
        <div className="px-2 pt-1">
          <PhotoThumbnail photo={block.photo} caption={draft.text} />
        </div>
      )}
      <AutoGrowTextarea
        aria-label={isPhoto ? "Caption" : "Note"}
        placeholder={isPhoto ? "Add a caption…" : "Write something…"}
        value={draft.text}
        onChange={(e) => update({ text: e.target.value })}
        onBlur={() => void flush()}
        readOnly={isMoving}
        autoFocus={autoFocus}
        maxLength={BLOCK_TEXT_RULES.maxLength}
        // The ring around the block shows the focus instead.
        className={`${isPhoto ? "min-h-8" : "min-h-16"} bg-transparent placeholder:text-charcoal-brown-500 focus:outline-none`}
      />
      <div className="flex min-h-6 flex-wrap items-center justify-end gap-3 px-2 text-sm text-charcoal-brown-600">
        <span className="mr-auto">
          <SaveIndicator status={status} error={error} onRetry={() => void flush()} />
        </span>
        {sections.length > 1 && (
          <select
            aria-label={`Move ${noun} to`}
            value=""
            disabled={isMoving}
            onChange={(e) => moveTo(e.target.value)}
            className="max-w-40 cursor-pointer rounded focus:ring-2 focus:ring-periwinkle-200 focus:outline-none"
          >
            <option value="" disabled>
              Move to…
            </option>
            {sections.map((section, index) =>
              section.id === draft.sessionClimbId ? null : (
                <option key={section.id ?? "general"} value={index}>
                  {section.name}
                </option>
              ),
            )}
          </select>
        )}
        <button
          type="button"
          aria-label={`Delete ${noun}`}
          title={`Delete ${noun}`}
          onClick={() => {
            if (!isPhoto && draft.text.trim() === "") {
              onDelete();
            } else {
              setIsConfirming(true);
            }
          }}
          className="cursor-pointer rounded p-1 hover:text-red-600 focus-visible:ring-2 focus-visible:ring-periwinkle-500 focus-visible:outline-none"
        >
          <CrossIcon />
        </button>
      </div>
      {isConfirming && (
        <ConfirmDialog
          title={`Delete this ${noun}?`}
          message="This can't be undone."
          confirmLabel={`Delete ${noun}`}
          onConfirm={onDelete}
          onClose={() => setIsConfirming(false)}
        />
      )}
    </div>
  );
}

export default BlockEditor;
