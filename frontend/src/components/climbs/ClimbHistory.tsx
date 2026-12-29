import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { waitForSaves } from "../../hooks/useAutosave";
import * as climbService from "../../services/climbService";
import type { Climb } from "../../types/climb";
import type { ClimbTimeline } from "../../types/session";
import { formatDate } from "../../utils/dates";
import ClimbPhotos from "./ClimbPhotos";
import FlashBadge from "./FlashBadge";
import ProjectBadge from "./ProjectBadge";
import ProjectMenu from "./ProjectMenu";
import TimelineEntry from "./TimelineEntry";

const plural = (count: number, noun: string) => `${count} ${noun}${count === 1 ? "" : "s"}`;

interface ClimbHistoryProps {
  backTo: string;
  backLabel: string;
  // Shown while the climb loads.
  loader: ReactNode;
  // For the logbook: marks a flash, and ends with when the climb was first sent and its totals.
  showSendDate?: boolean;
  // Lets photos of the climb be added and deleted, and gives it the ProjectMenu.
  canEdit?: boolean;
}

// The climb in the URL, its photos and everything noted about it, session by session.
// Notes are read-only here: they are edited in the session they belong to.
function ClimbHistory({ backTo, backLabel, loader, showSendDate = false, canEdit = false }: ClimbHistoryProps) {
  const climbId = Number(useParams().id);
  const [timeline, setTimeline] = useState<ClimbTimeline | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    waitForSaves()
      .then(() => climbService.getClimbTimeline(climbId))
      .then((loaded) => {
        if (!cancelled) {
          setTimeline(loaded);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Could not load the climb.");
        }
      });

    return () => {
      cancelled = true;
    };
  }, [climbId]);

  function updateClimb(climb: Climb) {
    setTimeline((current) => (current?.climb.id === climb.id ? { ...current, climb } : current));
  }

  // Ignore a timeline still showing from the previous URL.
  const loaded = !error && timeline?.climb.id === climbId ? timeline : null;

  return (
    <section className="mx-auto max-w-3xl">
      <Link to={backTo} className="mb-4 inline-block text-periwinkle-600 hover:underline">
        ← {backLabel}
      </Link>
      {error && (
        <p role="alert" className="rounded bg-red-100 px-3 py-2 text-red-700">
          {error}
        </p>
      )}
      {!loaded && !error && loader}
      {loaded && (
        <Timeline
          key={loaded.climb.id}
          timeline={loaded}
          showSendDate={showSendDate}
          canEdit={canEdit}
          onClimbChanged={updateClimb}
        />
      )}
    </section>
  );
}

interface TimelineProps {
  timeline: ClimbTimeline;
  showSendDate: boolean;
  canEdit: boolean;
  onClimbChanged: (climb: Climb) => void;
}

function Timeline({ timeline, showSendDate, canEdit, onClimbChanged }: TimelineProps) {
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const isMounted = useRef(false);
  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
    };
  }, []);

  function handleDeleted() {
    // The user may have gone to another page while waiting; leave them there.
    if (isMounted.current) {
      void navigate("/projects", { replace: true });
    }
  }

  const { climb, flashed, photos, betaMapPhotoIds, entries } = timeline;
  // Entries are oldest first, so this is the first send; later ones are repeats.
  const firstSend = entries.find((entry) => entry.sent);
  const attempts = entries.reduce((total, entry) => total + entry.attempts, 0);
  const totals = `${plural(entries.length, "session")} · ${plural(attempts, "attempt")}`;

  return (
    <>
      <div className="mb-8">
        {/* The menu stays at the right-hand end: it opens leftwards, so it needs the room. */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 flex-wrap items-center gap-3">
            <h1 className="min-w-0 text-3xl font-bold wrap-break-word">{climb.name}</h1>
            <span className="text-xl font-semibold text-charcoal-brown-700">{climb.gradeRaw}</span>
            <ProjectBadge climb={climb} />
            {showSendDate && flashed && <FlashBadge />}
          </div>
          {/* A sent climb that isn't a project belongs to the logbook. */}
          {canEdit && (climb.isProject || !firstSend) && (
            <ProjectMenu
              climb={climb}
              entries={entries}
              onChanged={onClimbChanged}
              onDeleted={handleDeleted}
              onError={setError}
            />
          )}
        </div>
        <p className="wrap-break-word text-charcoal-brown-600">
          {climb.discipline === "boulder" ? "Boulder" : "Route"}
          {climb.locationName && ` · ${climb.locationName}`}
        </p>
        {entries.length > 0 && <p className="mt-2 font-medium">{totals}</p>}
        {error && (
          <p role="alert" className="mt-3 rounded bg-red-100 px-3 py-2 text-red-700">
            {error}
          </p>
        )}
      </div>

      <ClimbPhotos
        key={climb.id}
        climbId={climb.id}
        initial={photos}
        betaMapPhotoIds={betaMapPhotoIds}
        canEdit={canEdit}
      />

      {canEdit && (
        <Link
          to={`/climbs/${climb.id}/beta-map`}
          className="mb-8 inline-block rounded border border-charcoal-brown-300 px-4 py-2 font-semibold text-periwinkle-600 hover:bg-charcoal-brown-50"
        >
          Beta map
        </Link>
      )}

      {entries.length === 0 ? (
        <p className="text-charcoal-brown-600">
          No sessions yet. Add this climb to a{" "}
          <Link to="/sessions" className="text-periwinkle-600 hover:underline">
            session
          </Link>{" "}
          and its notes will show up here.
        </p>
      ) : (
        <ol aria-label="Sessions" className="flex flex-col gap-6">
          {entries.map((entry) => (
            <TimelineEntry key={entry.sessionId} entry={entry} />
          ))}
        </ol>
      )}

      {showSendDate && firstSend && (
        <div className="mt-6 rounded-lg bg-frozen-water-100 px-4 py-3 text-center text-frozen-water-900">
          <p className="font-semibold">You sent this climb {formatDate(firstSend.date)}</p>
          <p>{totals}</p>
        </div>
      )}
    </>
  );
}

export default ClimbHistory;
