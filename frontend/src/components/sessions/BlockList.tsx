import * as photoService from "../../services/photoService";
import type { Block, PhotoBlock, SaveBlockRequest } from "../../types/session";
import AddPhotoButton from "../photos/AddPhotoButton";
import BlockEditor, { type NoteSection } from "./BlockEditor";

export interface BlockActions {
  add: (sessionClimbId: number | null) => void;
  // Shows an uploaded photo, unless it already is.
  photoAdded: (block: PhotoBlock) => void;
  save: (blockId: number, request: SaveBlockRequest) => Promise<void>;
  remove: (blockId: number) => void;
}

interface BlockListProps {
  sessionId: number;
  // The climb these notes belong to; null for the general notes.
  sessionClimbId: number | null;
  blocks: Block[];
  sections: NoteSection[];
  // The block the user just added, which gets the cursor.
  newBlockId: number | null;
  actions: BlockActions;
}

const addButtonClass =
  "rounded border border-dashed border-charcoal-brown-300 px-3 py-1 text-sm text-charcoal-brown-600";

function BlockList({ sessionId, sessionClimbId, blocks, sections, newBlockId, actions }: BlockListProps) {
  return (
    <div className="flex flex-col gap-2">
      {blocks.map((block) => (
        <BlockEditor
          key={block.id}
          block={block}
          sections={sections}
          autoFocus={block.id === newBlockId}
          onSave={(request) => actions.save(block.id, request)}
          onDelete={() => actions.remove(block.id)}
        />
      ))}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => actions.add(sessionClimbId)}
          className={`${addButtonClass} cursor-pointer hover:bg-charcoal-brown-50`}
        >
          + Text
        </button>
        <AddPhotoButton
          className={addButtonClass}
          uploadsKey={`session.${sessionId}.${sessionClimbId ?? "general"}`}
          upload={(photo, uploadId) => photoService.addSessionPhoto(sessionId, sessionClimbId, photo, uploadId)}
          onAdded={actions.photoAdded}
        />
        {/* Placeholder: video uploads aren't built yet. */}
        <button type="button" disabled title="Coming soon" className={`${addButtonClass} opacity-60`}>
          + Video
        </button>
      </div>
    </div>
  );
}

export default BlockList;
