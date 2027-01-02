import { useState, type ReactNode } from "react";
import { ATTEMPTS_RULES, HIGH_POINT_RULES } from "../../config";
import { useAutosave } from "../../hooks/useAutosave";
import type { SessionClimb, UpdateSessionClimbRequest } from "../../types/session";
import BetaMapPreview from "../betaMap/BetaMapPreview";
import ProjectBadge from "../climbs/ProjectBadge";
import { inputClass, trashButtonClass } from "../formStyles";
import { TrashIcon } from "../icons";
import Toggle from "../Toggle";
import SaveIndicator from "./SaveIndicator";

const stepButtonClass =
  "size-9 cursor-pointer rounded border border-charcoal-brown-300 text-lg hover:bg-charcoal-brown-50 disabled:cursor-default disabled:opacity-50";

interface SessionClimbCardProps {
  entry: SessionClimb;
  sessionId: number;
  sessionDate: string;
  onSave: (request: UpdateSessionClimbRequest) => Promise<void>;
  onReopenProject: () => void;
  onRemove: () => void;
  // The climb's notes.
  children: ReactNode;
}

// One climb in a session: how it went, then its notes.
function SessionClimbCard({
  entry,
  sessionId,
  sessionDate,
  onSave,
  onReopenProject,
  onRemove,
  children,
}: SessionClimbCardProps) {
  const { climb } = entry;
  const { initial, status, error, schedule, flush } = useAutosave<UpdateSessionClimbRequest>({
    key: `sessionClimb.${entry.id}`,
    saved: { attempts: entry.attempts, sent: entry.sent, highPoint: entry.highPoint },
    save: onSave,
  });
  const [draft, setDraft] = useState({ ...initial, highPoint: initial.highPoint ?? "" });

  function update(changes: Partial<typeof draft>) {
    const next = { ...draft, ...changes };
    setDraft(next);
    schedule({ ...next, highPoint: next.highPoint.trim() || null });
  }

  function changeSent(sent: boolean) {
    // Sending takes at least one attempt.
    update({ sent, attempts: sent ? Math.max(draft.attempts, 1) : draft.attempts });
    void flush();
  }

  return (
    <section
      aria-label={climb.name}
      className={`flex flex-col gap-4 rounded-lg border border-l-4 border-charcoal-brown-200 p-4 ${
        draft.sent ? "border-l-frozen-water-600" : "border-l-amethyst-300"
      }`}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="min-w-0 text-xl font-bold wrap-break-word">{climb.name}</h2>
            <span className="font-semibold text-charcoal-brown-700">{climb.gradeRaw}</span>
            <ProjectBadge climb={climb} />
          </div>
          <p className="text-sm wrap-break-word text-charcoal-brown-600">
            {climb.discipline === "boulder" ? "Boulder" : "Route"}
            {climb.locationName && ` · ${climb.locationName}`}
          </p>
        </div>
        <button
          type="button"
          aria-label={`Remove ${climb.name} from this session`}
          title="Remove from this session"
          onClick={onRemove}
          className={trashButtonClass}
        >
          <TrashIcon />
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <div role="group" aria-label="Attempts" className="flex items-center gap-2">
          <span className="font-medium">Attempts</span>
          <button
            type="button"
            aria-label="One fewer attempt"
            disabled={draft.attempts <= (draft.sent ? 1 : 0)}
            onClick={() => update({ attempts: draft.attempts - 1 })}
            className={stepButtonClass}
          >
            −
          </button>
          <output aria-label="Number of attempts" className="min-w-8 text-center font-semibold">
            {draft.attempts}
          </output>
          <button
            type="button"
            aria-label="One more attempt"
            disabled={draft.attempts >= ATTEMPTS_RULES.max}
            onClick={() => update({ attempts: draft.attempts + 1 })}
            className={stepButtonClass}
          >
            +
          </button>
        </div>
        <Toggle label="Sent" checked={draft.sent} onChange={changeSent} />
        {climb.isProject && (
          <label className="flex min-w-48 flex-1 items-center gap-2 font-medium">
            <span className="shrink-0">High point</span>
            <input
              value={draft.highPoint}
              onChange={(e) => update({ highPoint: e.target.value })}
              onBlur={() => void flush()}
              maxLength={HIGH_POINT_RULES.maxLength}
              autoComplete="off"
              className={`${inputClass} w-full min-w-0`}
            />
          </label>
        )}
      </div>
      <SaveIndicator status={status} error={error} onRetry={() => void flush()} />

      {climb.projectStatus === "sent" && (
        <button
          type="button"
          onClick={onReopenProject}
          className="w-fit cursor-pointer text-sm text-periwinkle-600 hover:underline"
        >
          Reopen project
        </button>
      )}

      <BetaMapPreview climbId={climb.id} climbName={climb.name} sessionId={sessionId} date={sessionDate} />

      {children}
    </section>
  );
}

export default SessionClimbCard;
