import { useEffect, useState } from "react";
import { Link, useLocation, useParams, useSearchParams } from "react-router";
import BetaMapWorkspace from "../components/betaMap/BetaMapWorkspace";
import PageLoader from "../components/PageLoader";
import { waitForSaves } from "../hooks/useAutosave";
import * as betaMapService from "../services/betaMapService";
import type { BetaMap } from "../types/betaMap";

// The photos the map is drawn on, without others the climb has now.
function withPhotosInUse(map: BetaMap): BetaMap {
  const inUse = new Set(map.nodes.map(({ photoId }) => photoId));
  return { ...map, photos: map.photos.filter(({ id }) => inUse.has(id)) };
}

// A climb's beta map over the whole screen: the current one, or with ?session= the one of that
// session. ?panel=highpoint opens it at the highpoint. A session's map can always be edited,
// but only from the session: ?view=readonly is for looking back at it from the climb's own page.
// The current map is read-only too, unless the climb is in no session yet.
function BetaMapPage() {
  const climbId = Number(useParams().id);
  const [searchParams] = useSearchParams();
  const sessionId = searchParams.has("session") ? Number(searchParams.get("session")) : null;
  const isReadOnly = sessionId !== null && searchParams.get("view") === "readonly";
  const { state } = useLocation() as { state: { backTo?: string } | null };
  const [loaded, setLoaded] = useState<{ key: string; map: BetaMap } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const key = `${climbId}/${sessionId}/${isReadOnly}`;

  useEffect(() => {
    let cancelled = false;
    waitForSaves()
      .then(() => betaMapService.getBetaMap(climbId, sessionId))
      .then((map) => {
        if (!cancelled) {
          setLoaded({ key: `${climbId}/${sessionId}/${isReadOnly}`, map });
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Could not load the beta map.");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [climbId, sessionId, isReadOnly]);

  const backTo = state?.backTo ?? (sessionId === null || isReadOnly ? `/projects/${climbId}` : `/sessions/${sessionId}`);

  if (!error && loaded?.key === key) {
    const canEdit = !isReadOnly && (sessionId !== null || loaded.map.savesTo === null);
    return (
      <BetaMapWorkspace
        key={key}
        initial={canEdit ? loaded.map : withPhotosInUse(loaded.map)}
        backTo={backTo}
        openHighPoint={searchParams.get("panel") === "highpoint"}
        canEdit={canEdit}
      />
    );
  }
  return (
    <div className="p-6">
      <Link to={backTo} className="mb-4 inline-block text-periwinkle-600 hover:underline">
        ← Back
      </Link>
      {error ? (
        <p role="alert" className="rounded bg-red-100 px-3 py-2 text-red-700">
          {error}
        </p>
      ) : (
        <PageLoader label="Loading the beta map…" />
      )}
    </div>
  );
}

export default BetaMapPage;
