import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PHOTO_LIMITS } from "../config";
import { waitForSaves } from "../hooks/useAutosave";
import * as climbService from "../services/climbService";
import * as photoService from "../services/photoService";
import { testClimb } from "../test/climb";
import { pickPhotos, testPhoto } from "../test/photo";
import { testTimeline } from "../test/session";
import type { ClimbTimelineEntry } from "../types/session";
import ProjectPage from "./ProjectPage";

vi.mock("../services/climbService");
vi.mock("../services/photoService");
vi.mock("../utils/compressPhoto", () => ({ compressPhoto: async (file: File) => file }));

function testEntry(sessionId: number, notes: string[], overrides: Partial<ClimbTimelineEntry> = {}): ClimbTimelineEntry {
  return {
    sessionId,
    date: "2026-12-01",
    sessionTitle: null,
    sessionLocationName: null,
    attempts: 0,
    sent: false,
    highPoint: null,
    hasBetaMap: false,
    blocks: notes.map((text, index) => ({ id: sessionId * 10 + index, sessionClimbId: sessionId, type: "text", text })),
    ...overrides,
  };
}

function renderPage() {
  render(
    <MemoryRouter initialEntries={["/projects/1"]}>
      <Routes>
        <Route path="/sessions" element={<p>All sessions list</p>} />
        <Route path="/projects" element={<p>All projects list</p>} />
        <Route path="/projects/:id" element={<ProjectPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

const openMenu = async () => fireEvent.click(await screen.findByRole("button", { name: "Options for The Slab" }));

describe("ProjectPage", () => {
  beforeEach(() => void vi.clearAllMocks());

  it("shows each session's date, attempts and notes in the order given", async () => {
    vi.mocked(climbService.getClimbTimeline).mockResolvedValue(
      testTimeline({
        entries: [
          testEntry(5, ["Worked the crux", "Try the heel hook"], {
            attempts: 4,
            highPoint: { nodeNumber: 2, nodeTitle: "Crux", note: "Last move", photos: [testPhoto()] },
          }),
          testEntry(6, [""], { date: "2026-12-20", attempts: 1, sent: true, sessionTitle: "Evening" }),
        ],
      }),
    );
    renderPage();

    expect(await screen.findByRole("heading", { name: "The Slab" })).toBeInTheDocument();
    expect(climbService.getClimbTimeline).toHaveBeenCalledWith(1);
    expect(screen.getByText("2 sessions · 5 attempts")).toBeInTheDocument();

    const [first, second] = screen.getAllByRole("link", { name: /2026/ }).map((link) => link.closest("li")!);
    expect(within(first).getByRole("link")).toHaveAttribute("href", "/sessions/5?from=/projects/1");
    expect(within(first).getByText("4 attempts")).toBeInTheDocument();
    const highPoint = within(within(first).getByRole("region", { name: "Highpoint" }));
    expect(highPoint.getByText("Move 2: Crux")).toBeInTheDocument();
    expect(highPoint.getByText("Last move")).toBeInTheDocument();
    expect(highPoint.getByRole("img", { name: "Highpoint" })).toBeInTheDocument();
    expect(within(second).queryByRole("region", { name: "Highpoint" })).not.toBeInTheDocument();
    expect(within(first).getAllByRole("listitem").map((note) => note.textContent)).toEqual([
      "Worked the crux",
      "Try the heel hook",
    ]);

    expect(within(second).getByText("1 attempt")).toBeInTheDocument();
    expect(within(second).getByText("Sent")).toBeInTheDocument();
    expect(within(second).getByText("Evening")).toBeInTheDocument();
    expect(within(second).getByText("No notes from this session.")).toBeInTheDocument();
  });

  it("doesn't link to a beta map for a climb that isn't a project", async () => {
    vi.mocked(climbService.getClimbTimeline).mockResolvedValue(
      testTimeline({
        climb: testClimb({ isProject: false, projectStatus: null }),
        hasBetaMap: true, // kept from when it was one
        entries: [testEntry(5, [], { hasBetaMap: true })],
      }),
    );
    renderPage();

    await screen.findByRole("heading", { name: "The Slab" });
    expect(screen.queryByRole("link", { name: /beta map/i })).not.toBeInTheDocument();
  });

  it("links to the map to edit while the climb is in no session", async () => {
    vi.mocked(climbService.getClimbTimeline).mockResolvedValue(testTimeline({ hasBetaMap: true }));
    renderPage();

    expect(await screen.findByRole("link", { name: "Beta map of The Slab" })).toHaveAttribute(
      "href",
      "/climbs/1/beta-map",
    );
  });

  it("doesn't offer to create a map once the climb is in a session", async () => {
    vi.mocked(climbService.getClimbTimeline).mockResolvedValue(testTimeline({ entries: [testEntry(5, [])] }));
    renderPage();

    await screen.findByRole("heading", { name: "The Slab" });
    expect(screen.queryByRole("link", { name: /beta map/i })).not.toBeInTheDocument();
  });

  it("only links to view the map, and the one of each session that had one, once in a session", async () => {
    vi.mocked(climbService.getClimbTimeline).mockResolvedValue(
      testTimeline({ hasBetaMap: true, entries: [testEntry(5, []), testEntry(6, [], { hasBetaMap: true })] }),
    );
    renderPage();

    expect(await screen.findByRole("link", { name: "View beta map of The Slab" })).toHaveAttribute(
      "href",
      "/climbs/1/beta-map",
    );
    // Only the second session has one.
    expect(screen.getByRole("link", { name: "Beta map from this session" })).toHaveAttribute(
      "href",
      "/climbs/1/beta-map?session=6&view=readonly",
    );
  });

  it("explains how to get notes when there are no sessions yet", async () => {
    vi.mocked(climbService.getClimbTimeline).mockResolvedValue(testTimeline());
    renderPage();

    expect(await screen.findByText(/^No sessions yet/)).toBeInTheDocument();
  });

  it("shows a session's photos with or without a caption, and opens one at full size", async () => {
    const photoBlock = (id: number, text: string) =>
      ({ id, sessionClimbId: 5, type: "photo", text, photo: testPhoto({ id }) }) as const;
    vi.mocked(climbService.getClimbTimeline).mockResolvedValue(
      testTimeline({ entries: [testEntry(5, [], { blocks: [photoBlock(1, ""), photoBlock(2, "The crux")] })] }),
    );
    renderPage();

    const thumbnail = await screen.findByRole("img", { name: "The crux" });
    expect(screen.getByRole("img", { name: "Photo" })).toBeInTheDocument();
    expect(thumbnail).toHaveAttribute("src", "http://localhost:5000/api/media-files/2-thumb.webp?signature=x");
    fireEvent.click(thumbnail);

    expect(within(screen.getByRole("dialog")).getByRole("img")).toHaveAttribute(
      "src",
      "http://localhost:5000/api/media-files/2.webp?signature=x",
    );
  });

  it("adds a photo to the project up to the limit, and deletes one once confirmed", async () => {
    const limit = PHOTO_LIMITS.climb;
    const oneShort = Array.from({ length: limit - 1 }, (_, index) => testPhoto({ id: index + 1 }));
    vi.mocked(climbService.getClimbTimeline).mockResolvedValue(testTimeline({ photos: oneShort }));
    vi.mocked(photoService.addClimbPhoto).mockResolvedValue(testPhoto({ id: limit }));
    renderPage();
    const photos = within(await screen.findByRole("region", { name: "Photos" }));

    pickPhotos(photos.getByLabelText("Choose photos"), "a.jpg");
    await waitFor(() => expect(photos.queryAllByRole("img")).toHaveLength(limit));
    expect(photoService.addClimbPhoto).toHaveBeenCalledWith(1, expect.any(File), expect.any(String));
    expect(photos.queryByRole("button", { name: "+ Photo" })).not.toBeInTheDocument();

    fireEvent.click(photos.getAllByRole("button", { name: "Delete photo" })[0]);
    expect(photoService.deleteClimbPhoto).not.toHaveBeenCalled();
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Delete photo" }));
    await waitFor(() => expect(photos.queryAllByRole("img")).toHaveLength(limit - 1));
    expect(photoService.deleteClimbPhoto).toHaveBeenCalledWith(1, 1);
    expect(photos.getByRole("button", { name: "+ Photo" })).toBeInTheDocument();
  });

  it("offers to create a beta map when there is none, and warns before deleting a photo a map uses", async () => {
    vi.mocked(climbService.getClimbTimeline).mockResolvedValue(
      testTimeline({ photos: [testPhoto({ id: 1 }), testPhoto({ id: 2 })], betaMapPhotoIds: [2] }),
    );
    renderPage();
    expect(await screen.findByRole("link", { name: "Create beta map of The Slab" })).toHaveAttribute(
      "href",
      "/climbs/1/beta-map",
    );
    const [unused, used] = screen.getAllByRole("button", { name: "Delete photo" });

    fireEvent.click(unused);
    expect(screen.getByRole("dialog")).not.toHaveTextContent("beta map");
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Cancel" }));
    fireEvent.click(used);
    expect(screen.getByRole("dialog")).toHaveTextContent("The beta map uses this photo.");
  });

  it.each([
    ["unused", [], /climb, its photos and its beta map will be deleted/],
    ["sent", [testEntry(5, ["Crux"], { sent: true })], /stays in your logbook with its photos/],
  ])("explains what deleting an %s project does, then deletes it", async (_kind, entries, message) => {
    vi.mocked(climbService.getClimbTimeline).mockResolvedValue(testTimeline({ entries }));
    vi.mocked(climbService.deleteProject).mockRejectedValueOnce(new Error("Offline.")).mockResolvedValue();
    renderPage();
    const confirmDelete = async () => {
      await openMenu();
      fireEvent.click(screen.getByRole("button", { name: "Delete" }));
      const dialog = within(screen.getByRole("dialog"));
      expect(dialog.getByText(message)).toBeInTheDocument();
      fireEvent.click(dialog.getByRole("button", { name: "Delete" }));
    };

    await confirmDelete();
    expect(await screen.findByRole("alert")).toHaveTextContent("Offline.");
    await confirmDelete();

    expect(await screen.findByText("All projects list")).toBeInTheDocument();
    expect(climbService.deleteProject).toHaveBeenCalledWith(1);
  });

  it("shelves the project from the menu, and then offers to move it back", async () => {
    vi.mocked(climbService.getClimbTimeline).mockResolvedValue(testTimeline());
    vi.mocked(climbService.updateProjectStatus).mockResolvedValue(testClimb({ projectStatus: "shelved" }));
    renderPage();

    await openMenu();
    fireEvent.click(screen.getByRole("button", { name: "Shelve" }));

    expect(await screen.findByText("Shelved project")).toBeInTheDocument();
    expect(climbService.updateProjectStatus).toHaveBeenCalledWith(1, "shelved");
    await openMenu();
    expect(screen.getByRole("button", { name: "Move to ongoing" })).toBeInTheDocument();
  });

  it("can't be deleted while a photo is uploading", async () => {
    vi.mocked(climbService.getClimbTimeline).mockResolvedValue(testTimeline());
    let finishUpload = () => {};
    vi.mocked(photoService.addClimbPhoto).mockImplementation(
      () => new Promise((resolve) => (finishUpload = () => resolve(testPhoto()))),
    );
    renderPage();

    pickPhotos(await screen.findByLabelText("Choose photos"), "a.jpg");
    await waitFor(() => expect(photoService.addClimbPhoto).toHaveBeenCalled());
    await openMenu();
    expect(screen.getByRole("button", { name: "Delete" })).toBeDisabled();

    finishUpload();
    await waitFor(() => expect(screen.getByRole("button", { name: "Delete" })).toBeEnabled());
  });

  it("stays on the page the user went to while the project was being deleted", async () => {
    vi.mocked(climbService.getClimbTimeline).mockResolvedValue(testTimeline());
    let finishDelete = () => {};
    vi.mocked(climbService.deleteProject).mockImplementation(
      () => new Promise((resolve) => (finishDelete = resolve)),
    );
    renderPage();
    await openMenu();
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Delete" }));

    fireEvent.click(screen.getByRole("link", { name: "session" }));
    expect(screen.getByText("All sessions list")).toBeInTheDocument();
    const saved = vi.fn();
    void waitForSaves().then(saved);
    await act(async () => {});
    expect(saved).not.toHaveBeenCalled(); // lists of climbs wait for the delete
    await act(async () => finishDelete());
    await waitFor(() => expect(saved).toHaveBeenCalled());

    expect(screen.getByText("All sessions list")).toBeInTheDocument();
  });

  it("stays on an unsent climb whose project was deleted, and can make it a project again", async () => {
    vi.mocked(climbService.getClimbTimeline).mockResolvedValue(testTimeline({ entries: [testEntry(5, ["Crux"])] }));
    vi.mocked(climbService.deleteProject).mockResolvedValue();
    vi.mocked(climbService.makeProject).mockResolvedValue(testClimb());
    renderPage();

    await openMenu();
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    const dialog = within(screen.getByRole("dialog"));
    expect(dialog.getByText(/moves to your non-projects with its photos/)).toBeInTheDocument();
    fireEvent.click(dialog.getByRole("button", { name: "Delete" }));

    await waitFor(() => expect(screen.queryByText("Project")).not.toBeInTheDocument());
    expect(screen.getByText("Crux")).toBeInTheDocument();
    expect(screen.getByLabelText("Choose photos")).toBeInTheDocument();

    await openMenu();
    fireEvent.click(screen.getByRole("button", { name: "Make project" }));
    expect(await screen.findByText("Project")).toBeInTheDocument();
    expect(climbService.makeProject).toHaveBeenCalledWith(1);
  });

  it("has no menu for a sent climb that isn't a project", async () => {
    vi.mocked(climbService.getClimbTimeline).mockResolvedValue(
      testTimeline({
        climb: testClimb({ isProject: false, projectStatus: null }),
        flashed: true,
        entries: [testEntry(5, ["Crux"], { attempts: 1, sent: true })],
      }),
    );
    renderPage();

    expect(await screen.findByText("Crux")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Options for/ })).not.toBeInTheDocument();
    expect(screen.queryByText("Flashed")).not.toBeInTheDocument(); // only in the logbook
  });

  it("shows an error when the project can't be loaded", async () => {
    vi.mocked(climbService.getClimbTimeline).mockRejectedValue(new Error("Climb not found."));
    renderPage();

    expect(await screen.findByRole("alert")).toHaveTextContent("Climb not found.");
  });
});
