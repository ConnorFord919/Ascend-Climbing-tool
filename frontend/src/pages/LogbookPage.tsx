import { useEffect, useState } from "react";
import ClimbLink from "../components/climbs/ClimbLink";
import FlashBadge from "../components/climbs/FlashBadge";
import ProjectBadge from "../components/climbs/ProjectBadge";
import PageLoader from "../components/PageLoader";
import { waitForSaves } from "../hooks/useAutosave";
import * as climbService from "../services/climbService";
import type { LogbookEntry } from "../types/climb";
import { formatDate } from "../utils/dates";

// Every climb the user has sent, projects or not.
function LogbookPage() {
  const [entries, setEntries] = useState<LogbookEntry[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    waitForSaves()
      .then(() => climbService.getLogbook())
      .then((loaded) => {
        if (!cancelled) {
          setEntries(loaded);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Could not load your logbook.");
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <section className="mx-auto max-w-3xl">
      <h1 className="mb-6 text-3xl font-bold">Logbook</h1>

      {error && (
        <p role="alert" className="rounded bg-red-100 px-3 py-2 text-red-700">
          {error}
        </p>
      )}
      {!entries && !error && <PageLoader label="Loading your logbook…" />}
      {entries?.length === 0 && (
        <p className="text-charcoal-brown-600">No sends yet. Climbs you mark as sent in a session show up here.</p>
      )}
      {entries && entries.length > 0 && (
        <ul aria-label="Sent climbs" className="flex flex-col gap-3">
          {entries.map(({ climb, sentOn, flashed }) => (
            <li key={climb.id}>
              <ClimbLink
                climb={climb}
                to={`/logbook/${climb.id}`}
                badge={
                  <>
                    <ProjectBadge climb={climb} />
                    {flashed && <FlashBadge />}
                  </>
                }
                detail={<p className="text-sm font-medium text-frozen-water-800">Sent {formatDate(sentOn)}</p>}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default LogbookPage;
