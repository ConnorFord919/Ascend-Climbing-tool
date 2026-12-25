import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import * as locationService from "../services/locationService";
import * as sessionService from "../services/sessionService";
import { testSession } from "../test/session";
import { todayLocal } from "../utils/dates";
import SessionsPage from "./SessionsPage";

vi.mock("../services/locationService");
vi.mock("../services/sessionService");

function renderPage() {
  render(
    <MemoryRouter initialEntries={["/sessions"]}>
      <Routes>
        <Route path="/sessions" element={<SessionsPage />} />
        <Route path="/sessions/:id" element={<p>Workspace</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("SessionsPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(sessionService.getSessions).mockResolvedValue([]);
    vi.mocked(locationService.getLocations).mockResolvedValue([]);
  });

  it("lists sessions with links to their workspace", async () => {
    vi.mocked(sessionService.getSessions).mockResolvedValue([
      {
        id: 5,
        date: "2026-12-23",
        title: null,
        locationName: "Castle Hill",
        durationMinutes: 150,
        climbCount: 3,
        sentCount: 1,
      },
      {
        id: 4,
        date: "2026-12-20",
        title: "No length",
        locationName: "Gym",
        durationMinutes: null,
        climbCount: 0,
        sentCount: 0,
      },
    ]);
    renderPage();

    const link = await screen.findByRole("link", { name: /Untitled session/ });
    expect(link).toHaveAttribute("href", "/sessions/5");
    expect(link).toHaveTextContent(/Castle Hill · 2h 30m.*3 climbs.*1 sent/);
    expect(screen.getByRole("link", { name: /No length/ })).toHaveTextContent(/Gym(?! ·)/);
  });

  it("creates a session dated today and opens it", async () => {
    vi.mocked(sessionService.createSession).mockResolvedValue(testSession());
    renderPage();

    fireEvent.change(await screen.findByLabelText("Title (optional)"), { target: { value: " Evening " } });
    fireEvent.click(screen.getByRole("button", { name: "Start session" }));

    expect(await screen.findByText("Workspace")).toBeInTheDocument();
    expect(sessionService.createSession).toHaveBeenCalledWith({
      date: todayLocal(),
      title: "Evening",
      locationId: null,
      rating: null,
      durationMinutes: null,
      startTime: null,
      temperature: null,
      humidity: null,
      friction: null,
    });
  });

  it.each([
    ["is still loading", () => new Promise<never>(() => {})],
    ["can't be loaded", () => Promise.reject(new Error("Offline."))],
  ])("can start a session while the list %s", async (_, getSessions) => {
    vi.mocked(sessionService.getSessions).mockImplementation(getSessions);
    vi.mocked(sessionService.createSession).mockResolvedValue(testSession());
    renderPage();
    // The loader, or the error in its place.
    expect(await screen.findByText(/^(Loading your sessions…|Offline\.)$/)).toBeInTheDocument();
    expect(screen.queryByText(/^No sessions yet/)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Start session" }));

    expect(await screen.findByText("Workspace")).toBeInTheDocument();
  });

  it("shows the error when a session can't be created", async () => {
    vi.mocked(sessionService.createSession).mockRejectedValue(new Error("Could not create the session."));
    renderPage();

    fireEvent.click(await screen.findByRole("button", { name: "Start session" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Could not create the session.");
  });
});
