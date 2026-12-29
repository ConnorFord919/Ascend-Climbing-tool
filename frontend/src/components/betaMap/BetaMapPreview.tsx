import { useEffect, useState } from "react";
import { Link } from "react-router";
import { waitForSaves } from "../../hooks/useAutosave";
import * as betaMapService from "../../services/betaMapService";
import type { BetaMap } from "../../types/betaMap";
import { mediaUrl } from "../../utils/mediaUrl";
import BetaMapDrawing from "./BetaMapDrawing";

const HEIGHT_PX = 112;

interface BetaMapPreviewProps {
  climbId: number;
  climbName: string;
  sessionId: number;
  // The session's date, which decides the version it shows.
  date: string;
}

// The climb's beta map as it is in one session, small, with a link to open it. Loads on its
// own, and without an error message, so the session never has to wait for it.
function BetaMapPreview({ climbId, climbName, sessionId, date }: BetaMapPreviewProps) {
  const [map, setMap] = useState<BetaMap | null>(null);

  useEffect(() => {
    let cancelled = false;
    waitForSaves()
      .then(() => betaMapService.getBetaMap(climbId, sessionId))
      .then((loaded) => {
        if (!cancelled) {
          setMap(loaded);
        }
      })
      .catch(() => {}); // the link still works, and its page explains
    return () => {
      cancelled = true;
    };
  }, [climbId, sessionId, date]);

  const photo = map?.photos.find(({ id }) => id === map.nodes[0]?.photoId) ?? map?.photos[0];

  return (
    <Link
      to={`/climbs/${climbId}/beta-map?session=${sessionId}`}
      aria-label={`Beta map of ${climbName}`}
      className="flex w-fit max-w-full items-center gap-3 rounded border border-charcoal-brown-300 p-2 font-semibold text-periwinkle-600 hover:bg-charcoal-brown-50 focus-visible:ring-2 focus-visible:ring-periwinkle-500 focus-visible:outline-none"
    >
      {map && photo && (
        <span
          className="relative block max-w-40 shrink-0 overflow-hidden rounded bg-charcoal-brown-100"
          style={{ height: HEIGHT_PX, aspectRatio: `${photo.width} / ${photo.height}` }}
        >
          {/* Both fill the box the same way, so the nodes stay in place if it is cropped. */}
          <img src={mediaUrl(photo.thumbnailUrl)} alt="" loading="lazy" className="absolute inset-0 size-full object-cover" />
          <svg
            viewBox={`0 0 ${photo.width} ${photo.height}`}
            preserveAspectRatio="xMidYMid slice"
            aria-hidden="true"
            className="absolute inset-0 size-full"
          >
            <BetaMapDrawing
              nodes={map.nodes}
              photoId={photo.id}
              place={({ x, y }) => ({ x: x * photo.width, y: y * photo.height })}
              unit={(photo.height / HEIGHT_PX) * 0.45}
            />
          </svg>
        </span>
      )}
      Beta map
    </Link>
  );
}

export default BetaMapPreview;
