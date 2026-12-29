import { LightningIcon } from "../icons";

// Marks a climb in the logbook that was sent on the first attempt.
function FlashBadge() {
  return (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-royal-orchid-50 px-2 py-0.5 text-xs font-semibold text-royal-orchid-800">
      <LightningIcon />
      Flashed
    </span>
  );
}

export default FlashBadge;
