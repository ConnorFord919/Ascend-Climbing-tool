import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AUTOSAVE_DELAY_MS, PHOTO_LIMITS } from "../config";
import { ApiError } from "../services/apiError";
import * as betaMapService from "../services/betaMapService";
import { setDraft } from "../services/draftStorage";
import * as highPointService from "../services/highPointService";
import * as photoService from "../services/photoService";
import { testBetaMap, testHighPoint, testNode } from "../test/betaMap";
import { pickPhotos, testPhoto } from "../test/photo";
import type { BetaMap, NodePlace } from "../types/betaMap";
import { nodeDraftKey } from "../utils/betaMap";
import { formatShortDate } from "../utils/dates";
import BetaMapPage from "./BetaMapPage";

vi.mock("../services/betaMapService");
vi.mock("../services/highPointService");
vi.mock("../services/photoService");
vi.mock("../utils/compressPhoto", () => ({ compressPhoto: async (file: File) => file }));

// Opened from the session, where the map can be edited.
async function renderLoaded(map: BetaMap = testBetaMap(), url = "/climbs/1/beta-map?session=5") {
  vi.mocked(betaMapService.getBetaMap).mockResolvedValue(map);
  const router = createMemoryRouter(
    [
      { path: "/climbs/:id/beta-map", element: <BetaMapPage /> },
      { path: "/sessions/:id", element: <p>Session page</p> },
    ],
    { initialEntries: [url] },
  );
  render(<RouterProvider router={router} />);
  await screen.findByRole("heading", { name: /The Slab/ });
}

const button = (name: string | RegExp) => screen.getByRole("button", { name });
const click = (name: string | RegExp) => fireEvent.click(button(name));
const dialog = () => within(screen.getByRole("dialog"));
const answer = (name: string) => fireEvent.click(dialog().getByRole("button", { name }));
const nodeNames = () => screen.getAllByRole("button", { name: /^Move \d/ }).map((node) => node.getAttribute("aria-label"));
const photo = () => screen.getByRole("img", { name: "Photo of The Slab" });

// The stage is exactly as big as the test photo, 400 by 300, so 0.5 across is 200 pixels.
const at = (clientX: number, clientY: number, pointerId = 1) => ({ clientX, clientY, pointerId });

function tap(target: Element, x: number, y: number) {
  fireEvent.pointerDown(target, at(x, y));
  fireEvent.pointerUp(target, at(x, y));
}

function drag(target: Element, from: [number, number], to: [number, number]) {
  fireEvent.pointerDown(target, at(...from));
  fireEvent.pointerMove(target, at(...to));
  fireEvent.pointerUp(target, at(...to));
}

async function startEditing() {
  click("Edit map");
  await screen.findByRole("button", { name: "Save" });
}

// Saves, and returns what was sent.
async function save() {
  click("Save");
  await screen.findByRole("button", { name: "Edit map" });
  return vi.mocked(betaMapService.saveBetaMap).mock.calls[0][2];
}

const field = (name: string) => screen.getByRole("textbox", { name });

// Leaving a field saves it at once, so tests needn't wait for the autosave delay.
function edit(name: string, value: string) {
  fireEvent.change(field(name), { target: { value } });
  fireEvent.blur(field(name));
}

const place = ({ id, photoId, x, y }: NodePlace) => ({ id, photoId, x, y });
const savedPlaces = testBetaMap().nodes.map(place);

describe("BetaMapPage", () => {
  beforeEach(() => {
    vi.spyOn(Element.prototype, "clientWidth", "get").mockReturnValue(400);
    vi.spyOn(Element.prototype, "clientHeight", "get").mockReturnValue(300);
    // The real one refuses pointers made up by a test.
    vi.spyOn(Element.prototype, "setPointerCapture").mockImplementation(() => {});
    // Like the server: stores what it is given, and keeps the text of nodes that stay.
    vi.mocked(betaMapService.saveBetaMap).mockImplementation(async (_climb, _session, { revision, nodes }) => {
      const before = testBetaMap().nodes;
      return testBetaMap({
        revision: revision + 1,
        nodes: nodes.map((node) => ({ ...testNode(node.id), ...before.find(({ id }) => id === node.id), ...node })),
      });
    });
    vi.mocked(betaMapService.saveNodeText).mockImplementation(async (_climb, _session, nodeId, text) =>
      testBetaMap({
        revision: 4,
        nodes: testBetaMap().nodes.map((node) =>
          node.id === nodeId ? { ...node, ...text, textRevision: text.textRevision + 1 } : node,
        ),
      }),
    );
  });

  describe("viewing", () => {
    it("shows where edits go, and a node's notes once it is tapped", async () => {
      await renderLoaded();
      expect(betaMapService.getBetaMap).toHaveBeenCalledWith(1, 5);
      expect(screen.getByText(`Saving to: ${formatShortDate("2026-12-26")}`)).toBeInTheDocument();
      expect(screen.queryByRole("textbox")).not.toBeInTheDocument();

      tap(button("Move 1: Start"), 100, 150);

      expect(field("Title (optional)")).toHaveValue("Start");
      expect(field("Notes")).toHaveValue("Sit start");
      expect(button("Move 1: Start")).toHaveAttribute("aria-pressed", "true");
    });

    it("selects a node with the keyboard, and goes on to the next photo and back", async () => {
      await renderLoaded();
      expect(nodeNames()).toEqual(["Move 1: Start", "Move 2"]);

      fireEvent.keyDown(button("Move 2"), { key: "Enter" });
      expect(screen.getByText("2 of 3")).toBeInTheDocument();
      click("Next");

      expect(screen.getByText("3 of 3")).toBeInTheDocument();
      expect(screen.getByRole("heading", { name: "Move 3" })).toBeInTheDocument();
      expect(screen.getByText("Finish")).toBeInTheDocument();
      expect(button("Photo 2")).toHaveAttribute("aria-pressed", "true");
      expect(nodeNames()).toEqual(["Move 3"]);
      expect(button("Next")).toBeDisabled();
      click("Previous");
      expect(nodeNames()).toEqual(["Move 1: Start", "Move 2"]);
    });

    it("saves notes as they're edited, each time based on the last save", async () => {
      await renderLoaded();
      tap(button("Move 1: Start"), 100, 150);

      edit("Notes", "Heel hook");
      await screen.findByText("Saved");
      edit("Title (optional)", "Launch");

      await waitFor(() => expect(betaMapService.saveNodeText).toHaveBeenCalledTimes(2));
      expect(vi.mocked(betaMapService.saveNodeText).mock.calls).toEqual([
        [1, 5, "a", { title: "Start", notes: "Heel hook", textRevision: 0 }],
        [1, 5, "a", { title: "Launch", notes: "Heel hook", textRevision: 1 }],
      ]);
      expect(await screen.findByRole("button", { name: "Move 1: Launch" })).toBeInTheDocument();
    });

    it("takes photos in a move's notes up to the limit, and deletes one once confirmed", async () => {
      const [first, ...others] = testBetaMap().nodes;
      const withPhotos = (revision: number, ids: number[]) =>
        testBetaMap({ revision, nodes: [{ ...first, photos: ids.map((id) => testPhoto({ id })) }, ...others] });
      const full = Array.from({ length: PHOTO_LIMITS.betaMapNode }, (_, index) => 9 + index);
      vi.mocked(photoService.addNodePhoto).mockResolvedValue(withPhotos(4, full));
      vi.mocked(betaMapService.deleteNodePhoto).mockResolvedValue(withPhotos(5, full.slice(1)));
      await renderLoaded(withPhotos(3, full.slice(1)));
      tap(button("Move 1: Start"), 100, 150);
      const details = within(screen.getByRole("complementary", { name: "Node details" }));

      pickPhotos(details.getAllByLabelText("Choose photos")[0], "a.jpg"); // the next is the highpoint's
      await waitFor(() => expect(details.getAllByRole("img", { name: "Move" })).toHaveLength(full.length));
      expect(photoService.addNodePhoto).toHaveBeenCalledExactlyOnceWith(
        1,
        5,
        "a",
        expect.any(File),
        expect.any(String),
      );
      expect(details.queryByRole("button", { name: "+ Photo" })).not.toBeInTheDocument();

      fireEvent.click(details.getAllByRole("button", { name: "Delete photo" })[0]);
      expect(betaMapService.deleteNodePhoto).not.toHaveBeenCalled();
      answer("Delete photo");
      expect(await details.findByRole("button", { name: "+ Photo" })).toBeInTheDocument();
      expect(betaMapService.deleteNodePhoto).toHaveBeenCalledExactlyOnceWith(1, 5, "a", 9);
      expect(field("Notes")).toHaveValue("Sit start");
    });

    const addPhotoToFirstMove = () => {
      tap(button("Move 1: Start"), 100, 150);
      const details = within(screen.getByRole("complementary", { name: "Node details" }));
      pickPhotos(details.getAllByLabelText("Choose photos")[0], "a.jpg"); // the next is the highpoint's
    };

    it("loads the map again before editing when a photo upload got no answer", async () => {
      await renderLoaded();
      vi.mocked(photoService.addNodePhoto).mockRejectedValue(new ApiError("Offline."));
      addPhotoToFirstMove();
      fireEvent.click(await screen.findByRole("button", { name: "Dismiss" })); // the failed upload

      vi.mocked(betaMapService.getBetaMap).mockRejectedValueOnce(new ApiError("Still offline."));
      click("Edit map");
      expect(await screen.findByText("Still offline.")).toBeInTheDocument();
      expect(button("Edit map")).toBeEnabled();

      vi.mocked(betaMapService.getBetaMap).mockResolvedValue(testBetaMap({ revision: 7 }));
      await startEditing();
      expect(screen.queryByText("Still offline.")).not.toBeInTheDocument();
      expect(betaMapService.getBetaMap).toHaveBeenLastCalledWith(1, 5);
      tap(photo(), 200, 30);
      expect((await save()).revision).toBe(7);
    });

    it("starts editing only once a photo has finished uploading", async () => {
      let finishUpload = () => {};
      const added = testBetaMap({ revision: 4 });
      vi.mocked(photoService.addNodePhoto).mockImplementation(
        () => new Promise((resolve) => (finishUpload = () => resolve(added))),
      );
      await renderLoaded();
      addPhotoToFirstMove();
      await waitFor(() => expect(photoService.addNodePhoto).toHaveBeenCalled());
      vi.mocked(betaMapService.getBetaMap).mockResolvedValue(added);

      click("Edit map");
      await act(async () => {});
      expect(screen.queryByRole("button", { name: "Save" })).not.toBeInTheDocument();
      finishUpload();

      await screen.findByRole("button", { name: "Save" });
      tap(photo(), 200, 30);
      expect((await save()).revision).toBe(4);
    });

    it("warns when a photo can't be added because the map was changed elsewhere", async () => {
      await renderLoaded();
      vi.mocked(photoService.addNodePhoto).mockRejectedValue(new ApiError("Changed.", 409));
      addPhotoToFirstMove();

      expect(await screen.findByText(/was changed somewhere else/)).toBeInTheDocument();
      expect(button("Edit map")).toBeDisabled();
      fireEvent.click(await screen.findByRole("button", { name: "Dismiss" })); // failed uploads outlive the page
    });

    it("keeps the map shown when an upload's answer isn't newer", async () => {
      await renderLoaded();
      vi.mocked(photoService.addNodePhoto).mockResolvedValue(testBetaMap({ revision: 3, nodes: [testNode("a")] }));
      addPhotoToFirstMove();
      await screen.findByText("Uploading photo…");
      await waitFor(() => expect(screen.queryByText("Uploading photo…")).not.toBeInTheDocument());

      expect(photoService.addNodePhoto).toHaveBeenCalled();
      expect(nodeNames()).toEqual(["Move 1: Start", "Move 2"]);
    });

    it("keeps both texts when the notes were changed elsewhere", async () => {
      await renderLoaded();
      tap(button("Move 1: Start"), 100, 150);
      vi.mocked(betaMapService.saveNodeText).mockRejectedValueOnce(new ApiError("Changed.", 409));
      fireEvent.change(field("Title (optional)"), { target: { value: "My title" } });
      edit("Notes", "Mine");
      await screen.findByText(/was changed somewhere else/);

      const [first, ...others] = testBetaMap().nodes;
      vi.mocked(betaMapService.getBetaMap).mockResolvedValue(
        testBetaMap({ revision: 9, nodes: [{ ...first, notes: "Theirs", textRevision: 6 }, ...others] }),
      );
      click("Load the latest map");

      await waitFor(() =>
        expect((field("Notes") as HTMLTextAreaElement).value).toMatch(
          /^Theirs\n[^]*Unsaved version[^]*\nMy title\nMine$/,
        ),
      );
      expect(field("Title (optional)")).toHaveValue("Start");
      expect(screen.queryByText(/was changed somewhere else/)).not.toBeInTheDocument();
      fireEvent.blur(field("Notes"));
      await waitFor(() =>
        expect(betaMapService.saveNodeText).toHaveBeenLastCalledWith(
          1,
          5,
          "a",
          expect.objectContaining({ textRevision: 6, notes: expect.stringContaining("Mine") }),
        ),
      );
    });

    it("points out notes that failed to save after moving on, and won't edit the map until they are", async () => {
      await renderLoaded();
      tap(button("Move 1: Start"), 100, 150);
      vi.mocked(betaMapService.saveNodeText)
        .mockRejectedValueOnce(new ApiError("Offline."))
        .mockRejectedValueOnce(new ApiError("Offline."));
      edit("Notes", "Heel hook");
      click("Next");
      expect(await screen.findByText("The notes of move 1 aren't saved.")).toBeInTheDocument();

      click("Edit map"); // tries again first
      await waitFor(() => expect(betaMapService.saveNodeText).toHaveBeenCalledTimes(2));
      await waitFor(() => expect(button("Edit map")).toBeEnabled());
      expect(screen.queryByRole("button", { name: "Undo" })).not.toBeInTheDocument();

      click("Show them");
      expect(field("Notes")).toHaveValue("Heel hook");
      click("Retry");
      await screen.findByText("Saved");
      await startEditing();
    });

    // The first save of the notes gets no answer, and the next one a conflict with `stored`.
    async function editAfterAnUnansweredSave(stored: string) {
      await renderLoaded();
      tap(button("Move 1: Start"), 100, 150);
      vi.mocked(betaMapService.saveNodeText)
        .mockRejectedValueOnce(new ApiError("Offline."))
        .mockRejectedValueOnce(new ApiError("Changed.", 409));
      edit("Notes", "Heel hook");
      await screen.findByText(/Offline\./);
      const [first, ...others] = testBetaMap().nodes;
      vi.mocked(betaMapService.getBetaMap).mockResolvedValue(
        testBetaMap({ revision: 4, nodes: [{ ...first, notes: stored, textRevision: 1 }, ...others] }),
      );
      edit("Notes", "Toe hook");
    }

    it("saves notes over its own earlier save when that one's answer got lost", async () => {
      await editAfterAnUnansweredSave("Heel hook");

      expect(await screen.findByText("Saved")).toBeInTheDocument();
      expect(betaMapService.saveNodeText).toHaveBeenLastCalledWith(1, 5, "a", {
        title: "Start",
        notes: "Toe hook",
        textRevision: 1,
      });
      expect(screen.queryByText(/was changed somewhere else/)).not.toBeInTheDocument();
    });

    it("still warns if someone else changed the notes after an unanswered save", async () => {
      await editAfterAnUnansweredSave("Theirs");

      expect(await screen.findByText(/was changed somewhere else/)).toBeInTheDocument();
      expect(betaMapService.saveNodeText).toHaveBeenCalledTimes(2);
      expect(field("Notes")).toHaveValue("Toe hook");
    });

    it("saves notes that an earlier visit left unsaved", async () => {
      const base = { title: "Start", notes: "Sit start" };
      setDraft(nodeDraftKey(1, 5, "a"), { base, value: { ...base, notes: "Heel hook" } });
      // Another session's map has its own.
      setDraft(nodeDraftKey(1, 4, "b"), { base: { title: "", notes: "" }, value: { title: "", notes: "Theirs" } });
      await renderLoaded();

      await waitFor(
        () =>
          expect(betaMapService.saveNodeText).toHaveBeenCalledWith(1, 5, "a", {
            title: "Start",
            notes: "Heel hook",
            textRevision: 0,
          }),
        { timeout: AUTOSAVE_DELAY_MS + 1000 },
      );
      expect(screen.queryByRole("textbox")).not.toBeInTheDocument(); // no node is selected
      tap(button("Move 2"), 300, 150);
      expect(field("Notes")).toHaveValue("");
    });

    it("doesn't move or add nodes", async () => {
      await renderLoaded();

      drag(button("Move 1: Start"), [100, 150], [200, 200]);
      tap(photo(), 200, 30);
      await startEditing();

      expect(button("Undo")).toBeDisabled();
      await act(async () => click("Save"));
      expect(betaMapService.saveBetaMap).not.toHaveBeenCalled(); // nothing changed
    });

    it("saves every change to an older session's map in that session", async () => {
      const old = { id: 4, date: "2026-12-01" };
      vi.mocked(highPointService.markHighPoint).mockResolvedValue(testHighPoint({ nodeId: "a" }));
      await renderLoaded(
        testBetaMap({ session: old, savesTo: old, lastRevision: 8 }),
        "/climbs/1/beta-map?session=4",
      );
      expect(betaMapService.getBetaMap).toHaveBeenCalledWith(1, 4);
      expect(screen.getByText(`Saving to: ${formatShortDate("2026-12-01")}`)).toBeInTheDocument();
      expect(screen.getByRole("link", { name: "Back" })).toHaveAttribute("href", "/sessions/4");

      tap(button("Move 1: Start"), 100, 150);
      edit("Notes", "Heel hook");
      await screen.findByText("Saved");
      expect(betaMapService.saveNodeText).toHaveBeenCalledWith(1, 4, "a", expect.objectContaining({ notes: "Heel hook" }));

      click("Mark as highpoint");
      await screen.findByRole("button", { name: "Move 1: Start, highpoint" });
      expect(highPointService.markHighPoint).toHaveBeenCalledWith(1, 4, expect.objectContaining({ nodeId: "a" }));

      await startEditing();
      tap(photo(), 200, 30);
      await save();
      expect(betaMapService.saveBetaMap).toHaveBeenCalledWith(1, 4, expect.objectContaining({ revision: 4 }));
    });

    it("can only be viewed without a session, once the climb is in one", async () => {
      await renderLoaded(testBetaMap({ session: null }), "/climbs/1/beta-map");
      expect(betaMapService.getBetaMap).toHaveBeenCalledWith(1, null);

      tap(button("Move 1: Start"), 100, 150);

      expect(screen.getByText("Sit start")).toBeInTheDocument();
      expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
      expect(screen.queryByLabelText("Choose photos")).not.toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Edit map" })).not.toBeInTheDocument();
      expect(screen.getByRole("link", { name: "Back" })).toHaveAttribute("href", "/projects/1");
    });

    it("edits the starting version while the climb is in no session", async () => {
      const starting = { session: null, savesTo: null };
      vi.mocked(betaMapService.saveBetaMap).mockResolvedValue(testBetaMap({ ...starting, revision: 4 }));
      await renderLoaded(testBetaMap(starting), "/climbs/1/beta-map");
      await startEditing();
      tap(photo(), 200, 30);
      await save();

      expect(betaMapService.saveBetaMap).toHaveBeenCalledWith(1, null, expect.objectContaining({ revision: 3 }));
    });

    it.each([
      ["leaving the field", () => fireEvent.blur(field("Notes"))],
      ["pressing Edit map", () => click("Edit map")],
    ])("becomes read-only if %s saves notes after the climb was added to a session elsewhere", async (_how, saveNotes) => {
      const [first, ...others] = testBetaMap().nodes;
      vi.mocked(betaMapService.saveNodeText).mockResolvedValue(
        testBetaMap({
          session: null, // but savesTo is set now
          revision: 4,
          nodes: [{ ...first, notes: "Heel hook", textRevision: 1 }, ...others],
        }),
      );
      await renderLoaded(testBetaMap({ session: null, savesTo: null }), "/climbs/1/beta-map");
      tap(button("Move 1: Start"), 100, 150);
      fireEvent.change(field("Notes"), { target: { value: "Heel hook" } });

      saveNotes();

      expect(await screen.findByText(/^Read-only/)).toBeInTheDocument();
      await act(async () => {}); // editing would start now
      expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
      for (const name of ["Edit map", "Save"]) {
        expect(screen.queryByRole("button", { name })).not.toBeInTheDocument();
      }
      expect(screen.getByText("Heel hook")).toBeInTheDocument();
      expect(screen.queryByRole("alert")).not.toBeInTheDocument();
      expect(betaMapService.saveNodeText).toHaveBeenCalledOnce();
    });

    it("doesn't start editing if the map it loads again has since gone to a session", async () => {
      await renderLoaded(testBetaMap({ session: null, savesTo: null }), "/climbs/1/beta-map");
      vi.mocked(photoService.addNodePhoto).mockRejectedValue(new ApiError("Offline."));
      addPhotoToFirstMove();
      fireEvent.click(await screen.findByRole("button", { name: "Dismiss" })); // the failed upload

      vi.mocked(betaMapService.getBetaMap).mockResolvedValue(testBetaMap({ session: null }));
      click("Edit map");

      expect(await screen.findByText(/^Read-only/)).toBeInTheDocument();
      await act(async () => {}); // editing would start now
      expect(screen.queryByRole("button", { name: "Save" })).not.toBeInTheDocument();
    });

    it("can't be edited with view=readonly, even in the latest session", async () => {
      const [first, ...others] = testBetaMap().nodes;
      await renderLoaded(
        testBetaMap({
          photos: [1, 2, 3].map((id) => testPhoto({ id })), // no node is on the third
          nodes: [{ ...first, photos: [testPhoto({ id: 9 })] }, ...others],
          highPoint: testHighPoint({ nodeId: "b", note: "Slipped" }),
        }),
        "/climbs/1/beta-map?session=5&view=readonly&panel=highpoint",
      );
      expect(betaMapService.getBetaMap).toHaveBeenCalledWith(1, 5);

      tap(button("Move 1: Start"), 100, 150);

      expect(screen.getByText("Sit start")).toBeInTheDocument();
      expect(screen.getByRole("img", { name: "Move" })).toBeInTheDocument();
      expect(screen.getByText("Slipped")).toBeInTheDocument();
      expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
      expect(screen.queryByLabelText("Choose photos")).not.toBeInTheDocument();
      for (const name of ["Edit map", "Mark as highpoint", "Delete photo"]) {
        expect(screen.queryByRole("button", { name })).not.toBeInTheDocument();
      }
      expect(button("Photo 2")).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Photo 3" })).not.toBeInTheDocument();
      expect(screen.getByRole("link", { name: "Back" })).toHaveAttribute("href", "/projects/1");
    });

    it("says so when a read-only map has no nodes", async () => {
      await renderLoaded(
        testBetaMap({ nodes: [] }),
        "/climbs/1/beta-map?session=5&view=readonly",
      );

      expect(screen.getByText("There was no beta map yet at this point.")).toBeInTheDocument();
      expect(screen.queryByText(/Press Edit map/)).not.toBeInTheDocument();
    });

    it("asks for a photo first when the climb has none", async () => {
      await renderLoaded(
        testBetaMap({ revision: 0, photos: [], nodes: [], session: null, savesTo: null }),
        "/climbs/1/beta-map",
      );
      expect(screen.getByRole("heading", { name: "Add a photo first" })).toBeInTheDocument();
      expect(screen.getByText("Saving to: starting version")).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Edit map" })).not.toBeInTheDocument();

      vi.mocked(photoService.addClimbPhoto).mockResolvedValue(testPhoto({ id: 7 }));
      pickPhotos(screen.getByLabelText("Choose photos"), "a.jpg");

      expect(await screen.findByRole("button", { name: "Edit map" })).toBeInTheDocument();
      expect(photo()).toBeInTheDocument();
    });

    it("shows an error when the map can't be loaded", async () => {
      vi.mocked(betaMapService.getBetaMap).mockRejectedValue(new Error("Climb not found."));
      const router = createMemoryRouter([{ path: "/climbs/:id/beta-map", element: <BetaMapPage /> }], {
        initialEntries: ["/climbs/1/beta-map"],
      });
      render(<RouterProvider router={router} />);

      expect(await screen.findByRole("alert")).toHaveTextContent("Climb not found.");
    });
  });

  describe("highpoint", () => {
    // Three nodes joined on one photo.
    const nodes = [testNode("a", { x: 0.25 }), testNode("b", { x: 0.5 }), testNode("c", { x: 0.75 })];
    const sessionMap = (overrides: Partial<BetaMap> = {}) => testBetaMap({ nodes, ...overrides });
    const section = () => within(screen.getByRole("region", { name: "Highpoint" }));
    async function openFromSession(map: BetaMap) {
      await renderLoaded(map, "/climbs/1/beta-map?session=5&panel=highpoint");
      // Its effects have then run. One of them clears the note's draft, so typing any sooner,
      // which no user could, would lose that.
      await waitFor(() => expect(section().getByRole("button", { name: "Highpoint", expanded: true })).toHaveFocus());
    }
    const greenLines = () => document.querySelectorAll("line.stroke-frozen-water-600");
    const flag = () => screen.queryByTestId("highpoint-flag");
    const nodeFills = () =>
      [...document.querySelectorAll("circle[class*='fill-']")].map((circle) => circle.getAttribute("class"));

    it("marks the selected node at once, with a green line up to it and a flag", async () => {
      vi.mocked(highPointService.markHighPoint).mockResolvedValue(testHighPoint({ nodeId: "b" }));
      await renderLoaded(sessionMap(), "/climbs/1/beta-map?session=5");
      expect(flag()).not.toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Mark as highpoint" })).not.toBeInTheDocument();

      tap(button("Move 2"), 200, 150);
      const fillsBefore = nodeFills(); // selecting a node does change its colour
      click("Mark as highpoint");

      expect(await screen.findByRole("button", { name: "Move 2, highpoint" })).toBeInTheDocument();
      expect(highPointService.markHighPoint).toHaveBeenCalledExactlyOnceWith(1, 5, {
        nodeId: "b",
        currentNodeId: null,
        currentPhotoIds: [],
        textRevision: 0,
      });
      expect(flag()).toHaveAttribute("transform", expect.stringContaining("translate(200 150)"));
      expect(greenLines()).toHaveLength(1); // not the line after it
      expect(nodeFills()).toEqual(fillsBefore);
      expect(await screen.findByRole("button", { name: "Remove highpoint mark" })).toBeInTheDocument();
    });

    it("asks before moving the mark when that clears a note and photo, then starts a new one", async () => {
      vi.mocked(highPointService.markHighPoint).mockResolvedValue(testHighPoint({ nodeId: "c", textRevision: 2 }));
      vi.mocked(highPointService.saveHighPointNote).mockImplementation(async (_climb, _session, { note }) =>
        testHighPoint({ nodeId: "c", note, textRevision: 3 }),
      );
      const highPoint = testHighPoint({ nodeId: "b", note: "Slipped", textRevision: 1, photos: [testPhoto({ id: 9 })] });
      await openFromSession(sessionMap({ highPoint }));
      tap(button("Move 3"), 300, 150);

      click("Mark as highpoint");
      expect(highPointService.markHighPoint).not.toHaveBeenCalled();
      answer("Set highpoint");

      await waitFor(() => expect(field("Highpoint note")).toHaveValue(""));
      expect(highPointService.markHighPoint).toHaveBeenCalledExactlyOnceWith(1, 5, {
        nodeId: "c",
        currentNodeId: "b",
        currentPhotoIds: [9],
        textRevision: 1,
      });
      expect(section().queryByRole("img", { name: "Highpoint" })).not.toBeInTheDocument();
      expect(greenLines()).toHaveLength(2);
      await waitFor(() => expect(field("Highpoint note")).not.toHaveAttribute("readonly"));
      edit("Highpoint note", "Nearly");
      await section().findByText("Saved");
      expect(highPointService.saveHighPointNote).toHaveBeenCalledExactlyOnceWith(1, 5, {
        note: "Nearly",
        textRevision: 2,
      });
    });

    it("also asks while a photo is uploading, and then waits for it", async () => {
      let finishUpload = () => {};
      vi.mocked(photoService.addHighPointPhoto).mockImplementation(
        () =>
          new Promise((resolve) => {
            finishUpload = () => resolve(testHighPoint({ nodeId: "b", photos: [testPhoto({ id: 9 })] }));
          }),
      );
      vi.mocked(highPointService.markHighPoint).mockResolvedValue(testHighPoint({ nodeId: "c", textRevision: 1 }));
      await openFromSession(sessionMap({ highPoint: testHighPoint({ nodeId: "b" }) }));
      pickPhotos(section().getByLabelText("Choose photos"), "a.jpg");
      await waitFor(() => expect(photoService.addHighPointPhoto).toHaveBeenCalled());

      tap(button("Move 3"), 300, 150);
      click("Mark as highpoint");
      answer("Set highpoint");
      await act(async () => {});
      expect(highPointService.markHighPoint).not.toHaveBeenCalled();
      // Not in act(), which would render the photo before the mark is sent.
      finishUpload();

      await waitFor(() =>
        expect(highPointService.markHighPoint).toHaveBeenCalledWith(
          1,
          5,
          expect.objectContaining({ nodeId: "c", currentPhotoIds: [9] }),
        ),
      );
    });

    it("warns when the highpoint was changed elsewhere before the mark was moved", async () => {
      vi.mocked(highPointService.markHighPoint).mockRejectedValue(new ApiError("Changed.", 409));
      await openFromSession(sessionMap({ highPoint: testHighPoint({ nodeId: "b", note: "Slipped" }) }));
      tap(button("Move 3"), 300, 150);
      click("Mark as highpoint");
      answer("Set highpoint");

      expect(await screen.findByText(/was changed somewhere else/)).toBeInTheDocument();
      expect(button("Move 2, highpoint")).toBeInTheDocument();
      expect(field("Highpoint note")).toHaveValue("Slipped");
    });

    it("doesn't move the mark while the note can't be saved", async () => {
      vi.mocked(highPointService.saveHighPointNote).mockRejectedValue(new ApiError("Offline."));
      await openFromSession(sessionMap());
      fireEvent.change(field("Highpoint note"), { target: { value: "Last move" } });
      tap(button("Move 2"), 200, 150);
      click("Mark as highpoint");

      expect(await screen.findByText(/note isn't saved yet/)).toBeInTheDocument();
      expect(highPointService.markHighPoint).not.toHaveBeenCalled();
      expect(field("Highpoint note")).toHaveValue("Last move");
    });

    it("opens at the highpoint, on its photo, when the link asks for it", async () => {
      await openFromSession(testBetaMap({ highPoint: testHighPoint({ nodeId: "c", note: "Last move" }) }));

      expect(button("Photo 2")).toHaveAttribute("aria-pressed", "true");
      expect(button("Move 3, highpoint")).toHaveAttribute("aria-pressed", "true");
      await waitFor(() => expect(section().getByRole("button", { name: "Highpoint" })).toHaveFocus());
      expect(field("Highpoint note")).toHaveValue("Last move");
    });

    it.each([
      ["the project page", { session: null }, "/climbs/1/beta-map?panel=highpoint"],
      ["a session being looked back at", {}, "/climbs/1/beta-map?session=5&view=readonly&panel=highpoint"],
    ])("shows it read-only from %s", async (_from, overrides, url) => {
      const highPoint = testHighPoint({ nodeId: "b", note: "Slipped", photos: [testPhoto({ id: 9 })] });
      await renderLoaded(sessionMap({ highPoint, ...overrides }), url);

      expect(section().getByText("Move 2")).toBeInTheDocument();
      expect(section().getByText("Slipped")).toBeInTheDocument();
      expect(section().getByRole("img", { name: "Highpoint" })).toBeInTheDocument();
      expect(flag()).toBeInTheDocument();
      tap(button("Move 3"), 300, 150);
      expect(screen.queryByRole("button", { name: "Mark as highpoint" })).not.toBeInTheDocument();
      expect(screen.queryByRole("textbox", { name: "Highpoint note" })).not.toBeInTheDocument();
    });

    it("takes a note, and photos up to the limit, when the climb has no map", async () => {
      const full = Array.from({ length: PHOTO_LIMITS.highPoint }, (_, index) => testPhoto({ id: 9 + index }));
      const withRoom = full.slice(1);
      const saved = testHighPoint({ note: "Last move", textRevision: 1 });
      vi.mocked(highPointService.saveHighPointNote).mockResolvedValue({ ...saved, photos: withRoom });
      vi.mocked(photoService.addHighPointPhoto).mockResolvedValue({ ...saved, photos: full });
      vi.mocked(highPointService.deleteHighPointPhoto).mockResolvedValue({ ...saved, photos: withRoom });
      const highPoint = testHighPoint({ photos: withRoom });
      await openFromSession(sessionMap({ revision: 0, photos: [], nodes: [], highPoint }));

      edit("Highpoint note", "Last move");
      await section().findByText("Saved");
      expect(highPointService.saveHighPointNote).toHaveBeenCalledWith(1, 5, { note: "Last move", textRevision: 0 });

      pickPhotos(section().getByLabelText("Choose photos"), "a.jpg");
      await waitFor(() => expect(section().getAllByRole("img", { name: "Highpoint" })).toHaveLength(full.length));
      expect(photoService.addHighPointPhoto).toHaveBeenCalledWith(1, 5, expect.any(File), expect.any(String));
      expect(section().queryByRole("button", { name: "+ Photo" })).not.toBeInTheDocument();

      fireEvent.click(section().getAllByRole("button", { name: "Delete photo" })[0]);
      expect(highPointService.deleteHighPointPhoto).not.toHaveBeenCalled();
      answer("Delete photo");
      expect(await section().findByRole("button", { name: "+ Photo" })).toBeInTheDocument();
      expect(highPointService.deleteHighPointPhoto).toHaveBeenCalledWith(1, 5, 9);
      expect(field("Highpoint note")).toHaveValue("Last move");
    });

    it("keeps a note being typed when the climb's first photo arrives", async () => {
      vi.mocked(photoService.addClimbPhoto).mockResolvedValue(testPhoto({ id: 7 }));
      await openFromSession(sessionMap({ revision: 0, photos: [], nodes: [] }));
      const note = field("Highpoint note");
      fireEvent.change(note, { target: { value: "Last mo" } });

      const [climbPhotos] = screen.getAllByLabelText("Choose photos");
      pickPhotos(climbPhotos, "a.jpg");
      await screen.findByRole("button", { name: "Edit map" });

      expect(photoService.addClimbPhoto).toHaveBeenCalledOnce();
      expect(field("Highpoint note")).toBe(note); // the same box, so the cursor stays in it
      expect(note).toHaveValue("Last mo");
    });

    it("keeps both notes when it was changed elsewhere", async () => {
      vi.mocked(highPointService.saveHighPointNote).mockRejectedValueOnce(new ApiError("Changed.", 409));
      await openFromSession(sessionMap());
      edit("Highpoint note", "Mine");
      await screen.findByText(/was changed somewhere else/);

      vi.mocked(betaMapService.getBetaMap).mockResolvedValue(
        sessionMap({ highPoint: testHighPoint({ note: "Theirs", textRevision: 6 }) }),
      );
      click("Load the latest map");

      await waitFor(() =>
        expect((field("Highpoint note") as HTMLTextAreaElement).value).toMatch(/^Theirs\n[^]*\nMine$/),
      );
      vi.mocked(highPointService.saveHighPointNote).mockResolvedValue(testHighPoint({ textRevision: 7 }));
      fireEvent.blur(field("Highpoint note"));
      await waitFor(() =>
        expect(highPointService.saveHighPointNote).toHaveBeenLastCalledWith(
          1,
          5,
          expect.objectContaining({ textRevision: 6 }),
        ),
      );
    });

    it("warns before deleting its node, then shows no marker but still the note", async () => {
      await openFromSession(sessionMap({ highPoint: testHighPoint({ nodeId: "b", note: "Slipped" }) }));
      await startEditing();
      const deleteIt = () => {
        tap(button("Move 2, highpoint"), 200, 150);
        click("Delete node");
        expect(screen.getByRole("dialog", { name: "Delete your highpoint node?" })).toBeInTheDocument();
        answer("Delete node");
      };

      deleteIt();
      expect(flag()).not.toBeInTheDocument();
      expect(greenLines()).toHaveLength(0);
      click("Undo");
      expect(flag()).toBeInTheDocument();

      deleteIt();
      await save();
      expect(flag()).not.toBeInTheDocument();
      expect(field("Highpoint note")).toHaveValue("Slipped");
    });
  });

  describe("editing", () => {
    it("adds a node where the photo is tapped, saves it, and can select it straight away", async () => {
      await renderLoaded();
      await startEditing();

      tap(photo(), 200, 30);
      const sent = await save();

      const added = { id: expect.any(String), photoId: 1, x: 0.5, y: 0.1 };
      expect(sent).toEqual({ revision: 3, nodes: [...savedPlaces, added] });
      expect(nodeNames()).toEqual(["Move 1: Start", "Move 2", "Move 4"]);
      tap(button("Move 1: Start"), 100, 150);
      expect(field("Notes")).toHaveValue("Sit start");
    });

    it("inserts a node where a line is tapped", async () => {
      await renderLoaded();
      await startEditing();

      tap(document.querySelector("[data-insert-at]")!, 200, 150);
      const sent = await save();

      expect(sent.nodes).toEqual([
        savedPlaces[0],
        { id: expect.any(String), photoId: 1, x: 0.5, y: 0.5 },
        savedPlaces[1],
        savedPlaces[2],
      ]);
    });

    it("moves a node by dragging it, but not off the photo", async () => {
      await renderLoaded();
      await startEditing();

      drag(button("Move 1: Start"), [100, 150], [200, 75]);
      drag(button("Move 2"), [300, 150], [900, 150]);
      const sent = await save();

      expect(sent.nodes).toEqual([
        { ...savedPlaces[0], x: 0.5, y: 0.25 },
        { ...savedPlaces[1], x: 1 },
        savedPlaces[2],
      ]);
    });

    it("adds and moves nothing when a finger slides or a second one touches", async () => {
      await renderLoaded();
      await startEditing();

      drag(photo(), [200, 30], [240, 60]);

      fireEvent.pointerDown(photo(), at(150, 30, 1));
      fireEvent.pointerDown(photo(), at(250, 30, 2));
      fireEvent.pointerUp(photo(), at(150, 30, 1));
      fireEvent.pointerUp(photo(), at(250, 30, 2));

      // Two fingers again, but the first was already dragging a node.
      fireEvent.pointerDown(button("Move 1: Start"), at(100, 150, 1));
      fireEvent.pointerMove(button("Move 1: Start"), at(200, 150, 1));
      fireEvent.pointerDown(photo(), at(300, 30, 2));
      fireEvent.pointerUp(photo(), at(300, 30, 2));
      fireEvent.pointerUp(photo(), at(200, 150, 1));

      expect(button("Undo")).toBeDisabled();
      expect(nodeNames()).toEqual(["Move 1: Start", "Move 2"]);
    });

    it("undoes one change at a time", async () => {
      await renderLoaded();
      await startEditing();
      tap(photo(), 200, 30);
      drag(button("Move 2"), [300, 150], [300, 250]);

      click("Undo");
      expect(nodeNames()).toHaveLength(3);
      click("Undo");

      expect(nodeNames()).toHaveLength(2);
      expect(button("Undo")).toBeDisabled();
    });

    it("undoes with Ctrl+Z or Cmd+Z, but not with Shift or behind a question", async () => {
      const pressZ = (keys: KeyboardEventInit) => fireEvent.keyDown(document.body, { key: "z", ...keys });
      await renderLoaded();
      pressZ({ ctrlKey: true }); // not editing yet
      await startEditing();
      tap(photo(), 200, 30);
      tap(photo(), 200, 270);

      pressZ({ ctrlKey: true, shiftKey: true });
      click("Cancel");
      pressZ({ ctrlKey: true });
      answer("Cancel");
      expect(nodeNames()).toHaveLength(4);

      pressZ({ ctrlKey: true });
      expect(nodeNames()).toHaveLength(3);
      pressZ({ metaKey: true });
      expect(nodeNames()).toHaveLength(2);
      pressZ({ ctrlKey: true }); // nothing left to undo
      expect(nodeNames()).toHaveLength(2);
    });

    it("asks before deleting a node whose notes only have a photo", async () => {
      await renderLoaded(testBetaMap({ nodes: [testNode("a", { photos: [testPhoto({ id: 9 })] })] }));
      await startEditing();

      tap(button("Move 1"), 200, 150);
      click("Delete node");

      expect(screen.getByRole("dialog", { name: "Delete this node?" })).toBeInTheDocument();
      expect(nodeNames()).toHaveLength(1);
    });

    it("asks before deleting a node only if it has notes", async () => {
      await renderLoaded();
      await startEditing();

      tap(button("Move 2"), 300, 150);
      click("Delete node");
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(nodeNames()).toEqual(["Move 1: Start"]);

      tap(button("Move 1: Start"), 100, 150);
      click("Delete node");
      expect(nodeNames()).toEqual(["Move 1: Start"]);
      answer("Delete node");

      expect((await save()).nodes).toEqual([savedPlaces[2]]);
    });

    it("discards changes on Cancel, asking only if there are any", async () => {
      await renderLoaded();
      await startEditing();
      click("Cancel");
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

      await startEditing();
      tap(photo(), 200, 30);
      click("Cancel");
      expect(nodeNames()).toHaveLength(3);
      answer("Discard");

      expect(button("Edit map")).toBeInTheDocument();
      expect(nodeNames()).toHaveLength(2);
      expect(betaMapService.saveBetaMap).not.toHaveBeenCalled();
    });

    it("warns when the map was changed elsewhere, and only drops the changes when told to", async () => {
      await renderLoaded();
      await startEditing();
      tap(photo(), 200, 30);
      vi.mocked(betaMapService.saveBetaMap).mockRejectedValue(new ApiError("Changed.", 409));
      click("Save");

      expect(await screen.findByRole("alert")).toHaveTextContent("changed somewhere else");
      expect(nodeNames()).toHaveLength(3);
      expect(button("Save")).toBeDisabled();

      vi.mocked(betaMapService.getBetaMap).mockResolvedValue(testBetaMap({ revision: 9, nodes: [testNode("z")] }));
      click("Load the latest map");
      expect(betaMapService.getBetaMap).toHaveBeenCalledTimes(1); // asks first
      answer("Load latest");

      expect(await screen.findByRole("button", { name: "Edit map" })).toBeEnabled();
      expect(nodeNames()).toEqual(["Move 1"]);
      expect(betaMapService.saveBetaMap).toHaveBeenCalledTimes(1);
    });

    it("keeps the changes when saving fails", async () => {
      await renderLoaded();
      await startEditing();
      tap(photo(), 200, 30);
      vi.mocked(betaMapService.saveBetaMap).mockRejectedValueOnce(new ApiError("Offline."));
      click("Save");

      expect(await screen.findByRole("alert")).toHaveTextContent("Offline.");
      expect((await save()).nodes).toHaveLength(4);
    });

    // The server stored an added node, but its answer got lost. Its map is then at `revision`.
    async function saveWithoutAnswer(revision = 4, map = testBetaMap()) {
      await renderLoaded(map);
      await startEditing();
      tap(photo(), 200, 30);
      vi.mocked(betaMapService.saveBetaMap).mockRejectedValueOnce(new ApiError("Offline."));
      click("Save");
      await screen.findByText("Offline.");
      const { nodes } = vi.mocked(betaMapService.saveBetaMap).mock.calls[0][2];
      vi.mocked(betaMapService.getBetaMap).mockResolvedValue(
        testBetaMap({ revision, nodes: nodes.map((node) => testNode(node.id, node)) }),
      );
    }

    it.each([
      ["the latest session", 3, 4],
      ["an older session, after later ones were edited", 8, 9],
    ])("saves over its own earlier try in %s when that one's answer got lost", async (_which, lastRevision, stored) => {
      await saveWithoutAnswer(stored, testBetaMap({ lastRevision }));
      tap(photo(), 200, 270);
      vi.mocked(betaMapService.saveBetaMap).mockRejectedValueOnce(new ApiError("Changed.", 409));
      await save();

      const last = vi.mocked(betaMapService.saveBetaMap).mock.calls[2][2];
      expect(last.revision).toBe(stored);
      expect(last.nodes).toHaveLength(5);
    });

    it("recognises its first try as its own even when a second one got no answer either", async () => {
      await saveWithoutAnswer(); // the only one the server stored
      tap(photo(), 200, 270);
      vi.mocked(betaMapService.saveBetaMap).mockRejectedValueOnce(new ApiError("Still offline."));
      click("Save");
      await screen.findByText("Still offline.");

      tap(photo(), 40, 30);
      vi.mocked(betaMapService.saveBetaMap).mockRejectedValueOnce(new ApiError("Changed.", 409));
      await save();

      const last = vi.mocked(betaMapService.saveBetaMap).mock.calls[3][2];
      expect(last.revision).toBe(4);
      expect(last.nodes).toHaveLength(6);
      expect(screen.queryByText(/was changed somewhere else/)).not.toBeInTheDocument();
    });

    it("still warns if someone else saved after its own unanswered try", async () => {
      await saveWithoutAnswer(5);
      tap(photo(), 200, 270);
      vi.mocked(betaMapService.saveBetaMap).mockRejectedValueOnce(new ApiError("Changed.", 409));
      click("Save");

      expect(await screen.findByText(/was changed somewhere else/)).toBeInTheDocument();
      expect(betaMapService.saveBetaMap).toHaveBeenCalledTimes(2);
      expect(nodeNames()).toHaveLength(4);
    });

    it("after an unanswered save, also saves a drawing that was undone to the original", async () => {
      await saveWithoutAnswer();
      click("Undo");
      await save();

      expect(betaMapService.saveBetaMap).toHaveBeenLastCalledWith(1, 5, { revision: 3, nodes: savedPlaces });
      expect(nodeNames()).toHaveLength(2);
    });

    // Deletes node a, which the server stores without an answer getting back, and undoes that.
    // To the server a is then a new node, so it comes back without its title and notes.
    async function undoAnUnansweredDelete() {
      const [withPhoto, ...rest] = testBetaMap().nodes;
      await renderLoaded(testBetaMap({ nodes: [{ ...withPhoto, photos: [testPhoto({ id: 9 })] }, ...rest] }));
      await startEditing();
      tap(button("Move 1: Start"), 100, 150);
      click("Delete node");
      answer("Delete node");
      const [first, ...others] = testBetaMap().nodes;
      vi.mocked(betaMapService.saveBetaMap)
        .mockRejectedValueOnce(new ApiError("Offline."))
        .mockRejectedValueOnce(new ApiError("Changed.", 409))
        .mockResolvedValue(testBetaMap({ revision: 5, nodes: [{ ...first, title: "", notes: "" }, ...others] }));
      vi.mocked(betaMapService.getBetaMap).mockResolvedValue(testBetaMap({ revision: 4, nodes: others }));
      click("Save");
      await screen.findByText("Offline.");
      click("Undo");
    }

    const restoredText = [1, 5, "a", { title: "Start", notes: "Sit start", textRevision: 0 }];

    it("puts back the notes and photos of a node whose unanswered delete was undone", async () => {
      await undoAnUnansweredDelete();
      await save();

      const [first, ...others] = savedPlaces;
      expect(betaMapService.saveBetaMap).toHaveBeenLastCalledWith(1, 5, {
        revision: 4,
        nodes: [{ ...first, notePhotoIds: [9] }, ...others],
      });
      expect(vi.mocked(betaMapService.saveNodeText).mock.calls).toEqual([restoredText]);
      tap(button("Move 1: Start"), 100, 150);
      expect(field("Notes")).toHaveValue("Sit start");
    });

    it("still puts those notes back if doing so fails the first time", async () => {
      await undoAnUnansweredDelete();
      vi.mocked(betaMapService.saveNodeText).mockRejectedValueOnce(new ApiError("Still offline."));
      click("Save");
      await screen.findByText("Still offline.");

      await save(); // the drawing itself is stored by now, so this is no conflict

      expect(vi.mocked(betaMapService.saveNodeText).mock.calls).toEqual([restoredText, restoredText]);
      expect(button("Move 1: Start")).toBeInTheDocument();
    });

    it("after an unanswered save, shows what the server has on Cancel", async () => {
      await saveWithoutAnswer();
      click("Cancel");
      answer("Discard");

      await screen.findByRole("button", { name: "Edit map" });
      expect(betaMapService.getBetaMap).toHaveBeenCalledTimes(2);
      expect(nodeNames()).toHaveLength(3);
    });

    it("starts from notes that were still being saved", async () => {
      await renderLoaded();
      tap(button("Move 1: Start"), 100, 150);
      fireEvent.change(field("Notes"), { target: { value: "Heel hook" } });

      await startEditing();
      tap(photo(), 200, 30);

      expect(betaMapService.saveNodeText).toHaveBeenCalledOnce();
      expect((await save()).revision).toBe(4); // the one that saving the notes gave
    });

    it("won't add nodes to a photo that was removed from the climb", async () => {
      await renderLoaded(testBetaMap({ removedPhotoIds: [1] }));
      await startEditing();

      tap(photo(), 200, 30);

      expect(screen.getByRole("alert")).toHaveTextContent("This photo was removed from the climb");
      expect(nodeNames()).toHaveLength(2);
    });

    it("asks before leaving with unsaved changes", async () => {
      await renderLoaded();
      await startEditing();
      const isTabKept = () => !window.dispatchEvent(new Event("beforeunload", { cancelable: true }));
      expect(isTabKept()).toBe(false);
      tap(photo(), 200, 30);
      expect(isTabKept()).toBe(true);

      fireEvent.click(screen.getByRole("link", { name: "Back" }));
      await screen.findByRole("dialog", { name: "Leave without saving?" });
      answer("Cancel");
      await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
      expect(nodeNames()).toHaveLength(3);

      fireEvent.click(screen.getByRole("link", { name: "Back" }));
      await screen.findByRole("dialog", { name: "Leave without saving?" });
      answer("Leave");
      expect(await screen.findByText("Session page")).toBeInTheDocument();
    });
  });
});
