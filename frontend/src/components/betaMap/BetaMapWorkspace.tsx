import { useEffect, useRef, useState } from "react";
import { Link, useBlocker } from "react-router";
import { BETA_MAP_RULES, PHOTO_LIMITS } from "../../config";
import { waitForSaves } from "../../hooks/useAutosave";
import { climbUploadsKey, settleUploads } from "../../hooks/usePhotoUploads";
import { ApiError } from "../../services/apiError";
import { getDraft } from "../../services/draftStorage";
import * as betaMapService from "../../services/betaMapService";
import * as photoService from "../../services/photoService";
import type { BetaMap, HighPoint, NodePlace, SaveNodeTextRequest } from "../../types/betaMap";
import type { Photo } from "../../types/photo";
import {
  insertNode,
  isEmptyHighPoint,
  isSameDrawing,
  moveNode,
  nodeDraftKey,
  nodeName,
  type Point,
} from "../../utils/betaMap";
import { formatShortDate } from "../../utils/dates";
import { createUploadId } from "../../utils/uploadId";
import Button from "../Button";
import ConfirmDialog from "../ConfirmDialog";
import { iconButtonClass } from "../formStyles";
import { BackIcon } from "../icons";
import AddPhotoButton from "../photos/AddPhotoButton";
import PhotoThumbnail from "../photos/PhotoThumbnail";
import BetaMapStage from "./BetaMapStage";
import HighPointPanel from "./HighPointPanel";
import HighPointSection from "./HighPointSection";
import HighPointSummary from "./HighPointSummary";
import NodePanel from "./NodePanel";

// "opening" is the moment between pressing Edit map and editing, while notes finish saving.
type Mode = "viewing" | "opening" | "editing";
type Question = "cancel" | "deleteNode" | "loadLatest";

// Without a session, only the starting version can be edited. Once the climb has been added to a
// session elsewhere, its map is edited from there.
const isEditedElsewhere = ({ session, savesTo }: BetaMap) => session === null && savesTo !== null;

// Nodes whose notes were left unsaved by an earlier visit. Opening their panels saves them.
const nodesWithDrafts = ({ climb, session, nodes }: BetaMap) =>
  nodes.map(({ id }) => id).filter((id) => getDraft(nodeDraftKey(climb.id, session?.id ?? null, id)) !== null);

const NO_HIGH_POINT: HighPoint = { nodeId: null, note: "", textRevision: 0, photos: [] };

const asideClass =
  "flex flex-col gap-4 bg-white p-4 md:w-80 md:overflow-y-auto md:border-l md:border-charcoal-brown-200 lg:w-96";

const isUnanswered = (err: unknown) => !(err instanceof ApiError) || err.status === undefined;

interface BetaMapWorkspaceProps {
  initial: BetaMap;
  backTo: string;
  // Starts at the highpoint, with its details open.
  openHighPoint: boolean;
  // Sessions are edited from the Sessions page, and only looked back at from a climb's own page.
  canEdit: boolean;
}

// The loaded map. Viewing it, nodes can be selected and their notes edited; the nodes
// themselves only change while editing, and are saved all at once.
function BetaMapWorkspace({ initial, backTo, openHighPoint, canEdit: canEditAtFirst }: BetaMapWorkspaceProps) {
  const initialNode = openHighPoint ? initial.nodes.find(({ id }) => id === initial.highPoint?.nodeId) : undefined;
  const [map, setMap] = useState(initial);
  const [mode, setMode] = useState<Mode>("viewing");
  // Every drawing since editing began, for Undo. The last is the one shown.
  const [history, setHistory] = useState<NodePlace[][]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(initialNode?.id ?? null);
  const [photoId, setPhotoId] = useState((initialNode ?? initial.nodes[0])?.photoId ?? initial.photos[0]?.id);
  const [isHighPointOpen, setIsHighPointOpen] = useState(openHighPoint);
  const [question, setQuestion] = useState<Question | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [hasConflict, setHasConflict] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Nodes whose panel is on the page, though only the selected one is shown.
  const [openIds, setOpenIds] = useState(() => [
    ...new Set([...(initialNode ? [initialNode.id] : []), ...(canEditAtFirst ? nodesWithDrafts(initial) : [])]),
  ]);
  // Nodes whose title and notes couldn't be saved.
  const [failedIds, setFailedIds] = useState<string[]>([]);
  // Goes up when the latest map replaces this one, so saves from before that are told apart.
  const [loadNumber, setLoadNumber] = useState(0);
  const latest = useRef({ map, loadNumber, hasConflict, failedIds });
  // Drawings, and texts by node, that were sent without an answer, so any may have been saved.
  const unanswered = useRef<NodePlace[][]>([]);
  const unansweredTexts = useRef(new Map<string, SaveNodeTextRequest[]>());
  // A photo was added or deleted without an answer, so the server's map may be newer.
  const isStale = useRef(false);
  const [isReloading, setIsReloading] = useState(false);
  const nodeSaves = useRef<Promise<unknown>>(Promise.resolve());

  const climb = map.climb;
  const sessionId = map.session?.id ?? null;
  const canEdit = canEditAtFirst && !isEditedElsewhere(map);
  const isEditing = mode === "editing";
  const nodes = isEditing ? history[history.length - 1] : map.nodes;
  const isDirty = isEditing && !isSameDrawing(nodes, map.nodes);
  const selectedIndex = nodes.findIndex(({ id }) => id === selectedId);
  const photo = map.photos.find(({ id }) => id === photoId) ?? map.photos[0];
  const canAddPhotos =
    canEdit && map.photos.length - map.removedPhotoIds.length < PHOTO_LIMITS.climb;

  const highPointId = map.highPoint?.nodeId ?? null;
  const highPointIndex = nodes.findIndex(({ id }) => id === highPointId);

  // Kept in a ref as well, for code that has been waiting for a save. Saving the map doesn't
  // change the highpoint, so the one here stays: the answer's may be older.
  function showMap(next: BetaMap, highPoint = latest.current.map.highPoint) {
    const shown = { ...next, session: latest.current.map.session, highPoint };
    latest.current.map = shown;
    setMap(shown);
  }

  function showHighPoint(changes: Partial<HighPoint>) {
    const { map: current } = latest.current;
    showMap(current, { ...(current.highPoint ?? NO_HIGH_POINT), ...changes });
  }

  function showConflict(isConflict: boolean) {
    latest.current.hasConflict = isConflict;
    setHasConflict(isConflict);
  }

  function showFailed(nodeId: string, hasFailed: boolean) {
    const others = latest.current.failedIds.filter((id) => id !== nodeId);
    latest.current.failedIds = hasFailed ? [...others, nodeId] : others;
    setFailedIds(latest.current.failedIds);
  }

  function open(id: string) {
    setSelectedId(id);
    setOpenIds((current) => (current.includes(id) ? current : [...current, id]));
  }

  // Follows the node to its photo.
  function select(id: string) {
    open(id);
    setPhotoId((current) => nodes.find((node) => node.id === id)?.photoId ?? current);
  }

  function nameOf(index: number): string {
    const title = map.nodes.find(({ id }) => id === nodes[index].id)?.title;
    return nodeName(index + 1, title ?? "");
  }

  // If an earlier try was saved but its answer got lost, the conflict is with ourselves.
  async function sendText(nodeId: string, request: SaveNodeTextRequest): Promise<BetaMap> {
    const earlier = unansweredTexts.current.get(nodeId) ?? [];
    try {
      let saved: BetaMap;
      try {
        saved = await betaMapService.saveNodeText(climb.id, sessionId, nodeId, request);
      } catch (err) {
        if (!(err instanceof ApiError && err.status === 409) || earlier.length === 0) {
          throw err;
        }
        const stored = (await betaMapService.getBetaMap(climb.id, sessionId)).nodes.find(({ id }) => id === nodeId);
        if (!stored || !earlier.some(({ title, notes }) => title === stored.title && notes === stored.notes)) {
          throw err;
        }
        const { textRevision } = stored;
        saved = await betaMapService.saveNodeText(climb.id, sessionId, nodeId, { ...request, textRevision });
      }
      unansweredTexts.current.delete(nodeId);
      return saved;
    } catch (err) {
      if (isUnanswered(err)) {
        unansweredTexts.current.set(nodeId, [...earlier, request]);
      }
      throw err;
    }
  }

  // One at a time, because each answer is the whole map.
  function inOrder(send: () => Promise<BetaMap>): Promise<BetaMap> {
    const save = nodeSaves.current.then(send);
    nodeSaves.current = save.catch(() => {});
    return save;
  }

  async function changePhotos(send: () => Promise<BetaMap>): Promise<BetaMap> {
    try {
      const saved = await inOrder(send);
      isStale.current = false;
      return saved;
    } catch (err) {
      if (isUnanswered(err)) {
        isStale.current = true;
      } else if (err instanceof ApiError && (err.status === 409 || err.status === 404)) {
        showConflict(true);
      }
      throw err;
    }
  }

  // An upload may finish after the map was loaded again, or come from an earlier visit. With the
  // same revision the photo is already shown, and the rest of the answer may be out of date.
  function showIfNewer(saved: BetaMap) {
    if (saved.revision > latest.current.map.revision) {
      showMap(saved);
    }
  }

  async function saveText(nodeId: string, request: SaveNodeTextRequest): Promise<number> {
    try {
      const saved = await inOrder(() => sendText(nodeId, request));
      if (loadNumber === latest.current.loadNumber) {
        // Unless an upload from an earlier visit has brought a newer map meanwhile.
        if (saved.revision >= latest.current.map.revision) {
          showMap(saved);
        }
        showFailed(nodeId, false);
      }
      return saved.nodes.find(({ id }) => id === nodeId)?.textRevision ?? request.textRevision;
    } catch (err) {
      if (loadNumber === latest.current.loadNumber) {
        showFailed(nodeId, true);
        if (err instanceof ApiError && (err.status === 409 || err.status === 404)) {
          showConflict(true);
        }
      }
      throw err;
    }
  }

  // The panels have just been told to save. Their notes count as a change to the map, so
  // editing has to start from the map that comes back.
  useEffect(() => {
    if (mode !== "opening") {
      return;
    }
    let cancelled = false;
    async function startEditing() {
      const { climb: { id: climbId }, session, nodes: shown } = latest.current.map;
      const shownIn = session?.id ?? null;
      await waitForSaves();
      const hasUnseenPhotos = await settleUploads(shown.map(({ id }) => nodeDraftKey(climbId, shownIn, id)));
      if (hasUnseenPhotos || isStale.current) {
        const loaded = await betaMapService.getBetaMap(climbId, shownIn);
        if (cancelled) {
          return;
        }
        isStale.current = false;
        showMap(loaded);
      }
      if (!cancelled) {
        const { map: current, failedIds: unsaved, hasConflict: isConflict } = latest.current;
        setHistory([current.nodes.map(({ id, photoId: on, x, y }) => ({ id, photoId: on, x, y }))]);
        setMode(unsaved.length > 0 || isConflict || isEditedElsewhere(current) ? "viewing" : "editing");
      }
    }
    startEditing().catch((err: unknown) => {
      if (!cancelled) {
        setError(err instanceof Error ? err.message : "Could not load the beta map.");
        setMode("viewing");
      }
    });
    return () => {
      cancelled = true;
    };
  }, [mode]);

  function stopEditing() {
    setMode("viewing");
    setHistory([]);
    setError(null);
  }

  function discard() {
    stopEditing();
    if (unanswered.current.length > 0) {
      void loadLatest(); // it may have been saved after all
    }
  }

  function change(next: NodePlace[]) {
    setError(null);
    setHistory((current) => [...current, next]);
  }

  function undo() {
    setError(null);
    setHistory((current) => (current.length > 1 ? current.slice(0, -1) : current));
  }

  function addNode(point: Point, insertAt: number | null) {
    if (map.removedPhotoIds.includes(photo.id)) {
      setError("This photo was removed from the climb, so new nodes can't be added to it.");
      return;
    }
    if (nodes.length >= BETA_MAP_RULES.maxNodes) {
      setError(`A beta map can have up to ${BETA_MAP_RULES.maxNodes} nodes.`);
      return;
    }
    const node = { id: createUploadId(), photoId: photo.id, ...point };
    change(insertNode(nodes, node, insertAt ?? nodes.length));
    open(node.id);
  }

  function deleteNode() {
    change(nodes.filter(({ id }) => id !== selectedId));
    setSelectedId(null);
  }

  function askToDeleteNode() {
    const saved = map.nodes.find(({ id }) => id === selectedId);
    const hasDetails = saved && (saved.title.trim() !== "" || saved.notes.trim() !== "" || saved.photos.length > 0);
    if (selectedId === highPointId || hasDetails) {
      setQuestion("deleteNode");
    } else {
      deleteNode();
    }
  }

  // An unanswered try may have deleted a node that has been put back since. To the server that
  // is a new node, without its title and notes, and with a textRevision of 0. (sendDrawing puts
  // back its photos.) If this fails halfway, saving again does the rest.
  async function restoreTexts(saved: BetaMap): Promise<BetaMap> {
    let restored = saved;
    for (const { id, title, notes } of map.nodes) {
      const node = saved.nodes.find((other) => other.id === id);
      if (node?.textRevision === 0 && node.title === "" && node.notes === "" && (title !== "" || notes !== "")) {
        restored = await betaMapService.saveNodeText(climb.id, sessionId, id, { title, notes, textRevision: 0 });
      }
    }
    if (restored !== saved) {
      // Its panel has to start again from the new textRevision.
      latest.current.loadNumber += 1;
      setLoadNumber(latest.current.loadNumber);
    }
    return restored;
  }

  // If an earlier try was saved but its answer got lost, the conflict is with ourselves.
  async function sendDrawing(): Promise<BetaMap> {
    try {
      return await betaMapService.saveBetaMap(climb.id, sessionId, { revision: map.revision, nodes });
    } catch (err) {
      if (!(err instanceof ApiError && err.status === 409) || unanswered.current.length === 0) {
        throw err;
      }
      const stored = await betaMapService.getBetaMap(climb.id, sessionId);
      const isOurs =
        stored.revision <= map.lastRevision + unanswered.current.length &&
        unanswered.current.some((drawing) => isSameDrawing(stored.nodes, drawing));
      if (!isOurs) {
        throw err;
      }
      const withPhotos = nodes.map((node) => {
        const notePhotoIds = map.nodes.find(({ id }) => id === node.id)?.photos.map(({ id }) => id) ?? [];
        return notePhotoIds.length > 0 ? { ...node, notePhotoIds } : node;
      });
      return betaMapService.saveBetaMap(climb.id, sessionId, { revision: stored.revision, nodes: withPhotos });
    }
  }

  async function saveDrawing() {
    // Unless the server may have a drawing from an earlier try, which has to be put back.
    if (!isDirty && unanswered.current.length === 0) {
      stopEditing();
      return;
    }
    setIsSaving(true);
    setError(null);
    try {
      const saved = await sendDrawing();
      showMap(unanswered.current.length > 0 ? await restoreTexts(saved) : saved);
      unanswered.current = [];
      stopEditing();
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        showConflict(true);
      } else {
        if (isUnanswered(err)) {
          unanswered.current = [...unanswered.current, nodes];
        }
        setError(err instanceof Error ? err.message : "Could not save the beta map.");
      }
    } finally {
      setIsSaving(false);
    }
  }

  async function loadLatest() {
    setError(null);
    setIsReloading(true);
    try {
      await waitForSaves(); // a save still running could otherwise clear a restored draft
      const loaded = await inOrder(() => betaMapService.getBetaMap(climb.id, sessionId));
      isStale.current = false;
      latest.current.loadNumber += 1;
      setLoadNumber(latest.current.loadNumber);
      showMap(loaded, loaded.highPoint);
      showConflict(false);
      latest.current.failedIds = [];
      setFailedIds([]);
      setOpenIds(nodesWithDrafts(loaded));
      unanswered.current = [];
      unansweredTexts.current.clear();
      stopEditing();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load the beta map.");
    } finally {
      setIsReloading(false);
    }
  }

  function showPhoto(added: Photo) {
    const { map: current } = latest.current;
    if (!current.photos.some(({ id }) => id === added.id)) {
      showMap({ ...current, photos: [...current.photos, added] });
    }
    setPhotoId(added.id);
  }

  // Moving to another page in the app, and closing or reloading the tab.
  const blocker = useBlocker(isDirty);

  const canUndo = isEditing && history.length > 1 && !isSaving;
  const canUseUndoKey = canUndo && question === null && blocker.state !== "blocked";
  useEffect(() => {
    if (!canUseUndoKey) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && !event.shiftKey && !event.altKey && event.key.toLowerCase() === "z") {
        event.preventDefault();
        undo();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [canUseUndoKey]);

  const isLeaving = useRef(false);
  useEffect(() => {
    if (!isDirty) {
      return;
    }
    const handleBeforeUnload = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isDirty]);

  // The selected node's own panel says so itself.
  const failedElsewhere = nodes.findIndex(({ id }) => id !== selectedId && failedIds.includes(id));
  const selected = map.nodes.find(({ id }) => id === selectedId);

  const addPhoto = canAddPhotos && (
    <AddPhotoButton
      uploadsKey={climbUploadsKey(climb.id)}
      upload={(file, uploadId) => photoService.addClimbPhoto(climb.id, file, uploadId)}
      onAdded={showPhoto}
      room={PHOTO_LIMITS.climb - (map.photos.length - map.removedPhotoIds.length)}
      className="rounded border border-dashed border-charcoal-brown-300 px-3 py-1 text-sm text-charcoal-brown-600"
    />
  );

  const highPointSection = canEdit && sessionId !== null ? (
    <HighPointPanel
      key={loadNumber}
      climbId={climb.id}
      sessionId={sessionId}
      highPoint={map.highPoint}
      getHighPoint={() => latest.current.map.highPoint}
      markedName={highPointIndex >= 0 ? nameOf(highPointIndex) : null}
      selectedId={selectedIndex >= 0 ? selectedId : null}
      isOpen={isHighPointOpen}
      onToggle={() => setIsHighPointOpen((isOpen) => !isOpen)}
      takesFocus={openHighPoint && loadNumber === 0}
      onChanged={(changes) => {
        if (loadNumber === latest.current.loadNumber) {
          showHighPoint(changes);
        }
      }}
      onConflict={() => {
        if (loadNumber === latest.current.loadNumber) {
          showConflict(true);
        }
      }}
    />
  ) : (
    <HighPointSection
      isOpen={isHighPointOpen}
      onToggle={() => setIsHighPointOpen((isOpen) => !isOpen)}
      takesFocus={openHighPoint && loadNumber === 0}
    >
      {map.highPoint && (highPointIndex >= 0 || !isEmptyHighPoint({ ...map.highPoint, nodeId: null })) ? (
        <HighPointSummary
          nodeName={highPointIndex >= 0 ? nameOf(highPointIndex) : null}
          note={map.highPoint.note}
          photos={map.highPoint.photos}
        />
      ) : (
        <p className="text-charcoal-brown-600">No highpoint yet.</p>
      )}
      {canEdit && (
        <p className="text-sm text-charcoal-brown-600">
          A highpoint belongs to a session. To set one, add this climb to a session first.
        </p>
      )}
    </HighPointSection>
  );

  return (
    <div className="flex min-h-dvh flex-col md:h-dvh">
      <header className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-charcoal-brown-200 bg-white px-3 py-2">
        <Link
          to={backTo}
          aria-label="Back"
          title="Back"
          className={`${iconButtonClass} text-periwinkle-600 hover:bg-periwinkle-50`}
        >
          <BackIcon />
        </Link>
        <div className="min-w-44 flex-1">
          <h1 className="font-bold wrap-break-word">
            {climb.name} <span className="font-semibold text-charcoal-brown-700">{climb.gradeRaw}</span>
          </h1>
          <p className="text-sm text-charcoal-brown-600">
            {canEdit
              ? `Saving to: ${map.savesTo ? formatShortDate(map.savesTo.date) : "starting version"}`
              : `Read-only${map.savesTo ? `, as it was on ${formatShortDate(map.savesTo.date)}` : ""}. To change it, open the session from the Sessions page.`}
          </p>
        </div>
        {canEdit && photo && !isEditing && (
          <Button
            onClick={() => {
              setError(null);
              setMode("opening");
            }}
            isLoading={mode === "opening" || isReloading}
            loadingLabel={isReloading ? "Loading the latest map…" : "Saving your notes…"}
            disabled={hasConflict}
          >
            Edit map
          </Button>
        )}
        {isEditing && (
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              onClick={undo}
              disabled={!canUndo}
              title="Undo (Ctrl+Z)"
              aria-keyshortcuts="Control+Z Meta+Z"
            >
              Undo
            </Button>
            <Button
              variant="secondary"
              onClick={() => (isDirty ? setQuestion("cancel") : discard())}
              disabled={isSaving}
            >
              Cancel
            </Button>
            <Button onClick={() => void saveDrawing()} isLoading={isSaving} loadingLabel="Saving…" disabled={hasConflict}>
              Save
            </Button>
          </div>
        )}
      </header>

      {hasConflict && (
        <div role="alert" className="flex flex-wrap items-center gap-x-3 bg-red-100 px-3 py-2 text-red-700">
          <p>This beta map was changed somewhere else, so your last change isn't saved.</p>
          <Button variant="inline" onClick={() => (isDirty ? setQuestion("loadLatest") : void loadLatest())}>
            Load the latest map
          </Button>
        </div>
      )}
      {!hasConflict && failedElsewhere >= 0 && (
        <div role="alert" className="flex flex-wrap items-center gap-x-3 bg-red-100 px-3 py-2 text-red-700">
          <p>The notes of move {failedElsewhere + 1} aren't saved.</p>
          <Button variant="inline" onClick={() => select(nodes[failedElsewhere].id)}>
            Show them
          </Button>
        </div>
      )}
      {error && (
        <p role="alert" className="bg-red-100 px-3 py-2 text-red-700">
          {error}
        </p>
      )}

      {/* The side panel keeps its place when the first photo is added, and so what is typed in it. */}
      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        {!photo ? (
          <div className="mx-auto flex max-w-md flex-col items-center gap-4 px-6 py-16 text-center">
            {canEdit ? (
              <>
                <h2 className="text-xl font-bold">Add a photo first</h2>
                <p className="text-charcoal-brown-600">
                  A beta map is drawn over a photo of the climb. Choose one that shows all of it.
                </p>
                {addPhoto}
              </>
            ) : (
              <p className="text-charcoal-brown-600">There was no beta map yet at this point.</p>
            )}
          </div>
        ) : (
          <div className="flex min-w-0 flex-col md:min-h-0 md:flex-1">
            {(map.photos.length > 1 || addPhoto) && (
              <div className="flex flex-wrap items-center gap-2 px-3 py-2">
                {map.photos.length > 1 &&
                  map.photos.map(({ id }, index) => (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={id === photo.id}
                      onClick={() => setPhotoId(id)}
                      className={`cursor-pointer rounded px-3 py-1 text-sm font-semibold focus-visible:ring-2 focus-visible:ring-periwinkle-500 focus-visible:outline-none ${
                        id === photo.id
                          ? "bg-periwinkle-600 text-white"
                          : "border border-charcoal-brown-300 hover:bg-charcoal-brown-50"
                      }`}
                    >
                      Photo {index + 1}
                      {canEdit && map.removedPhotoIds.includes(id) && " (removed from climb)"}
                    </button>
                  ))}
                {!isEditing && addPhoto}
              </div>
            )}
            <div className={isEditing ? "h-[70dvh] md:h-auto md:min-h-0 md:flex-1" : "h-[55dvh] md:h-auto md:min-h-0 md:flex-1"}>
              <BetaMapStage
                key={photo.id}
                photo={photo}
                photoName={`Photo of ${climb.name}`}
                nodes={nodes}
                nameOf={(index) => nameOf(index) + (index === highPointIndex ? ", highpoint" : "")}
                highPointId={highPointId}
                selectedId={selectedId}
                onSelect={select}
                editing={
                  isEditing && !isSaving
                    ? { onAdd: addNode, onMove: (id, point) => change(moveNode(nodes, id, point)) }
                    : undefined
                }
              />
            </div>
          </div>
        )}

        <aside
          aria-label={isEditing ? "Editing" : "Node details"}
          className={asideClass}
        >
          {isEditing ? (
            <>
              <p className="text-charcoal-brown-600">
                Tap the photo to add a node, or a line to insert one there. Drag a node to move it.
              </p>
              {selectedIndex >= 0 && (
                <div className="flex items-center justify-between gap-3">
                  <h2 className="min-w-0 font-bold wrap-break-word">{nameOf(selectedIndex)}</h2>
                  <Button variant="danger" onClick={askToDeleteNode} disabled={isSaving}>
                    Delete node
                  </Button>
                </div>
              )}
            </>
          ) : !photo ? null : nodes.length === 0 ? (
            <p className="text-charcoal-brown-600">
              {canEdit
                ? "No nodes yet. Press Edit map to mark the moves, from the start to the finish."
                : "There was no beta map yet at this point."}
            </p>
          ) : (
            <>
              <div className="flex items-center justify-between gap-3">
                <Button
                  variant="secondary"
                  onClick={() => select(nodes[selectedIndex - 1].id)}
                  disabled={selectedIndex <= 0}
                >
                  Previous
                </Button>
                <span className="text-sm text-charcoal-brown-600">
                  {selectedIndex >= 0 ? `${selectedIndex + 1} of ${nodes.length}` : `${nodes.length} ${nodes.length === 1 ? "move" : "moves"}`}
                </span>
                <Button
                  variant="secondary"
                  onClick={() => select(nodes[selectedIndex + 1].id)}
                  disabled={selectedIndex === nodes.length - 1}
                >
                  Next
                </Button>
              </div>
              {!selected && <p className="text-charcoal-brown-600">Select a move to see its notes.</p>}
              {selected && (
                <div className="flex items-center justify-between gap-3 border-l-4 border-royal-orchid-400 pl-3">
                  <h2 className="min-w-0 text-xl font-bold wrap-break-word">{nameOf(selectedIndex)}</h2>
                  {(selectedIndex === 0 || selectedIndex === nodes.length - 1) && (
                    <span className="rounded-full bg-amethyst-100 px-2 py-0.5 text-xs font-semibold text-amethyst-800">
                      {selectedIndex === 0 ? "Start" : "Finish"}
                    </span>
                  )}
                </div>
              )}
              {selected && !canEdit && (
                <div className="flex flex-col items-start gap-3 wrap-break-word">
                  <p className="max-w-full whitespace-pre-wrap">{selected.notes.trim() || "No notes."}</p>
                  {selected.photos.map((notePhoto) => (
                    <PhotoThumbnail key={notePhoto.id} photo={notePhoto} caption="Move" />
                  ))}
                </div>
              )}
            </>
          )}
          {canEdit &&
            map.nodes
              .filter(({ id }) => id === selectedId || openIds.includes(id))
              .map((node) => (
                <NodePanel
                  key={`${node.id}/${loadNumber}`}
                  climbId={climb.id}
                  sessionId={sessionId}
                  node={node}
                  isHidden={node.id !== selectedId || mode !== "viewing"}
                  isClosing={mode === "opening"}
                  onSave={saveText}
                  onAddPhoto={(nodeId, file, uploadId) =>
                    changePhotos(() => photoService.addNodePhoto(climb.id, sessionId, nodeId, file, uploadId))
                  }
                  onPhotoAdded={showIfNewer}
                  onDeletePhoto={async (nodeId, photoId) =>
                    showIfNewer(await changePhotos(() => betaMapService.deleteNodePhoto(climb.id, sessionId, nodeId, photoId)))
                  }
                />
              ))}
          {/* Stays on the page while editing, so a change that couldn't be saved isn't forgotten. */}
          <div hidden={mode !== "viewing"} className="flex flex-col gap-4 [&[hidden]]:hidden">
            {highPointSection}
          </div>
        </aside>
      </div>

      {question === "cancel" && (
        <ConfirmDialog
          title="Discard your changes?"
          message="The map goes back to how it was before you started editing."
          confirmLabel="Discard"
          onConfirm={discard}
          onClose={() => setQuestion(null)}
        />
      )}
      {question === "deleteNode" && (
        <ConfirmDialog
          title={selectedId === highPointId ? "Delete your highpoint node?" : "Delete this node?"}
          message={
            selectedId === highPointId
              ? "When you save, the map shows no highpoint until you mark another node. The highpoint's own note and photos are kept, and older sessions don't change."
              : "Its title, notes and photos go with it when you save. Older sessions keep theirs."
          }
          confirmLabel="Delete node"
          onConfirm={deleteNode}
          onClose={() => setQuestion(null)}
        />
      )}
      {question === "loadLatest" && (
        <ConfirmDialog
          title="Load the latest map?"
          message="The changes you made to the nodes here will be lost."
          confirmLabel="Load latest"
          onConfirm={() => void loadLatest()}
          onClose={() => setQuestion(null)}
        />
      )}
      {blocker.state === "blocked" && (
        <ConfirmDialog
          title="Leave without saving?"
          message="Your changes to the map will be lost."
          confirmLabel="Leave"
          onConfirm={() => {
            isLeaving.current = true;
            blocker.proceed();
          }}
          // Runs just before onConfirm too, so wait to see which one it was.
          onClose={() =>
            queueMicrotask(() => {
              if (!isLeaving.current) {
                blocker.reset();
              }
            })
          }
        />
      )}
    </div>
  );
}

export default BetaMapWorkspace;
