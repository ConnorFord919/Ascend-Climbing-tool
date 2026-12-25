import { useState } from "react";
import type { Conditions } from "../../types/session";
import { CONDITION_CATEGORIES, selectedTags } from "../../utils/conditions";
import Dialog from "../Dialog";
import ConditionTags from "./ConditionTags";

interface ConditionsDialogProps {
  conditions: Conditions;
  onApply: (conditions: Conditions) => void;
  // Called for every way of closing it, including after onApply.
  onClose: () => void;
}

// Picks up to one tag per category. Nothing changes in the session until it is applied.
function ConditionsDialog({ conditions, onApply, onClose }: ConditionsDialogProps) {
  const [selected, setSelected] = useState<Conditions>({
    temperature: conditions.temperature,
    humidity: conditions.humidity,
    friction: conditions.friction,
  });
  const isEditing = selectedTags(conditions).length > 0;
  const isEmpty = selectedTags(selected).length === 0;

  return (
    <Dialog label="Conditions" onClose={onClose}>
      <div className="flex flex-col gap-4 rounded-lg bg-white p-5 text-charcoal-brown-900 shadow-sm">
        <h2 className="text-xl font-bold">Conditions</h2>

        {CONDITION_CATEGORIES.map(({ key, label, tags }) => (
          <div key={key} role="group" aria-label={label}>
            <h3 className="mb-2 text-sm font-semibold text-charcoal-brown-600">{label}</h3>
            <div className="flex flex-wrap gap-2">
              {tags.map((tag) => {
                const isSelected = selected[key] === tag.value;
                return (
                  <button
                    key={tag.value}
                    type="button"
                    aria-pressed={isSelected}
                    // Replaces the category's other tag; choosing the same one again takes it off.
                    onClick={() => setSelected({ ...selected, [key]: isSelected ? null : tag.value })}
                    className={`cursor-pointer rounded-full px-3 py-1 text-sm font-medium ring-offset-2 hover:ring-2 hover:ring-charcoal-brown-300 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-periwinkle-500 aria-pressed:ring-2 aria-pressed:ring-charcoal-brown-900 ${tag.colorClass}`}
                  >
                    {tag.label}
                  </button>
                );
              })}
            </div>
          </div>
        ))}

        <div className="flex min-h-16 flex-col gap-2 border-t border-charcoal-brown-200 pt-3">
          <h3 className="text-sm font-semibold text-charcoal-brown-600">Added tags</h3>
          <ConditionTags label="Added tags" conditions={selected} />
          {isEmpty && <p className="text-sm text-charcoal-brown-600">None yet. Pick up to one of each.</p>}
        </div>

        <div className="flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded border border-charcoal-brown-300 px-4 py-2 font-semibold hover:bg-charcoal-brown-50"
          >
            Cancel
          </button>
          <button
            type="button"
            // Taking every tag off is a change too, if there were some.
            disabled={isEmpty && !isEditing}
            onClick={() => {
              onClose();
              onApply(selected);
            }}
            className="cursor-pointer rounded bg-periwinkle-600 px-4 py-2 font-semibold text-white hover:bg-periwinkle-700 disabled:cursor-default disabled:opacity-60"
          >
            {isEditing ? "Update conditions" : "Add conditions"}
          </button>
        </div>
      </div>
    </Dialog>
  );
}

export default ConditionsDialog;
