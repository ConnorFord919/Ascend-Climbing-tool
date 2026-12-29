import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import Button from "../components/Button";
import AddClimbCard from "../components/climbs/AddClimbCard";
import ClimbLink from "../components/climbs/ClimbLink";
import ProjectMenu from "../components/climbs/ProjectMenu";
import ProjectStatusTabs from "../components/climbs/ProjectStatusTabs";
import Dialog from "../components/Dialog";
import PageLoader from "../components/PageLoader";
import { waitForSaves } from "../hooks/useAutosave";
import * as accountService from "../services/accountService";
import * as climbService from "../services/climbService";
import type { Preferences } from "../types/account";
import type { Climb, CreateClimbRequest } from "../types/climb";
import { findProjectTab, projectTabOf, type ProjectTab } from "../utils/projectStatus";

interface LoadedData {
  preferences: Preferences;
  climbs: Climb[]; // every project, and the unsent climbs that aren't projects
}

const EMPTY_MESSAGES: Record<ProjectTab, string> = {
  active: "No ongoing projects. Add a climb to start one.",
  sent: "No completed projects yet. Tick Sent on a project in a session to complete it.",
  shelved: "Nothing shelved. Shelve a project to set it aside for later.",
  nonProject: "No unsent climbs outside your projects. Climbs you add without making them a project show up here.",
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
  const { value: selected, label } = findProjectTab(searchParams.get("status"));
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
      .then(() =>
        Promise.all([accountService.getAccount(), climbService.getProjects(), climbService.getNonProjects()]),
      )
      .then(([{ preferences }, projects, nonProjects]) => {
        if (!cancelled) {
          // Newest first, as each list already is.
          setData({ preferences, climbs: [...projects, ...nonProjects].sort((a, b) => b.id - a.id) });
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

  function selectTab(tab: ProjectTab) {
    setSearchParams(tab === "active" ? {} : { status: tab }, { replace: true });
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
      setData((current) => current && { ...current, climbs: [climb, ...current.climbs] });
      // This changes the address, so not if the user has gone to another page while waiting.
      if (isMounted.current) {
        selectTab(projectTabOf(climb));
      }
      setNotice(`Added ${climb.name} to your ${climb.isProject ? "projects" : "non-projects"}.`);
      setIsAdding(false);
    } finally {
      setIsSaving(false);
    }
  }

  function updateClimbs(change: (climbs: Climb[]) => Climb[], message: string) {
    hasCardLeft.current = true;
    setData((current) => current && { ...current, climbs: change(current.climbs) });
    setNotice(message);
  }

  const shown = data?.climbs.filter((climb) => projectTabOf(climb) === selected) ?? [];
  const listLabel = selected === "nonProject" ? label : `${label} projects`;

  return (
    <section>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold">Projects</h1>
        {data && (
          <Button onClick={() => setIsAdding(true)}>Add a climb</Button>
        )}
      </div>

      {error && (
        <p role="alert" className="rounded bg-red-100 px-3 py-2 text-red-700">
          {error}
        </p>
      )}
      {!data && !error && <PageLoader label="Loading your projects…" />}
      {data && (
        <>
          <ProjectStatusTabs
            climbs={data.climbs}
            selected={selected}
            selectedRef={selectedTabRef}
            onSelect={selectTab}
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
            <ul aria-label={listLabel} className="mt-4 grid gap-3 md:grid-cols-2">
              {shown.map((climb) => (
                <li key={climb.id} className="min-w-0">
                  <ClimbLink
                    climb={climb}
                    to={`/projects/${climb.id}`}
                    action={
                      <ProjectMenu
                        climb={climb}
                        onError={showError}
                        onChanged={(changed) =>
                          updateClimbs(
                            (climbs) => climbs.map((c) => (c.id === changed.id ? changed : c)),
                            `Moved ${changed.name} to ${findProjectTab(projectTabOf(changed)).label}.`,
                          )
                        }
                        onDeleted={() =>
                          updateClimbs(
                            (climbs) => climbs.filter((c) => c.id !== climb.id),
                            `Removed ${climb.name} from your ${climb.isProject ? "projects" : "non-projects"}.`,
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
