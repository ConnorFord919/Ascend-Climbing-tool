import { useEffect, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import Button from "../components/Button";
import ConfirmDialog from "../components/ConfirmDialog";
import { iconButtonClass, trashButtonClass } from "../components/formStyles";
import { BackIcon, TrashIcon } from "../components/icons";
import PageLoader from "../components/PageLoader";
import AddClimbDialog from "../components/sessions/AddClimbDialog";
import type { NoteSection } from "../components/sessions/BlockEditor";
import BlockList, { type BlockActions } from "../components/sessions/BlockList";
import SessionClimbCard from "../components/sessions/SessionClimbCard";
import SessionDetails from "../components/sessions/SessionDetails";
import SessionReadOnly from "../components/sessions/SessionReadOnly";
import { waitForSaves } from "../hooks/useAutosave";
import * as accountService from "../services/accountService";
import * as climbService from "../services/climbService";
import * as sessionService from "../services/sessionService";
import type { Preferences } from "../types/account";
import type { Climb } from "../types/climb";
import type {
  AddSessionClimbRequest,
  SaveSessionRequest,
  Session,
  SessionClimb,
  UpdateSessionClimbRequest,
} from "../types/session";
import { climbPageOf } from "../utils/readOnlySession";
import { hasBlock, putBlock, removeBlock } from "../utils/sessionBlocks";

interface LoadedData {
  session: Session;
  preferences: Preferences;
  climbs: Climb[]; // the user's unsent climbs, newest first
}

function BackLink({ to = "/sessions", label = "All sessions" }: { to?: string; label?: string }) {
  return (
    <Link
      to={to}
      aria-label={label}
      title={label}
      className={`${iconButtonClass} text-periwinkle-600 hover:bg-periwinkle-50 hover:text-periwinkle-700`}
    >
      <BackIcon />
    </Link>
  );
}

// Loads the session, then hands over to the workspace. With ?from= it was opened from a climb's
// own page, where sessions can only be looked back at.
function SessionPage() {
  const sessionId = Number(useParams().id);
  const climbPage = climbPageOf(useSearchParams()[0]);
  const backLink = climbPage === null ? <BackLink /> : <BackLink to={climbPage} label="Back to the climb" />;
  const [data, setData] = useState<LoadedData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    waitForSaves()
      .then(() =>
        Promise.all([sessionService.getSession(sessionId), accountService.getAccount(), climbService.getUnsentClimbs()]),
      )
      .then(([session, { preferences }, climbs]) => {
        if (!cancelled) {
          setData({ session, preferences, climbs });
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Could not load the session.");
        }
      });

    return () => {
      cancelled = true;
    };
  }, [sessionId]);

  return (
    <section className="mx-auto max-w-3xl">
      {/* Once loaded, the session's card has its own. */}
      {(error || data?.session.id !== sessionId) && backLink}
      {error && (
        <p role="alert" className="rounded bg-red-100 px-3 py-2 text-red-700">
          {error}
        </p>
      )}
      {!error && data?.session.id !== sessionId && <PageLoader label="Loading the session…" />}
      {!error && data?.session.id === sessionId &&
        (climbPage === null ? (
          <SessionWorkspace key={sessionId} initial={data} />
        ) : (
          <SessionReadOnly session={data.session} backLink={backLink} />
        ))}
    </section>
  );
}

// Something to ask about before doing it.
interface Confirmation {
  title: string;
  message: string;
  confirmLabel: string;
  action: () => Promise<void>;
}

// The document itself. Edits save themselves; this holds what the server last confirmed.
function SessionWorkspace({ initial }: { initial: LoadedData }) {
  const navigate = useNavigate();
  const [session, setSession] = useState(initial.session);
  const [climbs, setClimbs] = useState(initial.climbs);
  const [isAddingClimb, setIsAddingClimb] = useState(false);
  const [newBlockId, setNewBlockId] = useState<number | null>(null);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const [error, setError] = useState<string | null>(null);

  const sections: NoteSection[] = [
    { id: null, name: "General notes" },
    ...session.climbs.map((entry) => ({ id: entry.id, name: entry.climb.name })),
  ];
  const inSession = new Set(session.climbs.map((entry) => entry.climb.id));

  // For one-off actions, whose errors show at the top. Edits that autosave show their own.
  async function run(action: () => Promise<void>) {
    setError(null);
    try {
      await action();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    }
  }

  function updateEntry(id: number, change: (entry: SessionClimb) => SessionClimb) {
    setSession((current) => ({
      ...current,
      climbs: current.climbs.map((entry) => (entry.id === id ? change(entry) : entry)),
    }));
  }

  // Everywhere the climb is shown: its entry here and the list for the popup.
  function updateClimb(climb: Climb) {
    setSession((current) => ({
      ...current,
      climbs: current.climbs.map((entry) => (entry.climb.id === climb.id ? { ...entry, climb } : entry)),
    }));
    setClimbs((current) => current.map((other) => (other.id === climb.id ? climb : other)));
  }

  async function saveDetails(request: SaveSessionRequest) {
    const saved = await sessionService.updateSession(session.id, request);
    // The notes and climbs save separately, so the ones here may be newer.
    setSession(({ blocks, climbs }) => ({ ...saved, blocks, climbs }));
  }

  async function saveEntry(id: number, request: UpdateSessionClimbRequest) {
    const { attempts, sent, climb } = await sessionService.updateSessionClimb(id, request);
    updateEntry(id, (entry) => ({ ...entry, attempts, sent }));
    updateClimb(climb); // sending a project completes it
  }

  async function addClimb(request: AddSessionClimbRequest) {
    const added = await sessionService.addSessionClimb(session.id, request);
    setSession((current) => ({ ...current, climbs: [...current.climbs, added] }));
    setClimbs((current) =>
      current.some((climb) => climb.id === added.climb.id) ? current : [added.climb, ...current],
    );
    setNewBlockId(added.blocks[0]?.id ?? null);
    setIsAddingClimb(false);
  }

  const reopenProject = (entry: SessionClimb) =>
    run(async () => updateClimb(await climbService.updateProjectStatus(entry.climb.id, "active")));

  const removeClimb = (entry: SessionClimb) =>
    setConfirmation({
      title: `Remove ${entry.climb.name}?`,
      message: "Its notes, photos and any highpoint from this session will be deleted. The climb itself and its current beta map are kept.",
      confirmLabel: "Remove climb",
      action: async () => {
        await sessionService.removeSessionClimb(entry.id);
        setSession((current) => ({ ...current, climbs: current.climbs.filter(({ id }) => id !== entry.id) }));
        // Removing its only send makes a climb unsent again, so the popup's list may be out of date.
        setClimbs(await climbService.getUnsentClimbs());
      },
    });

  const deleteSession = () =>
    setConfirmation({
      title: "Delete this session?",
      message: "All its notes, photos and any highpoints set in it will be deleted. The climbs themselves and their current beta maps are kept.",
      confirmLabel: "Delete",
      action: async () => {
        await sessionService.deleteSession(session.id);
        await navigate("/sessions");
      },
    });

  const blockActions: BlockActions = {
    add: (sessionClimbId) =>
      void run(async () => {
        const block = await sessionService.createBlock(session.id, { sessionClimbId, text: "" });
        setSession((current) => putBlock(current, block));
        setNewBlockId(block.id);
      }),
    photoAdded: (block) =>
      setSession((current) => (hasBlock(current, block.id) ? current : putBlock(current, block))),
    save: async (blockId, request) => {
      const block = await sessionService.updateBlock(blockId, request);
      // The note may have been deleted while this was saving; don't bring it back.
      setSession((current) => (hasBlock(current, blockId) ? putBlock(current, block) : current));
    },
    remove: (blockId) =>
      void run(async () => {
        await sessionService.deleteBlock(blockId);
        setSession((current) => removeBlock(current, blockId));
      }),
  };

  return (
    <>
      {error && (
        <p role="alert" className="sticky top-2 z-10 mb-4 rounded bg-red-100 px-3 py-2 text-red-700">
          {error}
        </p>
      )}

      <article className="flex flex-col gap-8 rounded-lg border border-charcoal-brown-200 bg-white p-4 shadow-sm sm:p-10">
        <div className="-mb-4 flex justify-between">
          <BackLink />
          <button
            type="button"
            aria-label="Delete session"
            title="Delete session"
            onClick={deleteSession}
            className={trashButtonClass}
          >
            <TrashIcon />
          </button>
        </div>

        {/* The popup can add locations, so the list is loaded again when it closes. */}
        <SessionDetails session={session} onSave={saveDetails} locationsKey={isAddingClimb} />

        <section aria-label="General notes">
          <h2 className="mb-2 text-xl font-bold">General notes</h2>
          <BlockList
            sessionId={session.id}
            sessionClimbId={null}
            blocks={session.blocks}
            sections={sections}
            newBlockId={newBlockId}
            actions={blockActions}
          />
        </section>

        {session.climbs.map((entry) => (
          <SessionClimbCard
            key={entry.id}
            entry={entry}
            sessionId={session.id}
            sessionDate={session.date}
            onSave={(request) => saveEntry(entry.id, request)}
            onReopenProject={() => void reopenProject(entry)}
            onRemove={() => removeClimb(entry)}
          >
            <BlockList
              sessionId={session.id}
              sessionClimbId={entry.id}
              blocks={entry.blocks}
              sections={sections}
              newBlockId={newBlockId}
              actions={blockActions}
            />
          </SessionClimbCard>
        ))}

        <Button onClick={() => setIsAddingClimb(true)}>+ Add climb</Button>
      </article>

      {confirmation && (
        <ConfirmDialog
          title={confirmation.title}
          message={confirmation.message}
          confirmLabel={confirmation.confirmLabel}
          onConfirm={() => void run(confirmation.action)}
          onClose={() => setConfirmation(null)}
        />
      )}
      {isAddingClimb && (
        <AddClimbDialog
          climbs={climbs.filter((climb) => !inSession.has(climb.id))}
          preferences={initial.preferences}
          onAdd={addClimb}
          onClose={() => setIsAddingClimb(false)}
        />
      )}
    </>
  );
}

export default SessionPage;
