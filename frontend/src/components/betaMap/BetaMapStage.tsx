import { useEffect, useRef, useState } from "react";
import { usePanZoom } from "../../hooks/usePanZoom";
import type { NodePlace } from "../../types/betaMap";
import type { Photo } from "../../types/photo";
import { clampToPhoto, isOnPhoto, moveNode, toPhoto, toScreen, type Point } from "../../utils/betaMap";
import { mediaUrl } from "../../utils/mediaUrl";
import { MinusIcon, PlusIcon } from "../icons";
import BetaMapDrawing from "./BetaMapDrawing";

const zoomButtonClass =
  "flex size-11 cursor-pointer items-center justify-center rounded-full bg-amethyst-800/70 text-white shadow-md backdrop-blur-sm transition-colors enabled:hover:bg-amethyst-600 focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none disabled:cursor-default disabled:opacity-50";

interface BetaMapStageProps {
  photo: Photo;
  photoName: string;
  nodes: NodePlace[];
  nameOf: (index: number) => string;
  selectedId: string | null;
  highPointId: string | null;
  onSelect: (id: string) => void;
  // While editing. Without it, nodes can only be selected.
  editing?: {
    // insertAt is null for a tap away from the lines.
    onAdd: (point: Point, insertAt: number | null) => void;
    onMove: (id: string, point: Point) => void;
  };
}

// One photo with the map drawn over it, which can be zoomed and panned. The drawing isn't
// scaled along with the photo, so nodes stay the same size. Give it the photo as its key.
function BetaMapStage({
  photo,
  photoName,
  nodes,
  nameOf,
  selectedId,
  highPointId,
  onSelect,
  editing,
}: BetaMapStageProps) {
  // The node being dragged: where it started, in a ref because it can be let go before the
  // next render, and where it is now.
  const dragStart = useRef<NodePlace | null>(null);
  const [draggedTo, setDraggedTo] = useState<{ id: string; to: Point } | null>(null);
  const [hasFailed, setHasFailed] = useState(false);

  const { ref, view, fitted, zoomBy, reveal, canZoomIn, handlers } = usePanZoom({
    photo,
    onTap: (point, target) => {
      const nodeId = target.closest("[data-node]")?.getAttribute("data-node");
      if (nodeId) {
        onSelect(nodeId);
        return;
      }
      const place = toPhoto(point, view, fitted);
      if (editing && isOnPhoto(place)) {
        const insertAt = target.closest("[data-insert-at]")?.getAttribute("data-insert-at");
        editing.onAdd(place, insertAt ? Number(insertAt) : null);
      }
    },
    onDragStart: (target) => {
      const node = nodes.find(({ id }) => id === target.closest("[data-node]")?.getAttribute("data-node"));
      if (!editing || !node) {
        return false;
      }
      onSelect(node.id);
      dragStart.current = node;
      return true;
    },
    onDrag: (offset) => {
      const node = dragStart.current;
      if (node) {
        setDraggedTo({ id: node.id, to: moved(node, offset) });
      }
    },
    onDragEnd: (offset, isCompleted) => {
      const node = dragStart.current;
      if (node && isCompleted) {
        editing?.onMove(node.id, moved(node, offset));
      }
      dragStart.current = null;
      setDraggedTo(null);
    },
  });

  function moved(from: Point, offset: Point): Point {
    const start = toScreen(from, view, fitted);
    return clampToPhoto(toPhoto({ x: start.x + offset.x, y: start.y + offset.y }, view, fitted));
  }

  // Selecting with Next or Previous may choose a node that is out of sight.
  const revealSelected = useRef(() => {});
  useEffect(() => {
    revealSelected.current = () => {
      const node = nodes.find(({ id, photoId }) => id === selectedId && photoId === photo.id);
      if (node) {
        reveal(node);
      }
    };
  });
  useEffect(() => revealSelected.current(), [selectedId]);

  const isZoomed = view.zoom > 1;

  return (
    <div className="relative size-full overflow-hidden bg-charcoal-brown-900">
      <div
        ref={ref}
        {...handlers}
        // Unzoomed, a finger on the photo still scrolls the page, except while editing.
        className={`absolute inset-0 select-none ${editing || isZoomed ? "touch-none" : "touch-pan-y"} ${
          editing ? "cursor-crosshair" : isZoomed ? "cursor-grab" : ""
        }`}
      >
        <img
          src={mediaUrl(photo.url)}
          alt={photoName}
          draggable={false}
          onError={() => setHasFailed(true)}
          className="absolute top-0 left-0 max-w-none origin-top-left"
          style={{
            width: fitted.width,
            height: fitted.height,
            transform: `translate(${view.x}px, ${view.y}px) scale(${view.zoom})`,
          }}
        />
        <svg className="absolute inset-0 size-full" role="group" aria-label="Beta map">
          <BetaMapDrawing
            nodes={draggedTo ? moveNode(nodes, draggedTo.id, draggedTo.to) : nodes}
            photoId={photo.id}
            place={(point) => toScreen(point, view, fitted)}
            selectedId={selectedId}
            highPointId={highPointId}
            nameOf={nameOf}
            onSelect={onSelect}
          />
        </svg>
      </div>
      {hasFailed && (
        <p role="alert" className="absolute inset-x-3 top-3 rounded bg-red-100 px-3 py-2 text-red-700">
          This photo couldn't load. Try reloading the page.
        </p>
      )}
      <div className="absolute right-3 bottom-3 flex flex-col gap-2">
        <button
          type="button"
          aria-label="Zoom in"
          disabled={!canZoomIn}
          onClick={() => zoomBy(1.5)}
          className={zoomButtonClass}
        >
          <PlusIcon />
        </button>
        <button
          type="button"
          aria-label="Zoom out"
          disabled={!isZoomed}
          onClick={() => zoomBy(1 / 1.5)}
          className={zoomButtonClass}
        >
          <MinusIcon />
        </button>
      </div>
    </div>
  );
}

export default BetaMapStage;
