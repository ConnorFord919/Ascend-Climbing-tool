import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import * as climbService from "../services/climbService";
import { testClimb } from "../test/climb";
import { formatDate } from "../utils/dates";
import LogbookPage from "./LogbookPage";

vi.mock("../services/climbService");

describe("LogbookPage", () => {
  beforeEach(() => void vi.clearAllMocks());

  it("lists sent climbs with their send date and a link to their notes, marking the flashed ones", async () => {
    vi.mocked(climbService.getLogbook).mockResolvedValue([
      { climb: testClimb(), sentOn: "2026-12-20", flashed: false },
      { climb: testClimb({ id: 2, name: "Warm-up" }), sentOn: "2026-12-19", flashed: true },
    ]);
    render(<LogbookPage />, { wrapper: MemoryRouter });

    const link = await screen.findByRole("link", { name: /The Slab/ });
    expect(link).toHaveAttribute("href", "/logbook/1");
    expect(link).toHaveTextContent(`Sent ${formatDate("2026-12-20")}`);
    expect(link).not.toHaveTextContent("Flashed");
    expect(screen.getByRole("link", { name: /Warm-up/ })).toHaveTextContent("Flashed");
  });

  it("explains how climbs get here when there are none", async () => {
    vi.mocked(climbService.getLogbook).mockResolvedValue([]);
    render(<LogbookPage />, { wrapper: MemoryRouter });

    expect(await screen.findByText(/^No sends yet/)).toBeInTheDocument();
  });

  it("shows an error when the logbook can't be loaded", async () => {
    vi.mocked(climbService.getLogbook).mockRejectedValue(new Error("Offline."));
    render(<LogbookPage />, { wrapper: MemoryRouter });

    expect(await screen.findByRole("alert")).toHaveTextContent("Offline.");
  });
});
