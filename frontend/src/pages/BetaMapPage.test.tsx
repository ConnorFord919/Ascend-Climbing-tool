import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AUTOSAVE_DELAY_MS } from "../config";
import { ApiError } from "../services/apiError";
import * as betaMapService from "../services/betaMapService";
import { setDraft } from "../services/draftStorage";
import * as photoService from "../services/photoService";
import { testBetaMap, testNode } from "../test/betaMap";
import { pickPhotos, testPhoto } from "../test/photo";
import type { BetaMap, NodePlace } from "../types/betaMap";
import { nodeDraftKey } from "../utils/betaMap";
import { formatShortDate } from "../utils/dates";
import BetaMapPage from "./BetaMapPage";

vi.mock("../services/betaMapService");
vi.mock("../services/photoService");
vi.mock("../utils/compressPhoto", () => ({ compressPhoto: async (file: File) => file }));

async function renderLoaded(map: BetaMap = testBetaMap(), url = "/climbs/1/beta-map") {
  vi.mocked(betaMapService.getBetaMap).mockResolvedValue(map);
  const router = createMemoryRouter(
    [
      { path: "/climbs/:id/beta-map", element: <BetaMapPage /> },
      { path: "/projects/:id", element: <p>Project page</p> },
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
const nodeNames = () => screen.getAllByRole("button", { name: /^Node \d/ }).map((node) => node.getAttribute("aria-label"));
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
  return vi.mocked(betaMapService.saveBetaMap).mock.calls[0][1];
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
    vi.mocked(betaMapService.saveBetaMap).mockImplementation(async (_id, { revision, nodes }) => {
      const before = testBetaMap().nodes;
      return testBetaMap({
        revision: revision + 1,
        nodes: nodes.map((node) => ({ ...testNode(node.id), ...before.find(({ id }) => id === node.id), ...node })),
      });
    });
    vi.mocked(betaMapService.saveNodeText).mockImplementation(async (_id, nodeId, text) =>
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
      expect(betaMapService.getBetaMap).toHaveBeenCalledWith(1, null);
      expect(screen.getByText(`Saving to: ${formatShortDate("2026-12-26")}`)).toBeInTheDocument();
      expect(screen.queryByRole("textbox")).not.toBeInTheDocument();

      tap(button("Node 1: Start"), 100, 150);

      expect(field("Title")).toHaveValue("Start");
      expect(field("Notes")).toHaveValue("Sit start");
      expect(button("Node 1: Start")).toHaveAttribute("aria-pressed", "true");
    });

    it("selects a node with the keyboard, and goes on to the next photo and back", async () => {
      await renderLoaded();
      expect(nodeNames()).toEqual(["Node 1: Start", "Node 2"]);

      fireEvent.keyDown(button("Node 2"), { key: "Enter" });
      expect(screen.getByText("2 of 3")).toBeInTheDocument();
      click("Next");

      expect(screen.getByText("3 of 3")).toBeInTheDocument();
      expect(button("Photo 2")).toHaveAttribute("aria-pressed", "true");
      expect(nodeNames()).toEqual(["Node 3"]);
      expect(button("Next")).toBeDisabled();
      click("Previous");
      expect(nodeNames()).toEqual(["Node 1: Start", "Node 2"]);
    });

    it("saves notes as they're edited, each time based on the last save", async () => {
      await renderLoaded();
      tap(button("Node 1: Start"), 100, 150);

      edit("Notes", "Heel hook");
      await screen.findByText("Saved");
      edit("Title", "Launch");

      await waitFor(() => expect(betaMapService.saveNodeText).toHaveBeenCalledTimes(2));
      expect(vi.mocked(betaMapService.saveNodeText).mock.calls).toEqual([
        [1, "a", { title: "Start", notes: "Heel hook", textRevision: 0 }],
        [1, "a", { title: "Launch", notes: "Heel hook", textRevision: 1 }],
      ]);
      expect(await screen.findByRole("button", { name: "Node 1: Launch" })).toBeInTheDocument();
    });

    it("keeps both texts when the notes were changed elsewhere", async () => {
      await renderLoaded();
      tap(button("Node 1: Start"), 100, 150);
      vi.mocked(betaMapService.saveNodeText).mockRejectedValueOnce(new ApiError("Changed.", 409));
      fireEvent.change(field("Title"), { target: { value: "My title" } });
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
      expect(field("Title")).toHaveValue("Start");
      expect(screen.queryByText(/was changed somewhere else/)).not.toBeInTheDocument();
      fireEvent.blur(field("Notes"));
      await waitFor(() =>
        expect(betaMapService.saveNodeText).toHaveBeenLastCalledWith(
          1,
          "a",
          expect.objectContaining({ textRevision: 6, notes: expect.stringContaining("Mine") }),
        ),
      );
    });

    it("points out notes that failed to save after moving on, and won't edit the map until they are", async () => {
      await renderLoaded();
      tap(button("Node 1: Start"), 100, 150);
      vi.mocked(betaMapService.saveNodeText)
        .mockRejectedValueOnce(new ApiError("Offline."))
        .mockRejectedValueOnce(new ApiError("Offline."));
      edit("Notes", "Heel hook");
      click("Next");
      expect(await screen.findByText("The notes of node 1 aren't saved.")).toBeInTheDocument();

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
      tap(button("Node 1: Start"), 100, 150);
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
      expect(betaMapService.saveNodeText).toHaveBeenLastCalledWith(1, "a", {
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
      setDraft(nodeDraftKey(1, "a"), { base, value: { ...base, notes: "Heel hook" } });
      await renderLoaded();

      await waitFor(
        () =>
          expect(betaMapService.saveNodeText).toHaveBeenCalledWith(1, "a", {
            title: "Start",
            notes: "Heel hook",
            textRevision: 0,
          }),
        { timeout: AUTOSAVE_DELAY_MS + 1000 },
      );
      expect(screen.queryByRole("textbox")).not.toBeInTheDocument(); // no node is selected
    });

    it("doesn't move or add nodes", async () => {
      await renderLoaded();

      drag(button("Node 1: Start"), [100, 150], [200, 200]);
      tap(photo(), 200, 30);
      await startEditing();

      expect(button("Undo")).toBeDisabled();
      await act(async () => click("Save"));
      expect(betaMapService.saveBetaMap).not.toHaveBeenCalled(); // nothing changed
    });

    it("shows an older session's map read-only, with a link to the current one", async () => {
      await renderLoaded(
        testBetaMap({ isCurrent: false, session: { id: 4, date: "2026-12-01" } }),
        "/climbs/1/beta-map?session=4",
      );
      expect(betaMapService.getBetaMap).toHaveBeenCalledWith(1, 4);

      tap(button("Node 1: Start"), 100, 150);

      expect(screen.getByText("Sit start")).toBeInTheDocument();
      expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Edit map" })).not.toBeInTheDocument();
      expect(screen.getByRole("link", { name: "View the current map" })).toHaveAttribute("href", "/climbs/1/beta-map");
      expect(screen.getByRole("link", { name: "Back" })).toHaveAttribute("href", "/sessions/4");
    });

    it("asks for a photo first when the climb has none", async () => {
      await renderLoaded(testBetaMap({ revision: 0, photos: [], nodes: [], savesTo: null }));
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

  describe("editing", () => {
    it("adds a node where the photo is tapped, saves it, and can select it straight away", async () => {
      await renderLoaded();
      await startEditing();

      tap(photo(), 200, 30);
      const sent = await save();

      const added = { id: expect.any(String), photoId: 1, x: 0.5, y: 0.1 };
      expect(sent).toEqual({ revision: 3, nodes: [...savedPlaces, added] });
      expect(nodeNames()).toEqual(["Node 1: Start", "Node 2", "Node 4"]);
      tap(button("Node 1: Start"), 100, 150);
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

      drag(button("Node 1: Start"), [100, 150], [200, 75]);
      drag(button("Node 2"), [300, 150], [900, 150]);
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
      fireEvent.pointerDown(button("Node 1: Start"), at(100, 150, 1));
      fireEvent.pointerMove(button("Node 1: Start"), at(200, 150, 1));
      fireEvent.pointerDown(photo(), at(300, 30, 2));
      fireEvent.pointerUp(photo(), at(300, 30, 2));
      fireEvent.pointerUp(photo(), at(200, 150, 1));

      expect(button("Undo")).toBeDisabled();
      expect(nodeNames()).toEqual(["Node 1: Start", "Node 2"]);
    });

    it("undoes one change at a time", async () => {
      await renderLoaded();
      await startEditing();
      tap(photo(), 200, 30);
      drag(button("Node 2"), [300, 150], [300, 250]);

      click("Undo");
      expect(nodeNames()).toHaveLength(3);
      click("Undo");

      expect(nodeNames()).toHaveLength(2);
      expect(button("Undo")).toBeDisabled();
    });

    it("asks before deleting a node only if it has notes", async () => {
      await renderLoaded();
      await startEditing();

      tap(button("Node 2"), 300, 150);
      click("Delete node");
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(nodeNames()).toEqual(["Node 1: Start"]);

      tap(button("Node 1: Start"), 100, 150);
      click("Delete node");
      expect(nodeNames()).toEqual(["Node 1: Start"]);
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
      expect(nodeNames()).toEqual(["Node 1"]);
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
    async function saveWithoutAnswer(revision = 4) {
      await renderLoaded();
      await startEditing();
      tap(photo(), 200, 30);
      vi.mocked(betaMapService.saveBetaMap).mockRejectedValueOnce(new ApiError("Offline."));
      click("Save");
      await screen.findByText("Offline.");
      const { nodes } = vi.mocked(betaMapService.saveBetaMap).mock.calls[0][1];
      vi.mocked(betaMapService.getBetaMap).mockResolvedValue(
        testBetaMap({ revision, nodes: nodes.map((node) => testNode(node.id, node)) }),
      );
    }

    it("saves over its own earlier try when that one's answer got lost", async () => {
      await saveWithoutAnswer();
      tap(photo(), 200, 270);
      vi.mocked(betaMapService.saveBetaMap).mockRejectedValueOnce(new ApiError("Changed.", 409));
      await save();

      const last = vi.mocked(betaMapService.saveBetaMap).mock.calls[2][1];
      expect(last.revision).toBe(4);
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

      const last = vi.mocked(betaMapService.saveBetaMap).mock.calls[3][1];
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

      expect(betaMapService.saveBetaMap).toHaveBeenLastCalledWith(1, { revision: 3, nodes: savedPlaces });
      expect(nodeNames()).toHaveLength(2);
    });

    // Deletes node a, which the server stores without an answer getting back, and undoes that.
    // To the server a is then a new node, so it comes back without its title and notes.
    async function undoAnUnansweredDelete() {
      await renderLoaded();
      await startEditing();
      tap(button("Node 1: Start"), 100, 150);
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

    const restoredText = [1, "a", { title: "Start", notes: "Sit start", textRevision: 0 }];

    it("puts back the notes of a node whose unanswered delete was undone", async () => {
      await undoAnUnansweredDelete();
      await save();

      expect(vi.mocked(betaMapService.saveNodeText).mock.calls).toEqual([restoredText]);
      tap(button("Node 1: Start"), 100, 150);
      expect(field("Notes")).toHaveValue("Sit start");
    });

    it("still puts those notes back if doing so fails the first time", async () => {
      await undoAnUnansweredDelete();
      vi.mocked(betaMapService.saveNodeText).mockRejectedValueOnce(new ApiError("Still offline."));
      click("Save");
      await screen.findByText("Still offline.");

      await save(); // the drawing itself is stored by now, so this is no conflict

      expect(vi.mocked(betaMapService.saveNodeText).mock.calls).toEqual([restoredText, restoredText]);
      expect(button("Node 1: Start")).toBeInTheDocument();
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
      tap(button("Node 1: Start"), 100, 150);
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
      expect(await screen.findByText("Project page")).toBeInTheDocument();
    });
  });
});
