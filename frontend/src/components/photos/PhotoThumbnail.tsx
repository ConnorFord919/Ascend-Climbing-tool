import { useState } from "react";
import type { Photo } from "../../types/photo";
import { mediaUrl } from "../../utils/mediaUrl";
import PhotoViewer from "./PhotoViewer";

interface PhotoThumbnailProps {
  photo: Photo;
  caption?: string;
}

// A small version of a photo that opens the full one.
function PhotoThumbnail({ photo, caption = "" }: PhotoThumbnailProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [hasFailed, setHasFailed] = useState(false);

  if (hasFailed) {
    return (
      <p className="w-fit rounded bg-charcoal-brown-100 px-3 py-6 text-sm text-charcoal-brown-600">
        This photo couldn't load. Try reloading the page.
      </p>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="block h-40 max-w-full cursor-pointer overflow-hidden rounded bg-charcoal-brown-100 focus-visible:ring-2 focus-visible:ring-periwinkle-500 focus-visible:outline-none"
        // Reserves the space, so the page doesn't jump when the photo arrives.
        style={{ aspectRatio: `${photo.width} / ${photo.height}` }}
      >
        <img
          src={mediaUrl(photo.thumbnailUrl)}
          alt={caption.trim() || "Photo"}
          loading="lazy"
          onError={() => setHasFailed(true)}
          className="size-full object-cover"
        />
      </button>
      {isOpen && <PhotoViewer photo={photo} caption={caption} onClose={() => setIsOpen(false)} />}
    </>
  );
}

export default PhotoThumbnail;
