import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router";
import { waitForSaves } from "../../hooks/useAutosave";
import * as betaMapService from "../../services/betaMapService";
import type { BetaMap } from "../../types/betaMap";
import { betaMapUrl, isEmptyHighPoint, nodeName } from "../../utils/betaMap";
import { FlagIcon } from "../icons";
import BetaMapLink from "./BetaMapLink";
import HighPointSummary from "./HighPointSummary";

interface BetaMapSummaryProps {
  climbId: number;
  climbName: string;
  sessionId: number;
  // The session's date, which decides the version it shows.
  date: string;
  // When looking back at the session from the climb's own page.
  isReadOnly: boolean;
}

// The way in to the climb's beta map, and its highpoint, as they are in one session. Loads on
// its own, and without an error message, so the session never has to wait for it.
function BetaMapSummary({ climbId, climbName, sessionId, date, isReadOnly }: BetaMapSummaryProps) {
  const { pathname, search } = useLocation();
  const [map, setMap] = useState<BetaMap | null>(null);
  const [hasFailed, setHasFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    waitForSaves()
      .then(() => betaMapService.getBetaMap(climbId, sessionId))
      .then((loaded) => {
        if (!cancelled) {
          setMap(loaded);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setHasFailed(true); // the link still works, and its page explains
        }
      });
    return () => {
      cancelled = true;
    };
  }, [climbId, sessionId, date]);

  const highPoint = map?.highPoint ?? null;
  const markedIndex = map?.nodes.findIndex(({ id }) => id === highPoint?.nodeId) ?? -1;
  const marked = markedIndex >= 0 ? map?.nodes[markedIndex] : undefined;
  const isEmpty = isEmptyHighPoint(highPoint);
  const highPointLabel = map && isEmpty ? "Add highpoint" : "Highpoint";
  const backTo = pathname + search;

  function mapKind() {
    if (!map) {
      return hasFailed ? "open" : "loading";
    }
    if (map.nodes.length === 0) {
      return isReadOnly ? null : "create"; // there was none then
    }
    return isReadOnly ? "view" : "open";
  }
  const kind = mapKind();

  return (
    <div className="flex flex-col items-start gap-4">
      {kind && (
        <BetaMapLink
          kind={kind}
          climbName={climbName}
          to={betaMapUrl(climbId, { sessionId, isReadOnly })}
          backTo={backTo}
        />
      )}
      {(!map || !isEmpty || !isReadOnly) && (
        <div className="flex max-w-full flex-col items-start gap-2">
          <Link
            to={betaMapUrl(climbId, { sessionId, isReadOnly, atHighPoint: true })}
            state={{ backTo }}
            aria-label={`${highPointLabel} of ${climbName}`}
            className="flex items-center gap-2 rounded font-semibold text-periwinkle-600 hover:underline focus-visible:ring-2 focus-visible:ring-periwinkle-500 focus-visible:outline-none"
          >
            <FlagIcon />
            {highPointLabel}
          </Link>
          {highPoint && (
            <HighPointSummary
              nodeName={marked ? nodeName(markedIndex + 1, marked.title) : null}
              note={highPoint.note}
              photos={highPoint.photos}
            />
          )}
        </div>
      )}
    </div>
  );
}

export default BetaMapSummary;
