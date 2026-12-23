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

function renderPage() {
  render(<ProjectsPage />, { wrapper: MemoryRouter }); // for its links
}

async function renderLoaded() {
  renderPage();
  await screen.findByRole("form", { name: "Add a climb" });
}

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

    const list = within(screen.getByRole("list", { name: "Your projects" }));
    expect(list.getByText("The Slab")).toBeInTheDocument();
    expect(list.getByText("Boulder · Castle Hill")).toBeInTheDocument();
    expect(list.getByText("V3")).toBeInTheDocument();
    expect(list.getByRole("link", { name: /The Slab/ })).toHaveAttribute("href", "/projects/1");
  });

  it("marks only completed projects as completed", async () => {
    vi.mocked(climbService.getProjects).mockResolvedValue([
      testClimb({ id: 1, name: "Done", projectStatus: "sent" }),
      testClimb({ id: 2, name: "Still trying" }),
    ]);
    await renderLoaded();

    const [done, trying] = screen.getAllByRole("listitem");
    expect(within(done).getByText("Completed project")).toBeInTheDocument();
    expect(within(trying).queryByText("Completed project")).not.toBeInTheDocument();
  });

  it("adds a boulder project, lists it and clears the card", async () => {
    await renderLoaded();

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
    expect(within(screen.getByRole("list", { name: "Your projects" })).getByText("Dyno")).toBeInTheDocument();
    await waitFor(() => expect(screen.getByLabelText("Name")).toHaveValue(""));
  });

  it("switches to the preferred route grades, clearing the grade already picked", async () => {
    await renderLoaded();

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
    await renderLoaded();

    change("Name", "Warm-up");
    change("Grade", "V0");
    fireEvent.click(screen.getByRole("switch", { name: "Project" }));
    submit();

    expect(await screen.findByText(/^Added Warm-up\. It isn't a project/)).toBeInTheDocument();
    expect(climbService.createClimb).toHaveBeenCalledWith(expect.objectContaining({ isProject: false }));
    expect(screen.queryByRole("list", { name: "Your projects" })).not.toBeInTheDocument();
  });

  it("shows the error and keeps what was typed when adding fails", async () => {
    vi.mocked(climbService.createClimb).mockRejectedValue(new Error("Could not add the climb."));
    await renderLoaded();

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
