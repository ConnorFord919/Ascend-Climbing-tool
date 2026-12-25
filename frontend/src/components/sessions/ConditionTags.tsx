import type { Conditions } from "../../types/session";
import { selectedTags } from "../../utils/conditions";

interface ConditionTagsProps {
  label: string;
  conditions: Conditions;
}

// The tags that are set, or nothing if none are.
function ConditionTags({ label, conditions }: ConditionTagsProps) {
  const tags = selectedTags(conditions);
  if (tags.length === 0) {
    return null;
  }

  return (
    <ul aria-label={label} className="flex flex-wrap gap-2">
      {tags.map((tag) => (
        <li key={tag.fullLabel} className={`rounded-full px-3 py-1 text-sm font-medium ${tag.colorClass}`}>
          {tag.fullLabel}
        </li>
      ))}
    </ul>
  );
}

export default ConditionTags;
