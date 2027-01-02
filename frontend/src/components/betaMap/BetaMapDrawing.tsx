import type { NodePlace } from "../../types/betaMap";
import { linesOn, type Point } from "../../utils/betaMap";

interface BetaMapDrawingProps {
  nodes: NodePlace[]; // the whole map, in order
  photoId: number; // only what is on this photo is drawn
  // From a place on the photo (0 to 1) to the SVG's own units.
  place: (point: Point) => Point;
  // How many of the SVG's units look like one pixel. Sizes are in pixels.
  unit?: number;
  selectedId?: string | null;
  // Makes the nodes buttons, named by this. Without it, they are only a picture.
  nameOf?: (index: number) => string;
  onSelect?: (id: string) => void;
}

// The lines and nodes of a beta map on one photo, for inside an <svg>. Taps are recognised
// by data-node (an id) and data-insert-at (a place in the order), which cover a larger area
// than what can be seen.
function BetaMapDrawing({ nodes, photoId, place, unit = 1, selectedId, nameOf, onSelect }: BetaMapDrawingProps) {
  const lines = linesOn(nodes, photoId).map(({ from, to, insertAt }) => {
    const [a, b] = [place(from), place(to)];
    return { key: `${from.id}-${to.id}`, insertAt, ends: { x1: a.x, y1: a.y, x2: b.x, y2: b.y } };
  });

  return (
    <>
      {/* A light edge, so the lines show on dark rock too. */}
      {lines.map(({ key, ends }) => (
        <line key={key} {...ends} className="stroke-white/80" strokeWidth={6 * unit} strokeLinecap="round" />
      ))}
      {lines.map(({ key, ends }) => (
        <line key={key} {...ends} className="stroke-periwinkle-600" strokeWidth={3 * unit} strokeLinecap="round" />
      ))}
      {nameOf &&
        lines.map(({ key, insertAt, ends }) => (
          <line key={key} {...ends} data-insert-at={insertAt} stroke="transparent" strokeWidth={28 * unit} />
        ))}

      {nodes.map((node, index) => {
        if (node.photoId !== photoId) {
          return null;
        }
        const { x, y } = place(node);
        const isEnd = index === 0 || index === nodes.length - 1;
        const isSelected = node.id === selectedId;
        const radius = (isEnd ? 12 : 8) * unit;
        const circles = (
          <>
            {isSelected && (
              <>
                <circle cx={x} cy={y} r={radius + 6 * unit} fill="none" className="stroke-white" strokeWidth={6 * unit} />
                <circle
                  cx={x}
                  cy={y}
                  r={radius + 6 * unit}
                  fill="none"
                  className="stroke-royal-orchid-500"
                  strokeWidth={3 * unit}
                />
              </>
            )}
            <circle
              cx={x}
              cy={y}
              r={radius}
              className={`stroke-white ${isEnd ? "fill-periwinkle-800" : "fill-periwinkle-400"}`}
              strokeWidth={2 * unit}
            />
          </>
        );
        if (!nameOf) {
          return <g key={node.id}>{circles}</g>;
        }
        return (
          <g
            key={node.id}
            data-node={node.id}
            role="button"
            tabIndex={0}
            aria-label={nameOf(index)}
            aria-pressed={isSelected}
            // Taps are handled with the other gestures; this is for screen readers.
            onClick={() => onSelect?.(node.id)}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                onSelect?.(node.id);
              }
            }}
            className="group cursor-pointer outline-none"
          >
            <circle cx={x} cy={y} r={22 * unit} fill="transparent" />
            <circle
              cx={x}
              cy={y}
              r={20 * unit}
              fill="none"
              strokeWidth={2 * unit}
              strokeDasharray={`${4 * unit}`}
              className="stroke-periwinkle-800 opacity-0 group-focus-visible:opacity-100"
            />
            {circles}
          </g>
        );
      })}
    </>
  );
}

export default BetaMapDrawing;
