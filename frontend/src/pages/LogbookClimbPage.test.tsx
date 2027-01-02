import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { expect, it, vi } from "vitest";
import * as climbService from "../services/climbService";
import { testPhoto } from "../test/photo";
import { testTimeline } from "../test/session";
import type { ClimbTimelineEntry } from "../types/session";
import { formatDate } from "../utils/dates";
import LogbookClimbPage from "./LogbookClimbPage";

vi.mock("../services/climbService");

const entry = (sessionId: number, date: string, sent: boolean): ClimbTimelineEntry => ({
  sessionId,
  date,
  sent,
  sessionTitle: null,
  sessionLocationName: null,
  attempts: 1,
  highPoint: null,
  hasBetaMap: false,
  blocks: [{ id: sessionId, sessionClimbId: sessionId, type: "text", text: `Note ${sessionId}` }],
});

function renderPage() {
  render(
    <MemoryRouter initialEntries={["/logbook/1"]}>
      <Routes>
        <Route path="/logbook/:id" element={<LogbookClimbPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

it("marks a flashed climb", async () => {
  vi.mocked(climbService.getClimbTimeline).mockResolvedValue(
    testTimeline({ flashed: true, entries: [entry(1, "2026-12-01", true)] }),
  );
  renderPage();

  expect(await screen.findByText("Flashed")).toBeInTheDocument();
});

it("shows the notes in date order, then the date of the first send and the totals", async () => {
  vi.mocked(climbService.getClimbTimeline).mockResolvedValue(
    testTimeline({
      photos: [testPhoto()],
      entries: [entry(1, "2026-12-01", false), entry(2, "2026-12-10", true), entry(3, "2026-12-20", true)],
    }),
  );
  renderPage();

  const bar = await screen.findByText(`You sent this climb ${formatDate("2026-12-10")}`);
  expect(bar.parentElement).toHaveTextContent("3 sessions · 3 attempts");
  const notes = screen.getAllByText(/^Note \d$/);
  expect(notes.map((note) => note.textContent)).toEqual(["Note 1", "Note 2", "Note 3"]);
  expect(notes[2].compareDocumentPosition(bar)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  expect(screen.queryByText("Flashed")).not.toBeInTheDocument();
  // Photos of the climb are shown, but only the project page can change them.
  expect(screen.getByRole("img", { name: "Photo" })).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "+ Photo" })).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Delete photo" })).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /^Options for/ })).not.toBeInTheDocument();
  expect(screen.getByRole("link", { name: "← Logbook" })).toHaveAttribute("href", "/logbook");
  expect(screen.getByRole("link", { name: formatDate("2026-12-01") })).toHaveAttribute(
    "href",
    "/sessions/1?from=/logbook/1",
  );
});
