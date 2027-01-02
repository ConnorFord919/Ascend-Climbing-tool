import type { ReactNode } from "react";
import { SESSION_RATING_RULES } from "../../config";
import type { Session, SessionClimb } from "../../types/session";
import { formatDate } from "../../utils/dates";
import { writtenNotes } from "../../utils/sessionBlocks";
import { formatDuration, formatTimeRange } from "../../utils/sessionTime";
import BetaMapSummary from "../betaMap/BetaMapSummary";
import ProjectBadge from "../climbs/ProjectBadge";
import ConditionTags from "./ConditionTags";
import NoteList from "./NoteList";

interface SessionReadOnlyProps {
  session: Session;
  backLink: ReactNode;
}

// A session as it was, for looking back at it from a climb's own page. Nothing in it can be changed.
function SessionReadOnly({ session, backLink }: SessionReadOnlyProps) {
  const { rating, durationMinutes, startTime } = session;
  const when = [
    formatDate(session.date),
    session.locationName,
    durationMinutes !== null && startTime !== null && formatTimeRange(startTime, durationMinutes),
    durationMinutes !== null && formatDuration(durationMinutes),
  ];

  return (
    <article className="flex flex-col gap-8 rounded-lg border border-charcoal-brown-200 bg-white p-4 shadow-sm sm:p-10">
      <div className="-mb-4 flex flex-wrap items-center gap-3">
        {backLink}
        <p className="text-sm text-charcoal-brown-600">Read-only. To change it, open it from the Sessions page.</p>
      </div>

      <header className="flex flex-col gap-3">
        <h1 className="text-3xl font-bold wrap-break-word">{session.title ?? "Untitled session"}</h1>
        <p className="wrap-break-word text-charcoal-brown-600">{when.filter(Boolean).join(" · ")}</p>
        {rating !== null && (
          <p role="img" aria-label={`Rated ${rating} out of ${SESSION_RATING_RULES.max}`} className="text-2xl text-amethyst-500">
            {"★".repeat(rating)}
            <span className="text-charcoal-brown-200">{"★".repeat(SESSION_RATING_RULES.max - rating)}</span>
          </p>
        )}
        <ConditionTags label="Session conditions" conditions={session} />
      </header>

      {writtenNotes(session.blocks).length > 0 && (
        <section aria-label="General notes">
          <h2 className="mb-2 text-xl font-bold">General notes</h2>
          <NoteList blocks={session.blocks} />
        </section>
      )}

      {session.climbs.map((entry) => (
        <ClimbInSession key={entry.id} entry={entry} session={session} />
      ))}
    </article>
  );
}

function ClimbInSession({ entry, session }: { entry: SessionClimb; session: Session }) {
  const { climb, attempts, sent } = entry;
  return (
    <section
      aria-label={climb.name}
      className={`flex flex-col gap-4 rounded-lg border border-l-4 border-charcoal-brown-200 p-4 ${
        sent ? "border-l-frozen-water-600" : "border-l-amethyst-300"
      }`}
    >
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="min-w-0 text-xl font-bold wrap-break-word">{climb.name}</h2>
          <span className="font-semibold text-charcoal-brown-700">{climb.gradeRaw}</span>
          <ProjectBadge climb={climb} />
        </div>
        <p className="text-sm wrap-break-word text-charcoal-brown-600">
          {climb.discipline === "boulder" ? "Boulder" : "Route"}
          {climb.locationName && ` · ${climb.locationName}`}
        </p>
      </div>
      <div className="flex items-center gap-2 text-sm">
        {sent && (
          <span className="rounded-full bg-frozen-water-100 px-2 py-0.5 text-xs font-semibold text-frozen-water-900">
            Sent
          </span>
        )}
        <span className="font-semibold">
          {attempts} {attempts === 1 ? "attempt" : "attempts"}
        </span>
      </div>
      {climb.isProject && (
        <BetaMapSummary
          climbId={climb.id}
          climbName={climb.name}
          sessionId={session.id}
          date={session.date}
          isReadOnly
        />
      )}
      <NoteList blocks={entry.blocks} />
    </section>
  );
}

export default SessionReadOnly;
