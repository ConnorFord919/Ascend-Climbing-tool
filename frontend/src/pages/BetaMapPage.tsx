import { useEffect, useState } from "react";
import { Link, useLocation, useParams, useSearchParams } from "react-router";
import BetaMapWorkspace from "../components/betaMap/BetaMapWorkspace";
import PageLoader from "../components/PageLoader";
import { waitForSaves } from "../hooks/useAutosave";
import * as betaMapService from "../services/betaMapService";
import type { BetaMap } from "../types/betaMap";

// A climb's beta map over the whole screen: the current one, or with ?session= the one that
// session had.
function BetaMapPage() {
  const climbId = Number(useParams().id);
  const [searchParams] = useSearchParams();
  const sessionId = searchParams.has("session") ? Number(searchParams.get("session")) : null;
  const { state } = useLocation() as { state: { backTo?: string } | null };
  const [loaded, setLoaded] = useState<{ key: string; map: BetaMap } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const key = `${climbId}/${sessionId}`;

  useEffect(() => {
    let cancelled = false;
    waitForSaves()
      .then(() => betaMapService.getBetaMap(climbId, sessionId))
      .then((map) => {
        if (!cancelled) {
          setLoaded({ key: `${climbId}/${sessionId}`, map });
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
  }, [climbId, sessionId]);

  const backTo = state?.backTo ?? (sessionId === null ? `/projects/${climbId}` : `/sessions/${sessionId}`);

  if (!error && loaded?.key === key) {
    return <BetaMapWorkspace key={key} initial={loaded.map} backTo={backTo} />;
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
