import { useEffect, useRef, useState } from "react";
import { BETA_MAP_RULES } from "../../config";
import { useAutosave } from "../../hooks/useAutosave";
import type { BetaMapNode, SaveNodeTextRequest } from "../../types/betaMap";
import { nodeDraftKey } from "../../utils/betaMap";
import AutoGrowTextarea from "../AutoGrowTextarea";
import { inputClass, labelClass } from "../formStyles";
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
  node: BetaMapNode;
  // Kept on the page while another node is shown, so a save that fails isn't forgotten.
  isHidden: boolean;
  // Saves anything still waiting, because the map is about to be edited.
  isClosing: boolean;
  // Saves the text and returns the node's new textRevision.
  onSave: (nodeId: string, request: SaveNodeTextRequest) => Promise<number>;
}

// The selected node's title and notes, saved as the user types. Give it the node as its key.
function NodePanel({ climbId, node, isHidden, isClosing, onSave }: NodePanelProps) {
  // The revision this editor's text is based on. Never taken from a newer map, or an edit
  // made elsewhere would be overwritten instead of noticed.
  const textRevision = useRef(node.textRevision);
  const { initial, status, error, schedule, flush } = useAutosave<NodeText>({
    key: nodeDraftKey(climbId, node.id),
    saved: { title: node.title, notes: node.notes },
    save: async (text) => {
      textRevision.current = await onSave(node.id, { ...text, textRevision: textRevision.current });
    },
    merge: keepBothNotes,
  });
  const [draft, setDraft] = useState(initial);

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

  return (
    <div hidden={isHidden} className="flex flex-col gap-4 [&[hidden]]:hidden">
      <label className={labelClass}>
        Title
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
    </div>
  );
}

export default NodePanel;
