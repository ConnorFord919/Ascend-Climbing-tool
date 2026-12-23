import { Link } from "react-router";
import type { ClimbTimelineEntry } from "../../types/session";
import { formatDate } from "../../utils/dates";
import PhotoThumbnail from "../photos/PhotoThumbnail";

// One session on a climb's timeline: when it was, how it went and its notes.
function TimelineEntry({ entry }: { entry: ClimbTimelineEntry }) {
  // Every climb in a session starts with an empty note, so skip those never written in.
  const notes = entry.blocks.filter((block) => block.type === "photo" || block.text.trim() !== "");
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
            <Link to={`/sessions/${entry.sessionId}`} className="text-periwinkle-600 hover:underline">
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

      {entry.highPoint && (
        <p className="mb-3 wrap-break-word">
          <span className="font-medium">High point:</span> {entry.highPoint}
        </p>
      )}

      {notes.length === 0 ? (
        <p className="text-sm text-charcoal-brown-600">No notes from this session.</p>
      ) : (
        <ul aria-label="Notes" className="flex flex-col gap-2">
          {notes.map((note) => (
            <li
              key={note.id}
              className="flex flex-col items-start gap-2 rounded bg-charcoal-brown-50 px-3 py-2 leading-relaxed wrap-break-word whitespace-pre-wrap"
            >
              {note.type === "photo" && <PhotoThumbnail photo={note.photo} caption={note.text} />}
              {note.text.trim() !== "" && <p className="max-w-full">{note.text}</p>}
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

export default TimelineEntry;
