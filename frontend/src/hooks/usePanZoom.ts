import { useEffect, useRef, useState, type PointerEvent } from "react";
import { clampView, fitPhoto, toScreen, zoomAt, type Point, type Size, type View } from "../utils/betaMap";

const MAX_ZOOM = 6;
// Moving less than this is still a tap.
const TAP_DISTANCE_PX = 8;

interface PanZoomOptions {
  photo: Size;
  // Called with where a tap was and what it was on. Not called after any movement.
  onTap: (point: Point, target: Element) => void;
  // Return true to handle a one-finger drag that starts on `target`, instead of it panning.
  onDragStart: (target: Element) => boolean;
  // `offset` is how far it has moved since it started.
  onDrag: (offset: Point) => void;
  // Not completed when a second finger or the browser interrupted it.
  onDragEnd: (offset: Point, isCompleted: boolean) => void;
}

type Gesture =
  | { type: "press"; start: Point; last: Point; target: Element; mode: "tap" | "pan" | "drag" }
  | { type: "pinch"; distance: number; middle: Point };

const between = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const offsetFrom = (start: Point, end: Point) => ({ x: end.x - start.x, y: end.y - start.y });

// Fits a photo in an element, and zooms and pans it by touch, mouse or wheel. The caller
// draws it: `view` is where the photo is, and `fitted` its size at zoom 1.
export function usePanZoom({ photo, onTap, onDragStart, onDrag, onDragEnd }: PanZoomOptions) {
  const ref = useRef<HTMLDivElement>(null);
  const [container, setContainer] = useState<Size>({ width: 0, height: 0 });
  const [rawView, setView] = useState<View>({ x: 0, y: 0, zoom: 1 });
  const pointers = useRef(new Map<number, Point>());
  const gesture = useRef<Gesture | null>(null);

  const fitted = fitPhoto(photo, container);
  // Clamped here too, because the container can change size at any time.
  const view = clampView(rawView, fitted, container);

  useEffect(() => {
    const element = ref.current!;
    const measure = () => setContainer({ width: element.clientWidth, height: element.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  function change(next: (current: View) => View) {
    setView((current) => clampView(next(clampView(current, fitted, container)), fitted, container));
  }

  function zoomBy(factor: number, point: Point = { x: container.width / 2, y: container.height / 2 }) {
    change((current) => zoomAt(current, point, Math.min(Math.max(current.zoom * factor, 1), MAX_ZOOM)));
  }

  // Moves a place on the photo to the middle, if it isn't in sight.
  function reveal(place: Point) {
    change((current) => {
      const { x, y } = toScreen(place, current, fitted);
      return x >= 0 && x <= container.width && y >= 0 && y <= container.height
        ? current
        : { ...current, x: current.x + container.width / 2 - x, y: current.y + container.height / 2 - y };
    });
  }

  const zoomByRef = useRef(zoomBy);
  useEffect(() => {
    zoomByRef.current = zoomBy;
  });

  useEffect(() => {
    const element = ref.current!;
    function handleWheel(event: WheelEvent) {
      event.preventDefault(); // React's own wheel listeners can't
      const { left, top } = element.getBoundingClientRect();
      zoomByRef.current(Math.exp(-event.deltaY / 400), { x: event.clientX - left, y: event.clientY - top });
    }
    element.addEventListener("wheel", handleWheel, { passive: false });
    return () => element.removeEventListener("wheel", handleWheel);
  }, []);

  function pointOf(event: PointerEvent): Point {
    const { left, top } = ref.current!.getBoundingClientRect();
    return { x: event.clientX - left, y: event.clientY - top };
  }

  function cancelDrag() {
    const current = gesture.current;
    if (current?.type === "press" && current.mode === "drag") {
      onDragEnd(offsetFrom(current.start, current.last), false);
    }
  }

  function startPinch() {
    const [a, b] = [...pointers.current.values()];
    gesture.current = {
      type: "pinch",
      distance: Math.max(between(a, b), 1),
      middle: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
    };
  }

  function handlePointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType === "mouse" && event.button !== 0) {
      return;
    }
    const point = pointOf(event);
    const target = event.target as Element;
    pointers.current.set(event.pointerId, point);
    // Keeps the events coming when the finger leaves the photo.
    event.currentTarget.setPointerCapture?.(event.pointerId);
    if (pointers.current.size === 1) {
      gesture.current = { type: "press", start: point, last: point, target, mode: "tap" };
    } else if (pointers.current.size === 2) {
      cancelDrag();
      startPinch();
    }
  }

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    const current = gesture.current;
    if (!pointers.current.has(event.pointerId) || !current) {
      return;
    }
    const point = pointOf(event);
    pointers.current.set(event.pointerId, point);

    if (current.type === "pinch") {
      const before = current;
      startPinch();
      const after = gesture.current as typeof before;
      change((old) => {
        const moved = { ...old, x: old.x + after.middle.x - before.middle.x, y: old.y + after.middle.y - before.middle.y };
        const zoom = (old.zoom * after.distance) / before.distance;
        return zoomAt(moved, after.middle, Math.min(Math.max(zoom, 1), MAX_ZOOM));
      });
      return;
    }

    if (current.mode === "tap") {
      if (between(current.start, point) < TAP_DISTANCE_PX) {
        return;
      }
      current.mode = onDragStart(current.target) ? "drag" : "pan";
    }
    const { last } = current;
    current.last = point;
    if (current.mode === "drag") {
      onDrag(offsetFrom(current.start, point));
    } else {
      change((old) => ({ ...old, x: old.x + point.x - last.x, y: old.y + point.y - last.y }));
    }
  }

  function handlePointerUp(event: PointerEvent<HTMLDivElement>) {
    if (!pointers.current.delete(event.pointerId)) {
      return;
    }
    const current = gesture.current;
    if (current?.type === "press") {
      gesture.current = null;
      if (current.mode === "tap") {
        onTap(current.start, current.target);
      } else if (current.mode === "drag") {
        onDragEnd(offsetFrom(current.start, current.last), true);
      }
    } else {
      continueAfterPinch(event.currentTarget);
    }
  }

  // The browser took over, for example to scroll the page.
  function handlePointerCancel(event: PointerEvent<HTMLDivElement>) {
    if (!pointers.current.delete(event.pointerId)) {
      return;
    }
    if (gesture.current?.type === "pinch") {
      continueAfterPinch(event.currentTarget);
    } else {
      cancelDrag();
      gesture.current = null;
    }
  }

  // The finger still down goes on panning, and lifting it isn't a tap.
  function continueAfterPinch(target: Element) {
    if (pointers.current.size >= 2) {
      startPinch();
      return;
    }
    const [point] = pointers.current.values();
    gesture.current = point ? { type: "press", start: point, last: point, target, mode: "pan" } : null;
  }

  return {
    ref,
    view,
    fitted,
    zoomBy,
    reveal,
    canZoomIn: view.zoom < MAX_ZOOM,
    handlers: {
      onPointerDown: handlePointerDown,
      onPointerMove: handlePointerMove,
      onPointerUp: handlePointerUp,
      onPointerCancel: handlePointerCancel,
    },
  };
}
