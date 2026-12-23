import { useEffect, useState } from "react";
import AddClimbCard from "../components/climbs/AddClimbCard";
import ClimbLink from "../components/climbs/ClimbLink";
import ProjectBadge from "../components/climbs/ProjectBadge";
import * as accountService from "../services/accountService";
import * as climbService from "../services/climbService";
import type { Preferences } from "../types/account";
import type { Climb, CreateClimbRequest } from "../types/climb";

interface LoadedData {
  preferences: Preferences;
  projects: Climb[];
}

function ProjectsPage() {
  const [data, setData] = useState<LoadedData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let cancelled = false;
    Promise.all([accountService.getAccount(), climbService.getProjects()])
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

  async function addClimb(request: CreateClimbRequest) {
    setNotice("");
    const climb = await climbService.createClimb(request);
    if (climb.isProject) {
      setData((current) => current && { ...current, projects: [climb, ...current.projects] });
      setNotice(`Added ${climb.name} to your projects.`);
    } else {
      setNotice(`Added ${climb.name}. It isn't a project, so it's not listed here.`);
    }
  }

  return (
    <section>
      <h1 className="mb-6 text-3xl font-bold">Projects</h1>

      {error && (
        <p role="alert" className="rounded bg-red-100 px-3 py-2 text-red-700">
          {error}
        </p>
      )}
      {!data && !error && <p className="text-charcoal-brown-600">Loading your projects…</p>}
      {data && (
        <div className="flex flex-col gap-6 md:flex-row md:items-start">
          <AddClimbCard preferences={data.preferences} onAdd={addClimb} />

          <div className="min-w-0 flex-1">
            <p role="status" className="mb-3 break-words text-frozen-water-800 empty:mb-0">
              {notice}
            </p>
            {data.projects.length === 0 ? (
              <p className="text-charcoal-brown-600">No projects yet. Add your first one.</p>
            ) : (
              <ul aria-label="Your projects" className="flex flex-col gap-3">
                {data.projects.map((project) => (
                  <li key={project.id}>
                    <ClimbLink
                      climb={project}
                      to={`/projects/${project.id}`}
                      badge={project.projectStatus === "sent" && <ProjectBadge climb={project} />}
                    />
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

export default ProjectsPage;
