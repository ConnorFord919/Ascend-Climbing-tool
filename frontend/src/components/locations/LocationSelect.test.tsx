import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import * as locationService from "../../services/locationService";
import LocationSelect from "./LocationSelect";

vi.mock("../../services/locationService");

const onSubmit = vi.fn();

// Inside a form, as on the climb and session cards.
function Harness({ initial = null, reloadKey }: { initial?: number | null; reloadKey?: number }) {
  const [value, setValue] = useState(initial);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit(value);
      }}
    >
      <LocationSelect label="Location" value={value} onChange={setValue} reloadKey={reloadKey} />
      <button type="submit">Save</button>
    </form>
  );
}

async function openNewLocation() {
  const select = screen.getByLabelText("Location");
  await waitFor(() => expect(select).toBeEnabled());
  fireEvent.change(select, { target: { value: "new" } });
  return screen.getByLabelText("New location");
}

describe("LocationSelect", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(locationService.getLocations).mockResolvedValue([
      { id: 1, name: "Castle Hill" },
      { id: 2, name: "Paynes Ford" },
    ]);
  });

  it("picks a saved location, or none", async () => {
    render(<Harness initial={1} />);
    expect(await screen.findByRole("option", { name: "Paynes Ford" })).toBeInTheDocument();
    const select = screen.getByLabelText("Location");
    expect(select).toHaveDisplayValue("Castle Hill");

    fireEvent.change(select, { target: { value: "2" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(onSubmit).toHaveBeenLastCalledWith(2);

    fireEvent.change(select, { target: { value: "" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(onSubmit).toHaveBeenLastCalledWith(null);
  });

  it("adds a new location with Enter and selects it", async () => {
    vi.mocked(locationService.addLocation).mockResolvedValue({ id: 3, name: "Gym" });
    render(<Harness />);

    const input = await openNewLocation();
    fireEvent.change(input, { target: { value: " Gym " } });
    fireEvent.keyDown(input, { key: "Enter" });

    expect(await screen.findByLabelText("Location")).toHaveDisplayValue("Gym");
    expect(locationService.addLocation).toHaveBeenCalledWith("Gym");
    expect(screen.getAllByRole("option").map((option) => option.textContent)).toEqual([
      "No location",
      "Castle Hill",
      "Gym",
      "Paynes Ford",
      "+ Add new location…",
    ]);
  });

  it.each([
    ["returns focus to the dropdown", null, "Location"],
    ["leaves focus where the user has moved it", "Save", "Save"],
  ])("%s after adding with the button", async (_, movedTo, expected) => {
    let finishAdd = () => {};
    vi.mocked(locationService.addLocation).mockImplementation(
      () => new Promise((resolve) => (finishAdd = () => resolve({ id: 3, name: "Gym" }))),
    );
    render(<Harness />);
    fireEvent.change(await openNewLocation(), { target: { value: "Gym" } });
    const add = screen.getByRole("button", { name: "Add location" });
    add.focus();
    fireEvent.click(add);
    expect(add).toBeDisabled();
    add.blur(); // browsers do this when a button is disabled, but jsdom doesn't
    if (movedTo) {
      screen.getByRole("button", { name: movedTo }).focus();
    }

    await act(async () => finishAdd());

    expect(screen.getByLabelText("Location")).toHaveDisplayValue("Gym");
    expect(document.activeElement).toHaveAccessibleName(expected);
  });

  it("keeps a location added while an older reload is still running", async () => {
    let finishReload = () => {};
    const { rerender } = render(<Harness reloadKey={1} />);
    const input = await openNewLocation();
    vi.mocked(locationService.getLocations).mockImplementation(
      () => new Promise((resolve) => (finishReload = () => resolve([{ id: 1, name: "Castle Hill (reloaded)" }]))),
    );
    vi.mocked(locationService.addLocation).mockResolvedValue({ id: 3, name: "Gym" });
    rerender(<Harness reloadKey={2} />);

    fireEvent.change(input, { target: { value: "Gym" } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(await screen.findByLabelText("Location")).toHaveDisplayValue("Gym");
    finishReload();

    expect(await screen.findByRole("option", { name: "Castle Hill (reloaded)" })).toBeInTheDocument();
    expect(screen.getByLabelText("Location")).toHaveDisplayValue("Gym");
  });

  it("won't let the form be submitted with a half-added location", async () => {
    render(<Harness initial={1} />);

    await openNewLocation();
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(onSubmit).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Cancel new location" }));
    expect(screen.getByLabelText("Location")).toHaveDisplayValue("Castle Hill");
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(onSubmit).toHaveBeenCalledWith(1);
  });

  it("keeps the typed name when adding fails", async () => {
    vi.mocked(locationService.addLocation).mockRejectedValue(new Error("Offline."));
    render(<Harness />);

    const input = await openNewLocation();
    fireEvent.change(input, { target: { value: "Gym" } });
    fireEvent.click(screen.getByRole("button", { name: "Add location" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Offline.");
    expect(input).toHaveValue("Gym");
  });

  it.each([
    ["returns focus to the name", null, "New location"],
    ["leaves focus where the user has moved it", "Save", "Save"],
  ])("%s when adding with the button fails", async (_, movedTo, expected) => {
    let failAdd = () => {};
    vi.mocked(locationService.addLocation).mockImplementation(
      () => new Promise((_, reject) => (failAdd = () => reject(new Error("Offline.")))),
    );
    render(<Harness />);
    fireEvent.change(await openNewLocation(), { target: { value: "Gym" } });
    const add = screen.getByRole("button", { name: "Add location" });
    add.focus();
    fireEvent.click(add);
    add.blur(); // browsers do this when a button is disabled, but jsdom doesn't
    if (movedTo) {
      screen.getByRole("button", { name: movedTo }).focus();
    }

    await act(async () => failAdd());

    expect(screen.getByRole("alert")).toHaveTextContent("Offline.");
    expect(document.activeElement).toHaveAccessibleName(expected);
  });

  it("offers a retry when the list can't be loaded", async () => {
    vi.mocked(locationService.getLocations).mockRejectedValueOnce(new Error("Offline."));
    render(<Harness initial={1} />);

    expect(await screen.findByRole("alert")).toHaveTextContent("Offline.");
    expect(screen.getByLabelText("Location")).toHaveDisplayValue("Unavailable");
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));

    await waitFor(() => expect(screen.getByLabelText("Location")).toHaveDisplayValue("Castle Hill"));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
