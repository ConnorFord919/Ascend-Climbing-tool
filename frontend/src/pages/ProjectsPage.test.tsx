import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import * as accountService from "../services/accountService";
import * as climbService from "../services/climbService";
import * as locationService from "../services/locationService";
import { testAccount } from "../test/account";
import { testClimb } from "../test/climb";
import ProjectsPage from "./ProjectsPage";

vi.mock("../services/accountService");
vi.mock("../services/climbService");
vi.mock("../services/locationService");

function renderPage(path = "/projects") {
  render(
    <MemoryRouter initialEntries={[path]}>
      <ProjectsPage />
    </MemoryRouter>,
  );
}

async function renderLoaded(path?: string) {
  renderPage(path);
  await screen.findByRole("button", { name: "Add a climb" });
}

async function renderWithForm() {
  await renderLoaded();
  fireEvent.click(screen.getByRole("button", { name: "Add a climb" }));
}

const tab = (name: string) => screen.getByRole("button", { name });
const choose = (climb: string, item: string) => {
  fireEvent.click(screen.getByRole("button", { name: `Options for ${climb}` }));
  fireEvent.click(screen.getByRole("button", { name: item }));
};

const change = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const submit = () => fireEvent.click(screen.getByRole("button", { name: "Add climb" }));

describe("ProjectsPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(accountService.getAccount).mockResolvedValue(testAccount()); // French and V-scale
    vi.mocked(climbService.getProjects).mockResolvedValue([]);
    vi.mocked(locationService.getLocations).mockResolvedValue([{ id: 4, name: "Paynes Ford" }]);
    vi.mocked(climbService.createClimb).mockImplementation(async (request) => ({
      ...request,
      id: 2,
      locationName: null,
      projectStatus: request.isProject ? "active" : null,
    }));
  });

  it("lists the user's projects", async () => {
    vi.mocked(climbService.getProjects).mockResolvedValue([testClimb()]);
    await renderLoaded();

    const list = within(screen.getByRole("list", { name: "Ongoing projects" }));
    expect(list.getByText("The Slab")).toBeInTheDocument();
    expect(list.getByText("Boulder · Castle Hill")).toBeInTheDocument();
    expect(list.getByText("V3")).toBeInTheDocument();
    expect(list.getByRole("link", { name: /The Slab/ })).toHaveAttribute("href", "/projects/1");
  });

  const oneOfEach = [
    testClimb({ id: 1, name: "Trying" }),
    testClimb({ id: 2, name: "Done", projectStatus: "sent" }),
    testClimb({ id: 3, name: "Later", projectStatus: "shelved" }),
  ];
  const shownNames = () =>
    within(screen.getByRole("list", { name: /projects$/ }))
      .getAllByRole("link")
      .map((link) => link.querySelector("p")!.textContent);

  it("shows one status at a time, and never offers to complete a project", async () => {
    vi.mocked(climbService.getProjects).mockResolvedValue(oneOfEach);
    await renderLoaded();

    for (const [name, climb, items] of [
      ["Ongoing 1", "Trying", ["Shelve", "Delete"]],
      ["Completed 1", "Done", ["Reopen", "Delete"]],
      ["Shelved 1", "Later", ["Move to ongoing", "Delete"]],
    ] as const) {
      fireEvent.click(tab(name));
      expect(tab(name)).toHaveAttribute("aria-pressed", "true");
      expect(shownNames()).toEqual([climb]);

      const options = screen.getByRole("button", { name: `Options for ${climb}` });
      fireEvent.click(options);
      const menu = within(options.parentElement!).getByRole("list");
      expect(within(menu).getAllByRole("button").map((item) => item.textContent)).toEqual(items);
    }
  });

  it.each([
    ["/projects?status=shelved", "Later"],
    ["/projects?status=nonsense", "Trying"],
  ])("opens %s on the right tab", async (path, climb) => {
    vi.mocked(climbService.getProjects).mockResolvedValue(oneOfEach);
    await renderLoaded(path);

    expect(shownNames()).toEqual([climb]);
  });

  it("shelves a project, moving focus to the tab", async () => {
    vi.mocked(climbService.getProjects).mockResolvedValue([testClimb()]);
    vi.mocked(climbService.updateProjectStatus).mockResolvedValue(testClimb({ projectStatus: "shelved" }));
    await renderLoaded();

    choose("The Slab", "Shelve");

    expect(await screen.findByText("Moved The Slab to Shelved.")).toBeInTheDocument();
    expect(climbService.updateProjectStatus).toHaveBeenCalledWith(1, "shelved");
    expect(tab("Shelved 1")).toBeInTheDocument();
    expect(tab("Ongoing 0")).toHaveFocus();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });

  it("keeps the project where it was when moving it fails", async () => {
    vi.mocked(climbService.getProjects).mockResolvedValue([testClimb()]);
    vi.mocked(climbService.updateProjectStatus).mockRejectedValue(new Error("Offline."));
    await renderLoaded();

    choose("The Slab", "Shelve");

    expect(await screen.findByRole("alert")).toHaveTextContent("Offline.");
    expect(tab("Ongoing 1")).toBeInTheDocument();
  });

  it("deletes a project once confirmed, saying what is kept", async () => {
    vi.mocked(climbService.getProjects).mockResolvedValue([testClimb()]);
    vi.mocked(climbService.getClimbTimeline).mockResolvedValue({ climb: testClimb(), photos: [], entries: [] });
    vi.mocked(climbService.deleteProject).mockResolvedValue();
    await renderLoaded();

    choose("The Slab", "Delete");
    const dialog = within(await screen.findByRole("dialog"));
    expect(dialog.getByText(/climb and its photos will be deleted/)).toBeInTheDocument();
    expect(climbService.deleteProject).not.toHaveBeenCalled();
    fireEvent.click(dialog.getByRole("button", { name: "Delete" }));

    expect(await screen.findByText("Removed The Slab from your projects.")).toBeInTheDocument();
    expect(climbService.deleteProject).toHaveBeenCalledWith(1);
    expect(tab("Ongoing 0")).toBeInTheDocument();
  });

  it("adds a boulder project, lists it and closes the popup", async () => {
    await renderWithForm();

    change("Name", "  Dyno ");
    change("Grade", "V5");
    submit();

    expect(await screen.findByText("Added Dyno to your projects.")).toBeInTheDocument();
    expect(climbService.createClimb).toHaveBeenCalledWith({
      name: "Dyno",
      discipline: "boulder",
      gradeSystem: "vScale",
      gradeRaw: "V5",
      locationId: null,
      isProject: true,
    });
    expect(within(screen.getByRole("list", { name: "Ongoing projects" })).getByText("Dyno")).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("switches to the preferred route grades, clearing the grade already picked", async () => {
    await renderWithForm();

    change("Grade", "V5");
    change("Discipline", "route");
    expect(screen.getByLabelText("Grade")).toHaveValue("");

    change("Name", "Long Route");
    await screen.findByRole("option", { name: "Paynes Ford" });
    change("Location (optional)", "4");
    change("Grade", "7a");
    submit();

    await waitFor(() =>
      expect(climbService.createClimb).toHaveBeenCalledWith(
        expect.objectContaining({
          discipline: "route",
          gradeSystem: "french",
          gradeRaw: "7a",
          locationId: 4,
        }),
      ),
    );
  });

  it("saves a non-project climb without listing it", async () => {
    await renderWithForm();

    change("Name", "Warm-up");
    change("Grade", "V0");
    fireEvent.click(screen.getByRole("switch", { name: "Project" }));
    submit();

    expect(await screen.findByText(/^Added Warm-up\. It isn't a project/)).toBeInTheDocument();
    expect(climbService.createClimb).toHaveBeenCalledWith(expect.objectContaining({ isProject: false }));
    expect(screen.queryByRole("list", { name: "Ongoing projects" })).not.toBeInTheDocument();
  });

  it("shows the error and keeps what was typed when adding fails", async () => {
    vi.mocked(climbService.createClimb).mockRejectedValue(new Error("Could not add the climb."));
    await renderWithForm();

    change("Name", "Dyno");
    change("Grade", "V5");
    submit();

    expect(await screen.findByRole("alert")).toHaveTextContent("Could not add the climb.");
    expect(screen.getByLabelText("Name")).toHaveValue("Dyno");
  });

  it("shows an error when the projects can't be loaded", async () => {
    vi.mocked(climbService.getProjects).mockRejectedValue(new Error("Could not load your projects."));
    renderPage();

    expect(await screen.findByRole("alert")).toHaveTextContent("Could not load your projects.");
  });
});
