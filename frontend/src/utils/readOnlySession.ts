// A session opened from a climb's own page (a project or a logbook climb) can only be looked back
// at; it is edited by opening it from the Sessions page. ?from= says which page it was.
export const readOnlySessionUrl = (sessionId: number, climbPage: string) => `/sessions/${sessionId}?from=${climbPage}`;

// The page to go back to, or null if the session wasn't opened from a climb's own page.
export function climbPageOf(searchParams: URLSearchParams): string | null {
  const from = searchParams.get("from");
  if (from === null) {
    return null;
  }
  return /^\/(projects|logbook)\/\d+$/.test(from) ? from : "/projects";
}
