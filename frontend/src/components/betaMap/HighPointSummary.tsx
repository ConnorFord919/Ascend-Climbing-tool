import type { Photo } from "../../types/photo";
import PhotoThumbnail from "../photos/PhotoThumbnail";

interface HighPointSummaryProps {
  nodeName: string | null; // null: no node is marked
  note: string;
  photos: Photo[];
}

// A highpoint to read, not edit.
function HighPointSummary({ nodeName, note, photos }: HighPointSummaryProps) {
  return (
    <div className="flex min-w-0 flex-col items-start gap-2 wrap-break-word">
      {nodeName && <p className="max-w-full font-medium">{nodeName}</p>}
      {note.trim() !== "" && <p className="max-w-full whitespace-pre-wrap">{note}</p>}
      {photos.map((photo) => (
        <PhotoThumbnail key={photo.id} photo={photo} caption="Highpoint" />
      ))}
    </div>
  );
}

export default HighPointSummary;
