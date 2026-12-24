import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useAuth } from "../context/AuthContext";
import * as accountService from "../services/accountService";
import * as locationService from "../services/locationService";
import { testAccount } from "../test/account";
import { authValue } from "../test/authValue";
import SettingsPage from "./SettingsPage";

vi.mock("../context/AuthContext", () => ({ useAuth: vi.fn() }));
vi.mock("../services/accountService");
vi.mock("../services/locationService");

const updateUser = vi.fn();

function renderPage(path = "/settings/account") {
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/settings/:section?" element={<SettingsPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

async function renderLoaded(path?: string, name = "Account") {
  vi.mocked(accountService.getAccount).mockResolvedValue(testAccount());
  renderPage(path);
  await screen.findByRole("form", { name });
}

const section = (name: string) => within(screen.getByRole("form", { name }));
const open = (name: string) => fireEvent.click(screen.getByRole("link", { name }));
const save = (name: string) => {
  open(name);
  fireEvent.click(section(name).getByRole("button", { name: "Save" }));
};
const change = (label: string | RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

describe("SettingsPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useAuth).mockReturnValue(authValue({ updateUser }));
    vi.mocked(locationService.getLocations).mockResolvedValue([{ id: 1, name: "Castle Hill" }]);
  });

  it("shows the loaded account in the preferred grades and units", async () => {
    await renderLoaded();

    expect(screen.getByLabelText(/^Username/)).toHaveValue("alice");
    expect(screen.getByLabelText(/^Email/)).toHaveValue("alice@example.com");
    expect(screen.getByLabelText("Height (cm)")).toHaveValue(170);
    expect(screen.getByText("+5 cm")).toBeInTheDocument();
    expect(screen.getByLabelText("Hardest sport send")).toHaveDisplayValue("7a");
    expect(screen.getByLabelText("Hardest boulder send")).toHaveDisplayValue("V3");
    expect(screen.getByLabelText("Public profile")).toBeChecked();
  });

  it.each(["/settings", "/settings/nonsense"])("redirects %s to the account section", async (path) => {
    await renderLoaded(path);

    expect(screen.getByRole("link", { name: "Account" })).toHaveAttribute("aria-current", "page");
  });

  it("shows one section at a time, keeping unsaved edits when switching", async () => {
    await renderLoaded();
    change(/^Email/, "draft@example.com");

    open("Profile");
    expect(screen.getByRole("form", { name: "Profile" })).toBeVisible();
    expect(screen.getAllByRole("form")).toHaveLength(1);

    open("Account");
    expect(screen.getAllByRole("form")).toHaveLength(1);
    expect(screen.getByLabelText(/^Email/)).toHaveValue("draft@example.com");
  });

  it("lists the user's locations on the profile section only", async () => {
    await renderLoaded();
    expect(locationService.getLocations).not.toHaveBeenCalled();

    open("Profile");
    const locations = within(screen.getByRole("region", { name: "My locations" }));
    expect(await locations.findByText("Castle Hill")).toBeInTheDocument();

    open("Account");
    expect(screen.queryByText("My locations")).not.toBeInTheDocument();
  });

  it("recalculates the ape index while typing, and needs both measurements", async () => {
    await renderLoaded("/settings/profile", "Profile");

    change("Wingspan (cm)", "168");
    expect(screen.getByText("-2 cm")).toBeInTheDocument();

    change("Height (cm)", "");
    expect(screen.getByText("Add your height and wingspan")).toBeInTheDocument();
  });

  it("shows an error when the account can't be loaded", async () => {
    vi.mocked(accountService.getAccount).mockRejectedValue(new Error("Could not load your account."));
    renderPage();

    expect(await screen.findByRole("alert")).toHaveTextContent("Could not load your account.");
  });

  it("saves the identity and updates the signed-in user", async () => {
    await renderLoaded();
    vi.mocked(accountService.updateIdentity).mockResolvedValue({ id: 1, username: "alicia", email: "a@example.com" });

    change(/^Username/, "alicia");
    change(/^Email/, "a@example.com");
    save("Account");

    expect(await section("Account").findByText("Saved.")).toBeInTheDocument();
    expect(accountService.updateIdentity).toHaveBeenCalledWith({ username: "alicia", email: "a@example.com" });
    expect(updateUser).toHaveBeenCalledWith({ id: 1, username: "alicia" });
  });

  it("shows the server's message when a save fails", async () => {
    await renderLoaded();
    vi.mocked(accountService.updateIdentity).mockRejectedValue(new Error("Username is already taken."));

    change(/^Username/, "bob");
    save("Account");

    expect(await section("Account").findByRole("alert")).toHaveTextContent("Username is already taken.");
    expect(updateUser).not.toHaveBeenCalled();
  });

  it("logs out everywhere after confirming, and shows a failure", async () => {
    const logoutEverywhere = vi.fn().mockRejectedValue(new Error("Could not reach the server."));
    vi.mocked(useAuth).mockReturnValue(authValue({ updateUser, logoutEverywhere }));
    await renderLoaded();

    fireEvent.click(screen.getByRole("button", { name: "Log out everywhere" }));
    expect(logoutEverywhere).not.toHaveBeenCalled();
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Log out" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Could not reach the server.");
    expect(logoutEverywhere).toHaveBeenCalledOnce();
  });

  it("switches units and grades without losing unsaved edits or altering untouched values", async () => {
    await renderLoaded();
    vi.mocked(accountService.updatePreferences).mockImplementation(async (request) => request);
    vi.mocked(accountService.updateProfile).mockImplementation(async (request) => request);

    change("Wingspan (cm)", "180"); // not saved yet
    change("Units", "imperial");
    change("Sport grades", "yds");
    save("Preferences");

    expect(await screen.findByLabelText("Wingspan (in)")).toHaveValue(11);
    expect(screen.getByLabelText("Height (ft)")).toHaveValue(5);
    expect(screen.getByLabelText("Height (in)")).toHaveValue(7);
    expect(screen.getByLabelText("Hardest sport send")).toHaveDisplayValue("5.11d");

    save("Profile");
    await waitFor(() =>
      expect(accountService.updateProfile).toHaveBeenCalledWith({ ...testAccount().profile, wingspanCm: 180 }),
    );
  });

  it("sends cleared profile fields as null", async () => {
    await renderLoaded();
    vi.mocked(accountService.updateProfile).mockImplementation(async (request) => request);

    change("Height (cm)", "");
    change("Hardest sport send", "");
    change("Climbing since (year)", "");
    save("Profile");

    await waitFor(() =>
      expect(accountService.updateProfile).toHaveBeenCalledWith({
        ...testAccount().profile,
        heightCm: null,
        hardestSportSend: null,
        climbingSinceYear: null,
      }),
    );
  });
});
