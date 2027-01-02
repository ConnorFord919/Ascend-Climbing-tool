import type { HighPoint, NodePlace } from "../types/betaMap";

// The geometry of a beta map, and the changes its editor makes. Nodes are always in order.

// Where a node's unsaved title and notes are kept (see draftStorage). Each session has its own
// text for a node. Null is the starting version.
export const nodeDraftKey = (climbId: number, sessionId: number | null, nodeId: string) =>
  `betaMapNode.${climbId}.${sessionId ?? "starting"}.${nodeId}`;

// A climb's map: the current one, or the one of a session. Read-only if it is opened from the
// climb's own page, where sessions can only be looked back at.
export function betaMapUrl(
  climbId: number,
  { sessionId, isReadOnly = false, atHighPoint = false }: { sessionId?: number; isReadOnly?: boolean; atHighPoint?: boolean } = {},
): string {
  const params = new URLSearchParams({
    ...(sessionId !== undefined && { session: String(sessionId) }),
    ...(isReadOnly && { view: "readonly" }),
    ...(atHighPoint && { panel: "highpoint" }),
  });
  return `/climbs/${climbId}/beta-map${params.size > 0 ? `?${params}` : ""}`;
}

export interface Point {
  x: number;
  y: number;
}

export interface Size {
  width: number;
  height: number;
}

// How the photo sits in its container: its top left corner in pixels, and its zoom, where
// 1 is the whole photo fitted inside.
export interface View extends Point {
  zoom: number;
}

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

export interface MapLine {
  from: NodePlace;
  to: NodePlace;
  // Where a node added on this line goes in the order.
  insertAt: number;
}

// Only neighbours in the order that are on the same photo are joined.
export function linesOn(nodes: NodePlace[], photoId: number): MapLine[] {
  return nodes.slice(1).flatMap((to, index) => {
    const from = nodes[index];
    return from.photoId === photoId && to.photoId === photoId ? [{ from, to, insertAt: index + 1 }] : [];
  });
}

// Each node is a move, numbered from 1 in the order of the climb.
export const nodeName = (number: number, title: string) =>
  `Move ${number}${title.trim() ? `: ${title.trim()}` : ""}`;

export const isEmptyHighPoint = (highPoint: HighPoint | null) =>
  !highPoint || (highPoint.nodeId === null && highPoint.note.trim() === "" && highPoint.photos.length === 0);

export function insertNode(nodes: NodePlace[], node: NodePlace, index = nodes.length): NodePlace[] {
  return [...nodes.slice(0, index), node, ...nodes.slice(index)];
}

export function moveNode(nodes: NodePlace[], id: string, { x, y }: Point): NodePlace[] {
  return nodes.map((node) => (node.id === id ? { ...node, x, y } : node));
}

export function isSameDrawing(a: NodePlace[], b: NodePlace[]): boolean {
  return (
    a.length === b.length &&
    a.every((node, index) => {
      const other = b[index];
      return node.id === other.id && node.photoId === other.photoId && node.x === other.x && node.y === other.y;
    })
  );
}

// The photo's size at zoom 1.
export function fitPhoto(photo: Size, container: Size): Size {
  const scale = Math.min(container.width / photo.width, container.height / photo.height);
  return { width: photo.width * scale, height: photo.height * scale };
}

// Keeps the photo filling the container, or centred in it where it is smaller.
export function clampView(view: View, fitted: Size, container: Size): View {
  const place = (offset: number, photoSide: number, containerSide: number) =>
    photoSide <= containerSide ? (containerSide - photoSide) / 2 : clamp(offset, containerSide - photoSide, 0);
  return {
    zoom: view.zoom,
    x: place(view.x, fitted.width * view.zoom, container.width),
    y: place(view.y, fitted.height * view.zoom, container.height),
  };
}

// Zooms while keeping the part of the photo under `point` where it is.
export function zoomAt(view: View, point: Point, zoom: number): View {
  const ratio = zoom / view.zoom;
  return { zoom, x: point.x - (point.x - view.x) * ratio, y: point.y - (point.y - view.y) * ratio };
}

// From a place on the photo (0 to 1) to pixels in the container.
export function toScreen({ x, y }: Point, view: View, fitted: Size): Point {
  return { x: view.x + x * fitted.width * view.zoom, y: view.y + y * fitted.height * view.zoom };
}

export function toPhoto({ x, y }: Point, view: View, fitted: Size): Point {
  return { x: (x - view.x) / (fitted.width * view.zoom), y: (y - view.y) / (fitted.height * view.zoom) };
}

export const isOnPhoto = ({ x, y }: Point) => x >= 0 && x <= 1 && y >= 0 && y <= 1;

export const clampToPhoto = ({ x, y }: Point): Point => ({ x: clamp(x, 0, 1), y: clamp(y, 0, 1) });
