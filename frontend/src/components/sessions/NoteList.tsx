import type { Block } from "../../types/session";
import { writtenNotes } from "../../utils/sessionBlocks";
import PhotoThumbnail from "../photos/PhotoThumbnail";

// Notes to read, or nothing if none were written.
function NoteList({ blocks }: { blocks: Block[] }) {
  const notes = writtenNotes(blocks);
  if (notes.length === 0) {
    return null;
  }

  return (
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
  );
}

export default NoteList;
