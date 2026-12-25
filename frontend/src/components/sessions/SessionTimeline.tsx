import type { KeyboardEvent } from "react";
import { LAST_MINUTE, TIMELINE_STEP, endTime, formatTime, moveNode, toMinutes } from "../../utils/sessionTime";

// Two range inputs lie on top of each other, so only their nodes may catch the mouse.
const nodeClass = [
  "pointer-events-none absolute inset-0 m-0 h-full w-full appearance-none bg-transparent focus:outline-none",
  "[&::-webkit-slider-thumb]:pointer-events-auto [&::-moz-range-thumb]:pointer-events-auto",
  "[&::-webkit-slider-thumb]:appearance-none [&::-moz-range-thumb]:border-0",
  "[&::-webkit-slider-thumb]:size-6 [&::-moz-range-thumb]:size-6",
  "[&::-webkit-slider-thumb]:rounded-full [&::-moz-range-thumb]:rounded-full",
  "[&::-webkit-slider-thumb]:bg-amethyst-500 [&::-moz-range-thumb]:bg-amethyst-500",
  "[&::-webkit-slider-thumb]:cursor-grab [&::-moz-range-thumb]:cursor-grab",
  "focus-visible:[&::-webkit-slider-thumb]:ring-4 focus-visible:[&::-moz-range-thumb]:ring-4",
  "focus-visible:[&::-webkit-slider-thumb]:ring-periwinkle-300 focus-visible:[&::-moz-range-thumb]:ring-periwinkle-300",
].join(" ");

const KEY_STEPS: Record<string, number> = {
  ArrowLeft: -TIMELINE_STEP,
  ArrowDown: -TIMELINE_STEP,
  ArrowRight: TIMELINE_STEP,
  ArrowUp: TIMELINE_STEP,
  PageDown: -60,
  PageUp: 60,
};

interface SessionTimelineProps {
  start: string; // hh:mm
  durationMinutes: number;
  onChange: (start: string, durationMinutes: number) => void;
}

// One day, with a node to drag at each end of the session and the time between them lit up.
// A session that runs past midnight carries on from the left.
function SessionTimeline({ start, durationMinutes, onChange }: SessionTimelineProps) {
  const end = endTime(start, durationMinutes);
  const from = toMinutes(start);
  const to = toMinutes(end.time);
  const lit = end.isNextDay
    ? [
        [from, LAST_MINUTE],
        [0, to],
      ]
    : [[from, to]];

  function move(node: "start" | "end", minute: number) {
    const moved = moveNode(node, minute, start, durationMinutes);
    onChange(moved.start, moved.durationMinutes);
  }

  function handleKeyDown(event: KeyboardEvent, node: "start" | "end", minute: number) {
    const step = KEY_STEPS[event.key];
    if (step) {
      event.preventDefault(); // the input's own step is one minute, which would round to no move
      move(node, minute + step);
    }
  }

  const nodes = [
    { node: "start", label: "Start time", minute: from, text: formatTime(start) },
    { node: "end", label: "End time", minute: to, text: `${formatTime(end.time)}${end.isNextDay ? " next day" : ""}` },
  ] as const;

  return (
    <div>
      <div className="relative h-6">
        {/* Inset by half a node, which is how far a range input keeps its node from the edge. */}
        <div className="absolute inset-x-3 top-1/2 h-1 -translate-y-1/2 rounded-full bg-charcoal-brown-200">
          {lit.map(([left, right], index) => (
            <div
              key={index}
              className="absolute h-full rounded-full bg-amethyst-300"
              style={{
                left: `${(left / LAST_MINUTE) * 100}%`,
                width: `${((right - left) / LAST_MINUTE) * 100}%`,
              }}
            />
          ))}
        </div>
        {nodes.map(({ node, label, minute, text }) => (
          <input
            key={node}
            type="range"
            aria-label={label}
            aria-valuetext={text}
            min={0}
            max={LAST_MINUTE}
            value={minute}
            onChange={(e) => move(node, Number(e.target.value))}
            onKeyDown={(e) => handleKeyDown(e, node, minute)}
            // Where the nodes overlap, the one with more room to move goes on top. Overnight, the
            // start can only move right and the end left, so it is the other way round.
            className={`${nodeClass} ${node === "start" && from > LAST_MINUTE / 2 !== end.isNextDay ? "z-10" : ""}`}
          />
        ))}
      </div>
      <div aria-hidden="true" className="mt-1 flex justify-between text-xs text-charcoal-brown-600">
        <span>00:00</span>
        <span>12:00</span>
        <span>23:59</span>
      </div>
    </div>
  );
}

export default SessionTimeline;
