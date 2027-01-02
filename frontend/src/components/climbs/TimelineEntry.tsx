import { Link, useLocation } from "react-router";
import type { Climb } from "../../types/climb";
import type { ClimbTimelineEntry } from "../../types/session";
import { formatDate } from "../../utils/dates";
import { FlagIcon, RouteIcon } from "../icons";
import { betaMapUrl, nodeName } from "../../utils/betaMap";
import { readOnlySessionUrl } from "../../utils/readOnlySession";
import { writtenNotes } from "../../utils/sessionBlocks";
import HighPointSummary from "../betaMap/HighPointSummary";
import NoteList from "../sessions/NoteList";

interface TimelineEntryProps {
  climb: Climb;
  entry: ClimbTimelineEntry;
}

// One session on a climb's timeline: when it was, how it went, its beta map and its notes.
function TimelineEntry({ climb, entry }: TimelineEntryProps) {
  const { pathname } = useLocation();
  const { highPoint } = entry;
  const session = [entry.sessionTitle, entry.sessionLocationName].filter(Boolean).join(" · ");

  return (
    <li
      className={`rounded-lg border border-l-4 border-charcoal-brown-200 bg-white p-4 shadow-sm ${
        entry.sent ? "border-l-frozen-water-600" : "border-l-amethyst-300"
      }`}
    >
      <div className="mb-3 flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
        <div className="min-w-0">
          <h2 className="text-lg font-bold">
            <Link to={readOnlySessionUrl(entry.sessionId, pathname)} className="text-periwinkle-600 hover:underline">
              {formatDate(entry.date)}
            </Link>
          </h2>
          {session && <p className="text-sm wrap-break-word text-charcoal-brown-600">{session}</p>}
        </div>
        <div className="flex items-center gap-2 text-sm">
          {entry.sent && (
            <span className="rounded-full bg-frozen-water-100 px-2 py-0.5 text-xs font-semibold text-frozen-water-900">
              Sent
            </span>
          )}
          <span className="font-semibold">
            {entry.attempts} {entry.attempts === 1 ? "attempt" : "attempts"}
          </span>
        </div>
      </div>

      {highPoint && (
        <section aria-label="Highpoint" className="mb-3">
          <h3 className="mb-1 flex items-center gap-2 font-semibold">
            <FlagIcon />
            Highpoint
          </h3>
          <HighPointSummary
            nodeName={highPoint.nodeNumber === null ? null : nodeName(highPoint.nodeNumber, highPoint.nodeTitle ?? "")}
            note={highPoint.note}
            photos={highPoint.photos}
          />
        </section>
      )}

      {climb.isProject && entry.hasBetaMap && (
        <Link
          to={betaMapUrl(climb.id, { sessionId: entry.sessionId, isReadOnly: true })}
          state={{ backTo: pathname }}
          className="mb-3 flex w-fit items-center gap-2 rounded font-semibold text-amethyst-600 hover:underline focus-visible:ring-2 focus-visible:ring-periwinkle-500 focus-visible:outline-none"
        >
          <RouteIcon />
          Beta map from this session
        </Link>
      )}

      {writtenNotes(entry.blocks).length === 0 ? (
        <p className="text-sm text-charcoal-brown-600">No notes from this session.</p>
      ) : (
        <NoteList blocks={entry.blocks} />
      )}
    </li>
  );
}

export default TimelineEntry;
