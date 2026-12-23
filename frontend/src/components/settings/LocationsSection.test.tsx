import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import * as locationService from "../../services/locationService";
import LocationsSection from "./LocationsSection";

vi.mock("../../services/locationService");

const names = () => screen.getAllByRole("listitem").map((item) => item.firstChild?.textContent);

function saveInDialog(name: string) {
  const dialog = within(screen.getByRole("dialog"));
  fireEvent.change(dialog.getByLabelText("Name"), { target: { value: name } });
  fireEvent.click(dialog.getByRole("button", { name: "Save" }));
}

describe("LocationsSection", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(locationService.getLocations).mockResolvedValue([
      { id: 1, name: "Castle Hill" },
      { id: 2, name: "Paynes Ford" },
    ]);
    vi.mocked(locationService.renameLocation).mockImplementation(async (id, name) => ({ id, name }));
  });

  it("adds a location in the popup", async () => {
    vi.mocked(locationService.addLocation).mockResolvedValue({ id: 3, name: "Gym" });
    render(<LocationsSection />);

    fireEvent.click(await screen.findByRole("button", { name: "+ Add location" }));
    saveInDialog(" Gym ");

    await waitFor(() => expect(names()).toEqual(["Castle Hill", "Gym", "Paynes Ford"]));
    expect(locationService.addLocation).toHaveBeenCalledWith("Gym");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("renames a location, starting from its current name", async () => {
    render(<LocationsSection />);

    fireEvent.click(await screen.findByRole("button", { name: "Edit Castle Hill" }));
    expect(screen.getByLabelText("Name")).toHaveValue("Castle Hill");
    saveInDialog("Quantum Field");

    await waitFor(() => expect(names()).toEqual(["Paynes Ford", "Quantum Field"]));
    expect(locationService.renameLocation).toHaveBeenCalledWith(1, "Quantum Field");
  });

  it("keeps the popup open with the error when the name is taken", async () => {
    vi.mocked(locationService.renameLocation).mockRejectedValue(new Error("Name taken."));
    render(<LocationsSection />);

    fireEvent.click(await screen.findByRole("button", { name: "Edit Castle Hill" }));
    saveInDialog("Paynes Ford");

    expect(await screen.findByRole("alert")).toHaveTextContent("Name taken.");
    expect(screen.getByLabelText("Name")).toHaveValue("Paynes Ford");
  });

  it("ignores Escape while saving", async () => {
    vi.mocked(locationService.renameLocation).mockReturnValue(new Promise(() => {}));
    render(<LocationsSection />);

    fireEvent.click(await screen.findByRole("button", { name: "Edit Castle Hill" }));
    // The browser fires a cancel event for Escape, and closes the popup unless it's prevented.
    const pressEscape = () => fireEvent(screen.getByRole("dialog"), new Event("cancel", { cancelable: true }));
    expect(pressEscape()).toBe(true);
    saveInDialog("Quantum Field");
    expect(pressEscape()).toBe(false);
  });

  it("shows an error when the locations can't be loaded", async () => {
    vi.mocked(locationService.getLocations).mockRejectedValue(new Error("Offline."));
    render(<LocationsSection />);

    expect(await screen.findByRole("alert")).toHaveTextContent("Offline.");
  });
});
