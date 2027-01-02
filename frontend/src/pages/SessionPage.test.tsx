import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as accountService from "../services/accountService";
import * as betaMapService from "../services/betaMapService";
import * as climbService from "../services/climbService";
import * as locationService from "../services/locationService";
import * as photoService from "../services/photoService";
import * as sessionService from "../services/sessionService";
import { getDraft, setDraft } from "../services/draftStorage";
import { testAccount } from "../test/account";
import { testBetaMap, testHighPoint } from "../test/betaMap";
import { testClimb } from "../test/climb";
import { pickPhotos, testPhoto } from "../test/photo";
import { testSession, testSessionClimb } from "../test/session";
import type { SaveSessionRequest, Session } from "../types/session";
import SessionPage from "./SessionPage";

vi.mock("../services/accountService");
vi.mock("../services/betaMapService");
vi.mock("../services/climbService");
vi.mock("../services/locationService");
vi.mock("../services/photoService");
vi.mock("../services/sessionService");
vi.mock("../utils/compressPhoto", () => ({ compressPhoto: async (file: File) => file }));

// What is saved for testSession() when nothing has been edited.
const DETAILS: SaveSessionRequest = {
  date: "2026-12-23",
  title: "Evening at the crag",
  locationId: null,
  rating: null,
  durationMinutes: null,
  startTime: null,
  temperature: null,
  humidity: null,
  friction: null,
};

function renderAt(url: string, session: Session) {
  vi.mocked(sessionService.getSession).mockResolvedValue(session);
  render(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route path="/sessions" element={<p>All sessions list</p>} />
        <Route path="/sessions/:id" element={<SessionPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

async function renderLoaded(session: Session = testSession()) {
  renderAt("/sessions/5", session);
  await screen.findByLabelText("Session title");
}

// Opened from a climb's own page.
async function renderReadOnly(session: Session = testSession(), from = "/projects/1") {
  renderAt(`/sessions/5?from=${from}`, session);
  await screen.findByRole("heading", { name: "Evening at the crag" });
}

const section = (name: string) => within(screen.getByRole("region", { name }));

// Leaving a field saves it at once, so tests needn't wait for the autosave delay.
function edit(field: HTMLElement, value: string) {
  fireEvent.change(field, { target: { value } });
  fireEvent.blur(field);
}

describe("SessionPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(accountService.getAccount).mockResolvedValue(testAccount());
    vi.mocked(climbService.getUnsentClimbs).mockResolvedValue([testClimb()]);
    vi.mocked(locationService.getLocations).mockResolvedValue([]);
    vi.mocked(climbService.updateProjectStatus).mockImplementation(async (id, projectStatus) =>
      testClimb({ id, projectStatus }),
    );
    vi.mocked(sessionService.updateSession).mockImplementation(async (_id, request) => testSession(request));
    vi.mocked(sessionService.updateSessionClimb).mockImplementation(async (id, request) =>
      testSessionClimb({ id, ...request }),
    );
    vi.mocked(sessionService.updateBlock).mockImplementation(async (id, request) => ({ id, type: "text", ...request }));
  });

  afterEach(() => void vi.restoreAllMocks());

  it("shows each note under its own climb, or in the general notes", async () => {
    await renderLoaded();

    expect(section("General notes").getByLabelText("Note")).toHaveValue("Felt strong");
    expect(section("The Slab").getByLabelText("Note")).toHaveValue("Heel hook");
    expect(screen.getByRole("link", { name: "All sessions" })).toHaveAttribute("href", "/sessions");
  });

  it.each([
    ["the session's map", testBetaMap(), "Beta map of The Slab"],
    ["a map that has no nodes yet", testBetaMap({ nodes: [] }), "Create beta map of The Slab"],
  ])("links to %s, to edit it", async (_which, map, name) => {
    vi.mocked(betaMapService.getBetaMap).mockResolvedValue(map);
    await renderLoaded();
    await section("The Slab").findByRole("link", { name: /^Add highpoint/ }); // it has loaded

    expect(section("The Slab").getByRole("link", { name })).toHaveAttribute("href", "/climbs/1/beta-map?session=5");
    expect(betaMapService.getBetaMap).toHaveBeenCalledWith(1, 5);
  });

  it("can only be read when opened from a climb's own page", async () => {
    vi.mocked(betaMapService.getBetaMap).mockResolvedValue(testBetaMap());
    await renderReadOnly(
      testSession({
        rating: 4,
        durationMinutes: 90,
        temperature: "cold",
        climbs: [testSessionClimb({ attempts: 3, sent: true })],
      }),
    );

    expect(screen.getByText(/1h 30m/)).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Rated 4 out of 5" })).toBeInTheDocument();
    expect(screen.getByText("Cold")).toBeInTheDocument();
    expect(section("General notes").getByText("Felt strong")).toBeInTheDocument();
    const climb = section("The Slab");
    expect(climb.getByText("Heel hook")).toBeInTheDocument();
    expect(climb.getByText("3 attempts")).toBeInTheDocument();
    expect(climb.getByText("Sent")).toBeInTheDocument();
    for (const role of ["button", "textbox", "combobox", "radio", "switch"]) {
      expect(screen.queryByRole(role)).not.toBeInTheDocument();
    }
  });

  it.each([
    ["/projects/1", "/projects/1"],
    ["/logbook/1", "/logbook/1"],
    ["https://example.com", "/projects"], // not one of the app's climb pages
  ])("goes back to the climb's page it was opened from: %s", async (from, href) => {
    await renderReadOnly(testSession({ climbs: [] }), from);

    expect(screen.getByRole("link", { name: "Back to the climb" })).toHaveAttribute("href", href);
    expect(screen.queryByRole("link", { name: "All sessions" })).not.toBeInTheDocument();
  });

  it("has no link to a map when looking back at a session from before there was one", async () => {
    vi.mocked(betaMapService.getBetaMap).mockResolvedValue(testBetaMap({ nodes: [] }));
    await renderReadOnly();

    await waitFor(() => expect(section("The Slab").queryByRole("link")).not.toBeInTheDocument());
  });

  it("only lets the map and highpoint be viewed when opened from the project", async () => {
    vi.mocked(betaMapService.getBetaMap).mockImplementation(async (climbId) =>
      testBetaMap({ highPoint: climbId === 1 ? testHighPoint({ note: "Last move" }) : null }),
    );
    const other = testClimb({ id: 2, name: "The Roof" });
    await renderReadOnly(testSession({ climbs: [testSessionClimb(), testSessionClimb({ id: 20, climb: other })] }));

    const climb = section("The Slab");
    expect(await climb.findByRole("link", { name: "View beta map of The Slab" })).toHaveAttribute(
      "href",
      "/climbs/1/beta-map?session=5&view=readonly",
    );
    expect(climb.getByRole("link", { name: "Highpoint of The Slab" })).toHaveAttribute(
      "href",
      "/climbs/1/beta-map?session=5&view=readonly&panel=highpoint",
    );
    await section("The Roof").findByRole("link", { name: "View beta map of The Roof" });
    expect(section("The Roof").queryByRole("link", { name: /highpoint/i })).not.toBeInTheDocument();
  });

  it("saves the title and a note as they're edited", async () => {
    await renderLoaded();

    edit(screen.getByLabelText("Session title"), "Morning");
    edit(section("The Slab").getByLabelText("Note"), "Toe hook");

    await waitFor(() =>
      expect(sessionService.updateSession).toHaveBeenCalledWith(5, {
        ...DETAILS,
        title: "Morning",
      }),
    );
    expect(sessionService.updateBlock).toHaveBeenCalledWith(100, { sessionClimbId: 10, text: "Toe hook" });
  });

  it("saves the rating and times along with the other details", async () => {
    await renderLoaded();

    fireEvent.click(screen.getByRole("radio", { name: "4 stars" }));
    await waitFor(() =>
      expect(sessionService.updateSession).toHaveBeenLastCalledWith(5, { ...DETAILS, rating: 4 }),
    );

    fireEvent.click(screen.getByRole("switch", { name: "Set specific times" }));
    fireEvent.blur(screen.getByRole("switch", { name: "Set specific times" }));
    await waitFor(() =>
      expect(sessionService.updateSession).toHaveBeenLastCalledWith(5, {
        ...DETAILS,
        rating: 4,
        durationMinutes: 120,
        startTime: "12:00",
      }),
    );
  });

  it("saves conditions at once, and keeps climbs the server's answer doesn't have", async () => {
    vi.mocked(sessionService.updateSession).mockImplementation(async (_id, request) =>
      testSession({ ...request, blocks: [], climbs: [] }),
    );
    await renderLoaded();

    fireEvent.click(screen.getByRole("button", { name: "+ Add conditions" }));
    fireEvent.click(screen.getByRole("button", { name: "Cold" }));
    fireEvent.click(screen.getByRole("button", { name: "Add conditions" }));

    expect(sessionService.updateSession).toHaveBeenCalledWith(5, { ...DETAILS, temperature: "cold" });
    expect(await screen.findByText("Saved")).toBeInTheDocument();
    expect(section("General notes").getByLabelText("Note")).toHaveValue("Felt strong");
    expect(section("The Slab").getByLabelText("Note")).toHaveValue("Heel hook");
  });

  it("saves a newly added location without losing a title typed meanwhile", async () => {
    let finishAdding = () => {};
    vi.mocked(locationService.addLocation).mockImplementation(
      (name) => new Promise((resolve) => (finishAdding = () => resolve({ id: 7, name }))),
    );
    await renderLoaded();
    await waitFor(() => expect(screen.getByLabelText("Location")).toBeEnabled());

    fireEvent.change(screen.getByLabelText("Location"), { target: { value: "new" } });
    fireEvent.change(screen.getByLabelText("New location"), { target: { value: "Gym" } });
    fireEvent.click(screen.getByRole("button", { name: "Add location" }));
    fireEvent.change(screen.getByLabelText("Session title"), { target: { value: "Morning" } });
    finishAdding();

    const select = await screen.findByLabelText("Location");
    expect(select).toHaveDisplayValue("Gym");
    fireEvent.blur(select);
    await waitFor(() =>
      expect(sessionService.updateSession).toHaveBeenLastCalledWith(5, {
        ...DETAILS,
        title: "Morning",
        locationId: 7,
      }),
    );
  });

  it("offers a location added in the climb popup once the popup closes", async () => {
    vi.mocked(climbService.getUnsentClimbs).mockResolvedValue([]);
    vi.mocked(locationService.addLocation).mockImplementation(async (name) => {
      vi.mocked(locationService.getLocations).mockResolvedValue([{ id: 7, name }]);
      return { id: 7, name };
    });
    await renderLoaded(testSession({ climbs: [] }));

    fireEvent.click(screen.getByRole("button", { name: "+ Add climb" }));
    const dialog = within(screen.getByRole("dialog"));
    await waitFor(() => expect(dialog.getByLabelText("Location (optional)")).toBeEnabled());
    fireEvent.change(dialog.getByLabelText("Location (optional)"), { target: { value: "new" } });
    fireEvent.change(dialog.getByLabelText("New location"), { target: { value: "Gym" } });
    fireEvent.click(dialog.getByRole("button", { name: "Add location" }));
    expect(await dialog.findByLabelText("Location (optional)")).toHaveDisplayValue("Gym");
    fireEvent.click(dialog.getByRole("button", { name: "Cancel" }));

    expect(await within(screen.getByLabelText("Location")).findByRole("option", { name: "Gym" })).toBeInTheDocument();
  });

  it("keeps a note that failed to save and offers a retry", async () => {
    vi.mocked(sessionService.updateBlock).mockRejectedValueOnce(new Error("Offline."));
    await renderLoaded();

    edit(section("General notes").getByLabelText("Note"), "Important");
    expect(await screen.findByRole("alert")).toHaveTextContent("Not saved: Offline.");
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));

    expect(await screen.findByText("Saved")).toBeInTheDocument();
    expect(sessionService.updateBlock).toHaveBeenLastCalledWith(1, { sessionClimbId: null, text: "Important" });
  });

  it("restores and saves a note left unsaved by an earlier visit", async () => {
    setDraft("block.1", {
      base: { sessionClimbId: null, text: "Felt strong" },
      value: { sessionClimbId: null, text: "Typed before being signed out" },
    });
    await renderLoaded();

    const note = section("General notes").getByLabelText("Note");
    expect(note).toHaveValue("Typed before being signed out");
    fireEvent.blur(note);

    await waitFor(() => expect(getDraft("block.1")).toBeNull());
    expect(sessionService.updateBlock).toHaveBeenCalledWith(1, {
      sessionClimbId: null,
      text: "Typed before being signed out",
    });
  });

  it("keeps both versions when a note was changed elsewhere since the draft", async () => {
    setDraft("block.1", {
      base: { sessionClimbId: null, text: "Original" },
      value: { sessionClimbId: null, text: "My draft" },
    });
    await renderLoaded();

    const note = section("General notes").getByLabelText<HTMLTextAreaElement>("Note");
    expect(note.value).toMatch(/^Felt strong\n[\s\S]*\nMy draft$/);
  });

  it("doesn't bring back a deleted note when its last save finishes late", async () => {
    let finishSave = () => {};
    vi.mocked(sessionService.updateBlock).mockImplementation(
      (id, request) => new Promise((resolve) => (finishSave = () => resolve({ id, type: "text", ...request }))),
    );
    await renderLoaded();
    const general = section("General notes");

    edit(general.getByLabelText("Note"), "");
    fireEvent.click(general.getByRole("button", { name: "Delete note" }));
    await waitFor(() => expect(general.queryByLabelText("Note")).not.toBeInTheDocument());

    finishSave();
    await waitFor(() => expect(getDraft("block.1")).toBeNull());
    expect(general.queryByLabelText("Note")).not.toBeInTheDocument();
  });

  it("moves a note to a climb along with unsaved text", async () => {
    await renderLoaded();

    const general = section("General notes");
    fireEvent.change(general.getByLabelText("Note"), { target: { value: "About the slab" } });
    fireEvent.change(general.getByLabelText("Move note to"), { target: { value: "1" } });

    await waitFor(() => expect(general.queryByLabelText("Note")).not.toBeInTheDocument());
    const notes = section("The Slab").getAllByLabelText("Note");
    expect(notes.map((note) => (note as HTMLTextAreaElement).value)).toEqual(["Heel hook", "About the slab"]);
  });

  it("adds and deletes notes", async () => {
    vi.mocked(sessionService.createBlock).mockResolvedValue({ id: 2, sessionClimbId: 10, type: "text", text: "" });
    await renderLoaded();
    const climb = section("The Slab");

    fireEvent.click(climb.getByRole("button", { name: "+ Text" }));
    await waitFor(() => expect(climb.getAllByLabelText("Note")).toHaveLength(2));
    expect(sessionService.createBlock).toHaveBeenCalledWith(5, { sessionClimbId: 10, text: "" });

    fireEvent.click(climb.getAllByRole("button", { name: "Delete note" })[0]);
    expect(sessionService.deleteBlock).not.toHaveBeenCalled();
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Delete note" }));
    await waitFor(() => expect(climb.getAllByLabelText("Note")).toHaveLength(1));
    expect(sessionService.deleteBlock).toHaveBeenCalledWith(100);
  });

  it("adds a photo to a climb, captions it and asks before deleting it", async () => {
    const block = { id: 3, sessionClimbId: 10, type: "photo", photo: testPhoto() } as const;
    vi.mocked(photoService.addSessionPhoto).mockResolvedValue({ ...block, text: "" });
    vi.mocked(sessionService.updateBlock).mockImplementation(async (_id, request) => ({ ...block, ...request }));
    await renderLoaded();
    const climb = section("The Slab");

    pickPhotos(climb.getByLabelText("Choose photos"), "crux.jpg");
    edit(await climb.findByLabelText("Caption"), "The crux");

    expect(photoService.addSessionPhoto).toHaveBeenCalledWith(5, 10, expect.any(File), expect.any(String));
    await waitFor(() => expect(sessionService.updateBlock).toHaveBeenCalledWith(3, { sessionClimbId: 10, text: "The crux" }));
    expect(await climb.findByRole("img", { name: "The crux" })).toBeInTheDocument();

    fireEvent.click(climb.getByRole("button", { name: "Delete photo" }));
    expect(sessionService.deleteBlock).not.toHaveBeenCalled();
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Delete photo" }));
    await waitFor(() => expect(climb.queryByRole("img")).not.toBeInTheDocument());
    expect(sessionService.deleteBlock).toHaveBeenCalledWith(3);
  });

  it("completes a project when it's sent, and reopens it when asked", async () => {
    vi.mocked(sessionService.updateSessionClimb).mockImplementation(async (id, request) =>
      testSessionClimb({ id, ...request, climb: testClimb({ projectStatus: request.sent ? "sent" : "active" }) }),
    );
    await renderLoaded();
    const climb = section("The Slab");

    fireEvent.click(climb.getByRole("switch", { name: "Sent" }));
    expect(await climb.findByText("Completed project")).toBeInTheDocument();
    expect(sessionService.updateSessionClimb).toHaveBeenCalledWith(10, { attempts: 1, sent: true });

    fireEvent.click(climb.getByRole("button", { name: "Reopen project" }));
    expect(await climb.findByText("Project")).toBeInTheDocument();
    expect(climbService.updateProjectStatus).toHaveBeenCalledWith(1, "active");
  });

  it("shows a project's highpoint on its card, with a link to edit it on the map", async () => {
    vi.mocked(betaMapService.getBetaMap).mockResolvedValue(
      testBetaMap({ highPoint: testHighPoint({ nodeId: "c", note: "Last move", photos: [testPhoto({ id: 9 })] }) }),
    );
    await renderLoaded();
    const climb = section("The Slab");

    expect(await climb.findByText("Move 3")).toBeInTheDocument();
    expect(climb.getByText("Last move")).toBeInTheDocument();
    expect(climb.getByRole("img", { name: "Highpoint" })).toHaveAttribute("src", expect.stringContaining("9-thumb"));
    expect(climb.getByRole("link", { name: "Highpoint of The Slab" })).toHaveAttribute(
      "href",
      "/climbs/1/beta-map?session=5&panel=highpoint",
    );
  });

  it("offers to add a highpoint when there is none", async () => {
    vi.mocked(betaMapService.getBetaMap).mockResolvedValue(testBetaMap());
    await renderLoaded();

    expect(await section("The Slab").findByRole("link", { name: "Add highpoint of The Slab" })).toHaveAttribute(
      "href",
      "/climbs/1/beta-map?session=5&panel=highpoint",
    );
  });

  it("shows no beta map or highpoint for a climb that isn't a project", async () => {
    const climb = testClimb({ id: 2, name: "Warm-up", isProject: false, projectStatus: null });
    await renderLoaded(testSession({ climbs: [testSessionClimb({ id: 20, climb })] }));

    expect(section("Warm-up").queryByRole("link")).not.toBeInTheDocument();
    expect(betaMapService.getBetaMap).not.toHaveBeenCalled();
  });

  it("logs a new non-project climb from the popup and sends it", async () => {
    await renderLoaded(testSession({ climbs: [] }));
    const climb = testClimb({ id: 2, name: "Warm-up", isProject: false, projectStatus: null });
    vi.mocked(sessionService.addSessionClimb).mockResolvedValue(testSessionClimb({ id: 20, climb }));

    fireEvent.click(screen.getByRole("button", { name: "+ Add climb" }));
    fireEvent.click(screen.getByRole("button", { name: "Log a new climb" }));
    const card = within(screen.getByRole("form", { name: "Add a climb" }));
    fireEvent.change(card.getByLabelText("Name"), { target: { value: "Warm-up" } });
    fireEvent.change(card.getByLabelText("Grade"), { target: { value: "V3" } });
    fireEvent.click(card.getByRole("button", { name: "Add climb" }));

    fireEvent.click(await screen.findByRole("switch", { name: "Sent" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(sessionService.addSessionClimb).toHaveBeenCalledWith(5, {
      newClimb: expect.objectContaining({ name: "Warm-up", isProject: false }),
    });
    expect(sessionService.updateSessionClimb).toHaveBeenCalledWith(20, expect.objectContaining({ sent: true }));
  });

  it("offers existing climbs that aren't in the session yet", async () => {
    vi.mocked(climbService.getUnsentClimbs).mockResolvedValue([testClimb(), testClimb({ id: 3, name: "Dyno" })]);
    vi.mocked(sessionService.addSessionClimb).mockResolvedValue(
      testSessionClimb({ id: 30, climb: testClimb({ id: 3, name: "Dyno" }) }),
    );
    await renderLoaded();

    fireEvent.click(screen.getByRole("button", { name: "+ Add climb" }));
    const dialog = within(screen.getByRole("dialog"));
    expect(dialog.queryByRole("button", { name: /The Slab/ })).not.toBeInTheDocument();
    fireEvent.click(within(dialog.getByRole("list", { name: "Ongoing projects" })).getByRole("button", { name: /Dyno/ }));

    expect(await screen.findByRole("region", { name: "Dyno" })).toBeInTheDocument();
    expect(sessionService.addSessionClimb).toHaveBeenCalledWith(5, { climbId: 3 });
  });

  it("removes a climb and deletes the session, once confirmed", async () => {
    await renderLoaded();

    const inDialog = (name: string) => within(screen.getByRole("dialog")).getByRole("button", { name });

    fireEvent.click(screen.getByRole("button", { name: "Remove The Slab from this session" }));
    fireEvent.click(inDialog("Cancel"));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(sessionService.removeSessionClimb).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Remove The Slab from this session" }));
    fireEvent.click(inDialog("Remove climb"));
    await waitFor(() => expect(screen.queryByRole("region", { name: "The Slab" })).not.toBeInTheDocument());

    fireEvent.click(screen.getByRole("button", { name: "Delete session" }));
    fireEvent.click(inDialog("Delete"));
    expect(await screen.findByText("All sessions list")).toBeInTheDocument();
    expect(sessionService.deleteSession).toHaveBeenCalledWith(5);
  });
});
