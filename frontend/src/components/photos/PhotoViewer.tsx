import { useState } from "react";
import type { Photo } from "../../types/photo";
import { mediaUrl } from "../../utils/mediaUrl";
import Dialog from "../Dialog";

interface PhotoViewerProps {
  photo: Photo;
  caption: string;
  onClose: () => void;
}

// A photo at full size in a popup.
function PhotoViewer({ photo, caption, onClose }: PhotoViewerProps) {
  const [hasFailed, setHasFailed] = useState(false);

  return (
    <Dialog label="Photo" onClose={onClose} isWide>
      <div className="flex flex-col items-center gap-3 rounded-lg bg-white p-3 text-charcoal-brown-900 shadow-sm">
        {hasFailed ? (
          <p role="alert" className="rounded bg-red-100 px-3 py-2 text-red-700">
            This photo couldn't load. Try reloading the page.
          </p>
        ) : (
          <img
            src={mediaUrl(photo.url)}
            alt={caption.trim() || "Photo"}
            width={photo.width}
            height={photo.height}
            onError={() => setHasFailed(true)}
            className="h-auto max-h-[75vh] w-auto max-w-full rounded object-contain"
          />
        )}
        {caption.trim() && <p className="max-w-full wrap-break-word whitespace-pre-wrap">{caption}</p>}
        <button
          type="button"
          onClick={onClose}
          className="cursor-pointer rounded border border-charcoal-brown-300 px-4 py-2 font-semibold hover:bg-charcoal-brown-50"
        >
          Close
        </button>
      </div>
    </Dialog>
  );
}

export default PhotoViewer;
