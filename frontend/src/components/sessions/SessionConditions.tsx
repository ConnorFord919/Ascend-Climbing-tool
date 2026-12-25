import { useState } from "react";
import type { Conditions } from "../../types/session";
import { selectedTags } from "../../utils/conditions";
import ConditionsDialog from "./ConditionsDialog";
import ConditionTags from "./ConditionTags";

interface SessionConditionsProps {
  conditions: Conditions;
  onChange: (conditions: Conditions) => void;
}

// The session's condition tags, and the button that opens the popup to choose them.
function SessionConditions({ conditions, onChange }: SessionConditionsProps) {
  const [isChoosing, setIsChoosing] = useState(false);

  return (
    <div role="group" aria-label="Conditions" className="flex flex-col gap-2 text-sm">
      <span className="font-medium">Conditions</span>
      <div className="flex flex-wrap items-center gap-2">
        <ConditionTags label="Session conditions" conditions={conditions} />
        <button
          type="button"
          onClick={() => setIsChoosing(true)}
          className="cursor-pointer rounded-full border border-dashed border-charcoal-brown-300 px-3 py-1 text-charcoal-brown-600 hover:bg-charcoal-brown-50"
        >
          {selectedTags(conditions).length > 0 ? "Edit conditions" : "+ Add conditions"}
        </button>
      </div>
      {isChoosing && (
        <ConditionsDialog conditions={conditions} onApply={onChange} onClose={() => setIsChoosing(false)} />
      )}
    </div>
  );
}

export default SessionConditions;
