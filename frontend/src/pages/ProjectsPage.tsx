import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import AddClimbCard from "../components/climbs/AddClimbCard";
import ClimbLink from "../components/climbs/ClimbLink";
import ProjectMenu from "../components/climbs/ProjectMenu";
import ProjectStatusTabs from "../components/climbs/ProjectStatusTabs";
import Dialog from "../components/Dialog";
import { waitForSaves } from "../hooks/useAutosave";
import * as accountService from "../services/accountService";
import * as climbService from "../services/climbService";
import type { Preferences } from "../types/account";
import type { Climb, CreateClimbRequest, ProjectStatus } from "../types/climb";
import { findProjectStatus } from "../utils/projectStatus";

interface LoadedData {
  preferences: Preferences;
  projects: Climb[];
}

const EMPTY_MESSAGES: Record<ProjectStatus, string> = {
  active: "No ongoing projects. Add a climb to start one.",
  sent: "No completed projects yet. Tick Sent on a project in a session to complete it.",
  shelved: "Nothing shelved. Shelve a project to set it aside for later.",
};

function ProjectsPage() {
  const [data, setData] = useState<LoadedData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [isAdding, setIsAdding] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  // In the address, so refreshing or going Back from a project returns to the same tab.
  const [searchParams, setSearchParams] = useSearchParams();
  const { value: selected, label } = findProjectStatus(searchParams.get("status"));
  const selectedTabRef = useRef<HTMLButtonElement>(null);
  const hasCardLeft = useRef(false);

  const isMounted = useRef(false);
  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    waitForSaves()
      .then(() => Promise.all([accountService.getAccount(), climbService.getProjects()]))
      .then(([{ preferences }, projects]) => {
        if (!cancelled) {
          setData({ preferences, projects });
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Could not load your projects.");
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  // A card that leaves the list takes the keyboard focus with it, so put it on the tab.
  useEffect(() => {
    if (hasCardLeft.current && document.activeElement === document.body) {
      selectedTabRef.current?.focus();
    }
    hasCardLeft.current = false;
  }, [data]);

  function selectStatus(status: ProjectStatus) {
    setSearchParams(status === "active" ? {} : { status }, { replace: true });
  }

  function showError(message: string | null) {
    setNotice("");
    setActionError(message);
  }

  async function addClimb(request: CreateClimbRequest) {
    showError(null);
    setIsSaving(true);
    try {
      const climb = await climbService.createClimb(request);
      if (climb.isProject) {
        setData((current) => current && { ...current, projects: [climb, ...current.projects] });
        // This changes the address, so not if the user has gone to another page while waiting.
        if (isMounted.current) {
          selectStatus("active");
        }
        setNotice(`Added ${climb.name} to your projects.`);
      } else {
        setNotice(`Added ${climb.name}. It isn't a project, so it's not listed here.`);
      }
      setIsAdding(false);
    } finally {
      setIsSaving(false);
    }
  }

  function updateProjects(change: (projects: Climb[]) => Climb[], message: string) {
    hasCardLeft.current = true;
    setData((current) => current && { ...current, projects: change(current.projects) });
    setNotice(message);
  }

  const shown = data?.projects.filter((project) => project.projectStatus === selected) ?? [];

  return (
    <section>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold">Projects</h1>
        {data && (
          <button
            type="button"
            onClick={() => setIsAdding(true)}
            className="cursor-pointer rounded bg-periwinkle-600 px-4 py-2 font-semibold text-white hover:bg-periwinkle-700"
          >
            Add a climb
          </button>
        )}
      </div>

      {error && (
        <p role="alert" className="rounded bg-red-100 px-3 py-2 text-red-700">
          {error}
        </p>
      )}
      {!data && !error && <p className="text-charcoal-brown-600">Loading your projects…</p>}
      {data && (
        <>
          <ProjectStatusTabs
            projects={data.projects}
            selected={selected}
            selectedRef={selectedTabRef}
            onSelect={selectStatus}
          />

          {actionError && (
            <p role="alert" className="mt-4 rounded bg-red-100 px-3 py-2 text-red-700">
              {actionError}
            </p>
          )}
          <p role="status" className="mt-4 wrap-break-word text-frozen-water-800 empty:mt-0">
            {notice}
          </p>

          {shown.length === 0 ? (
            <p className="mt-4 text-charcoal-brown-600">{EMPTY_MESSAGES[selected]}</p>
          ) : (
            <ul aria-label={`${label} projects`} className="mt-4 grid gap-3 md:grid-cols-2">
              {shown.map((project) => (
                <li key={project.id} className="min-w-0">
                  <ClimbLink
                    climb={project}
                    to={`/projects/${project.id}`}
                    action={
                      <ProjectMenu
                        climb={project}
                        onError={showError}
                        onChanged={(changed) =>
                          updateProjects(
                            (projects) => projects.map((p) => (p.id === changed.id ? changed : p)),
                            `Moved ${changed.name} to ${findProjectStatus(changed.projectStatus).label}.`,
                          )
                        }
                        onDeleted={() =>
                          updateProjects(
                            (projects) => projects.filter((p) => p.id !== project.id),
                            `Removed ${project.name} from your projects.`,
                          )
                        }
                      />
                    }
                  />
                </li>
              ))}
            </ul>
          )}

          {isAdding && (
            <Dialog label="Add a climb" isBusy={isSaving} onClose={() => setIsAdding(false)}>
              <AddClimbCard preferences={data.preferences} onAdd={addClimb} onCancel={() => setIsAdding(false)} />
            </Dialog>
          )}
        </>
      )}
    </section>
  );
}

export default ProjectsPage;
