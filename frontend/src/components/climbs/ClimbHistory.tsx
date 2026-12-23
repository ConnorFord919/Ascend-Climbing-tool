import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import { waitForSaves } from "../../hooks/useAutosave";
import * as climbService from "../../services/climbService";
import type { ClimbTimeline } from "../../types/session";
import { formatDate } from "../../utils/dates";
import ClimbPhotos from "./ClimbPhotos";
import ProjectBadge from "./ProjectBadge";
import TimelineEntry from "./TimelineEntry";

const plural = (count: number, noun: string) => `${count} ${noun}${count === 1 ? "" : "s"}`;

interface ClimbHistoryProps {
  backTo: string;
  backLabel: string;
  // Ends with a card saying when the climb was first sent, with its totals.
  showSendDate?: boolean;
  // Lets photos of the climb be added and deleted, not just seen.
  canEditPhotos?: boolean;
}

// The climb in the URL, its photos and everything noted about it, session by session.
// Notes are read-only here: they are edited in the session they belong to.
function ClimbHistory({ backTo, backLabel, showSendDate = false, canEditPhotos = false }: ClimbHistoryProps) {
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
      {!loaded && !error && <p className="text-charcoal-brown-600">Loading the climb…</p>}
      {loaded && <Timeline timeline={loaded} showSendDate={showSendDate} canEditPhotos={canEditPhotos} />}
    </section>
  );
}

interface TimelineProps {
  timeline: ClimbTimeline;
  showSendDate: boolean;
  canEditPhotos: boolean;
}

function Timeline({ timeline: { climb, photos, entries }, showSendDate, canEditPhotos }: TimelineProps) {
  // Entries are oldest first, so this is the first send; later ones are repeats.
  const firstSend = entries.find((entry) => entry.sent);
  const attempts = entries.reduce((total, entry) => total + entry.attempts, 0);
  const totals = `${plural(entries.length, "session")} · ${plural(attempts, "attempt")}`;

  return (
    <>
      <div className="mb-8">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="min-w-0 text-3xl font-bold wrap-break-word">{climb.name}</h1>
          <span className="text-xl font-semibold text-charcoal-brown-700">{climb.gradeRaw}</span>
          <ProjectBadge climb={climb} />
        </div>
        <p className="wrap-break-word text-charcoal-brown-600">
          {climb.discipline === "boulder" ? "Boulder" : "Route"}
          {climb.locationName && ` · ${climb.locationName}`}
        </p>
        {entries.length > 0 && <p className="mt-2 font-medium">{totals}</p>}
      </div>

      <ClimbPhotos key={climb.id} climbId={climb.id} initial={photos} canEdit={canEditPhotos} />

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
