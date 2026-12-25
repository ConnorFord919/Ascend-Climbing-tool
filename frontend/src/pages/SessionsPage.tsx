import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router";
import NewSessionCard from "../components/sessions/NewSessionCard";
import { waitForSaves } from "../hooks/useAutosave";
import * as sessionService from "../services/sessionService";
import type { SaveSessionRequest, SessionSummary } from "../types/session";
import { formatDate } from "../utils/dates";
import { formatDuration } from "../utils/sessionTime";

function SessionsPage() {
  const navigate = useNavigate();
  const [sessions, setSessions] = useState<SessionSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    waitForSaves()
      .then(() => sessionService.getSessions())
      .then((loaded) => {
        if (!cancelled) {
          setSessions(loaded);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Could not load your sessions.");
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  async function createSession(request: SaveSessionRequest) {
    const session = await sessionService.createSession(request);
    await navigate(`/sessions/${session.id}`);
  }

  return (
    <section>
      <h1 className="mb-6 text-3xl font-bold">Sessions</h1>

      {error && (
        <p role="alert" className="rounded bg-red-100 px-3 py-2 text-red-700">
          {error}
        </p>
      )}
      {!sessions && !error && <p className="text-charcoal-brown-600">Loading your sessions…</p>}
      {sessions && (
        <div className="flex flex-col gap-6 md:flex-row md:items-start">
          <NewSessionCard onCreate={createSession} />

          <div className="min-w-0 flex-1">
            {sessions.length === 0 ? (
              <p className="text-charcoal-brown-600">No sessions yet. Start your first one.</p>
            ) : (
              <ul aria-label="Your sessions" className="flex flex-col gap-3">
                {sessions.map((session) => (
                  <li key={session.id}>
                    <Link
                      to={`/sessions/${session.id}`}
                      className="flex items-center justify-between gap-4 rounded-lg border border-charcoal-brown-200 bg-white px-4 py-3 shadow-sm hover:border-periwinkle-400"
                    >
                      <span className="min-w-0">
                        <span className="block font-semibold wrap-break-word">{session.title ?? "Untitled session"}</span>
                        <span className="block text-sm wrap-break-word text-charcoal-brown-600">
                          {formatDate(session.date)}
                          {session.locationName && ` · ${session.locationName}`}
                          {session.durationMinutes !== null && ` · ${formatDuration(session.durationMinutes)}`}
                        </span>
                      </span>
                      <span className="shrink-0 text-right text-sm text-charcoal-brown-600">
                        {session.climbCount} {session.climbCount === 1 ? "climb" : "climbs"}
                        <br />
                        {session.sentCount} sent
                      </span>
                    </Link>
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

export default SessionsPage;
