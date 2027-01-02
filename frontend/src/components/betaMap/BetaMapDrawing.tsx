import { useId } from "react";
import type { NodePlace } from "../../types/betaMap";
import { linesOn, type Point } from "../../utils/betaMap";

// The line's colour part of the way up the climb, where 0 is the start and 1 the finish.
const routeColor = (part: number) =>
  `color-mix(in oklab, var(--color-route-end) ${part * 100}%, var(--color-route-start))`;

interface BetaMapDrawingProps {
  nodes: NodePlace[]; // the whole map, in order
  photoId: number; // only what is on this photo is drawn
  // From a place on the photo (0 to 1) to pixels.
  place: (point: Point) => Point;
  selectedId: string | null;
  // The line from the start to this node is green, and it has a flag.
  highPointId: string | null;
  nameOf: (index: number) => string;
  onSelect: (id: string) => void;
}

// The lines and nodes of a beta map on one photo, for inside an <svg>. Taps are recognised
// by data-node (an id) and data-insert-at (a place in the order), which cover a larger area
// than what can be seen.
function BetaMapDrawing({ nodes, photoId, place, selectedId, highPointId, nameOf, onSelect }: BetaMapDrawingProps) {
  const gradientId = useId();
  const highPointIndex = nodes.findIndex(({ id }) => id === highPointId);
  const highPoint = nodes.at(highPointIndex);
  const lastIndex = nodes.length - 1;
  const lines = linesOn(nodes, photoId).map(({ from, to, insertAt }) => {
    const [a, b] = [place(from), place(to)];
    return {
      key: `${from.id}-${to.id}`,
      insertAt,
      gradientId: `${gradientId}-${insertAt}`,
      isReached: insertAt <= highPointIndex,
      ends: { x1: a.x, y1: a.y, x2: b.x, y2: b.y },
    };
  });

  return (
    <>
      {/* One gradient runs up the whole climb, across its photos, so each line has a part of it. */}
      <defs>
        {lines.map((line) => (
          <linearGradient key={line.key} id={line.gradientId} gradientUnits="userSpaceOnUse" {...line.ends}>
            <stop offset="0" style={{ stopColor: routeColor((line.insertAt - 1) / lastIndex) }} />
            <stop offset="1" style={{ stopColor: routeColor(line.insertAt / lastIndex) }} />
          </linearGradient>
        ))}
      </defs>
      {/* A light edge, so the lines show on dark rock too. */}
      {lines.map(({ key, ends }) => (
        <line key={key} {...ends} className="stroke-white/90" strokeWidth={8} strokeLinecap="round" />
      ))}
      {lines.map((line) => (
        <line
          key={line.key}
          {...line.ends}
          className={line.isReached ? "stroke-frozen-water-600" : undefined}
          stroke={line.isReached ? undefined : `url(#${line.gradientId})`}
          strokeWidth={5}
          strokeLinecap="round"
        />
      ))}
      {lines.map(({ key, insertAt, ends }) => (
        <line key={key} {...ends} data-insert-at={insertAt} stroke="transparent" strokeWidth={28} />
      ))}

      {nodes.map((node, index) => {
        if (node.photoId !== photoId) {
          return null;
        }
        const { x, y } = place(node);
        const isSelected = node.id === selectedId;
        const role = index === 0 ? "start" : index === lastIndex ? "finish" : "move";
        return (
          <g
            key={node.id}
            data-node={node.id}
            role="button"
            tabIndex={0}
            aria-label={nameOf(index)}
            aria-pressed={isSelected}
            // Taps are handled with the other gestures; this is for screen readers.
            onClick={() => onSelect(node.id)}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                onSelect(node.id);
              }
            }}
            className="group cursor-pointer outline-none"
          >
            <circle cx={x} cy={y} r={22} fill="transparent" />
            <circle
              cx={x}
              cy={y}
              r={20}
              fill="none"
              strokeWidth={2}
              strokeDasharray="4"
              className="stroke-amethyst-800 opacity-0 group-focus-visible:opacity-100"
            />
            <NodeMark at={{ x, y }} role={role} isSelected={isSelected} />
          </g>
        );
      })}

      {highPointIndex >= 0 && highPoint?.photoId === photoId && <Flag at={place(highPoint)} />}
    </>
  );
}

interface NodeMarkProps {
  at: Point;
  role: "start" | "finish" | "move";
  isSelected: boolean;
}

// The start and finish are bigger and darker, with a dot and a star. The selected node grows
// and lights up. Never green, which is for the highpoint.
function NodeMark({ at, role, isSelected }: NodeMarkProps) {
  const fill = isSelected ? "fill-royal-orchid-400" : role === "move" ? "fill-amethyst-500" : "fill-amethyst-800";
  return (
    <g transform={`translate(${at.x} ${at.y})`}>
      <g
        className={`origin-[0_0] transition-[scale] duration-200 ease-[cubic-bezier(0.34,1.56,0.64,1)] motion-reduce:transition-none ${
          isSelected ? "scale-140" : ""
        }`}
      >
        <circle
          r={role === "move" ? 8 : 12}
          className={`stroke-white transition-[fill] duration-200 ${fill}`}
          strokeWidth={2}
        />
        {role === "start" && <circle r={4} className="fill-white" />}
        {role === "finish" && (
          <path
            d="M0-7.5l2.2 4.5 4.9.7-3.5 3.5.8 4.9L0 3.8l-4.4 2.3.8-4.9-3.5-3.5 4.9-.7z"
            className="fill-white"
          />
        )}
      </g>
    </g>
  );
}

const FLAG_HEIGHT = 44;

// Planted on a node, and hanging below it at the top of the photo, where it wouldn't fit.
// Taps go through it to what is behind.
function Flag({ at }: { at: Point }) {
  const direction = at.y < FLAG_HEIGHT ? -1 : 1;
  return (
    <g
      data-testid="highpoint-flag"
      transform={`translate(${at.x} ${at.y}) scale(1 ${direction})`}
      pointerEvents="none"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <path d={`M0 0V${-FLAG_HEIGHT + 2}`} className="stroke-white" strokeWidth={6} />
      <path
        d={`M0 ${-FLAG_HEIGHT + 2}l20 8-20 8z`}
        className="fill-frozen-water-600 stroke-white"
        strokeWidth={2}
      />
      <path d={`M0 0V${-FLAG_HEIGHT + 2}`} className="stroke-frozen-water-800" strokeWidth={2.5} />
    </g>
  );
}

export default BetaMapDrawing;
