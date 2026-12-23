import { useCallback, useEffect, useRef, useState } from "react";
import { AUTOSAVE_DELAY_MS } from "../config";
import { clearDraft, getDraft, setDraft } from "../services/draftStorage";

export type SaveStatus = "idle" | "saving" | "saved" | "error";

// Saves still running, including those of editors that have since gone away.
const runningSaves = new Set<Promise<unknown>>();

// Await this before loading data an editor may have just changed; otherwise the
// server could answer with the version from before the save.
export async function waitForSaves(): Promise<void> {
  await Promise.all(runningSaves);
}

// Makes waitForSaves wait for this too, whether or not it succeeds.
export async function trackSave<T>(save: Promise<T>): Promise<T> {
  const settled = save.catch(() => {});
  runningSaves.add(settled);
  try {
    return await save;
  } finally {
    runningSaves.delete(settled);
  }
}

function isSame<T extends object>(a: T, b: T): boolean {
  return (Object.keys(a) as (keyof T)[]).every((field) => a[field] === b[field]);
}

interface AutosaveOptions<T> {
  // Names the record; no two editors on the page may share one.
  key: string;
  // The record as last loaded from the server.
  saved: T;
  save: (value: T) => Promise<void>;
  // Combines a leftover draft with a record that has been changed elsewhere since.
  // Without it the server's version wins and the draft is dropped.
  merge?: (saved: T, draft: T) => T;
}

// The value to start editing from, given a draft left by an earlier visit.
function restore<T extends object>({ key, saved, merge }: AutosaveOptions<T>): T {
  const draft = getDraft<T>(key);
  if (draft === null || isSame(draft.value, saved)) {
    return saved;
  }
  if (isSame(draft.base, saved)) {
    return draft.value;
  }
  return merge ? merge(saved, draft.value) : saved;
}

// Saves a value shortly after the user stops changing it. Saves never overlap: a change
// made during one waits for it, so an older value can't arrive last and win.
//
// Until the server confirms a value it is also kept as a draft, which survives the editor.
// Editors must start from `initial`: the saved record, or a restored draft to be saved.
export function useAutosave<T extends object>(options: AutosaveOptions<T>) {
  const { key, save } = options;
  const [initial] = useState(() => restore(options));
  const [initialSaved] = useState(options.saved);
  const [status, setStatus] = useState<SaveStatus>("idle");
  const [error, setError] = useState("");
  const saveRef = useRef(save);
  const unsaved = useRef<{ value: T } | null>(null);
  const confirmed = useRef(options.saved);
  const isRunning = useRef(false);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => {
    saveRef.current = save;
  }, [save]);

  const saveUntilDone = useCallback(async () => {
    isRunning.current = true;
    try {
      while (unsaved.current) {
        const { value } = unsaved.current;
        unsaved.current = null;
        setStatus("saving");
        await saveRef.current(value).catch((err: unknown) => {
          unsaved.current ??= { value }; // keep it, unless there is a newer one
          throw err;
        });
        confirmed.current = value;
        if (unsaved.current) {
          setDraft(key, { base: value, value: (unsaved.current as { value: T }).value });
        }
        setStatus("saved");
      }
      clearDraft(key);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save.");
      setStatus("error");
    } finally {
      isRunning.current = false;
    }
  }, [key]);

  // Saves now whatever hasn't been saved yet. Also used to retry after an error.
  const flush = useCallback(async () => {
    window.clearTimeout(timer.current);
    // If a save is running, it picks up the latest value when it finishes.
    if (isRunning.current || !unsaved.current) {
      return;
    }
    await trackSave(saveUntilDone());
  }, [saveUntilDone]);

  const schedule = useCallback(
    (value: T) => {
      unsaved.current = { value };
      setDraft(key, { base: confirmed.current, value });
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => void flush(), AUTOSAVE_DELAY_MS);
    },
    [key, flush],
  );

  useEffect(() => {
    if (isSame(initial, initialSaved)) {
      clearDraft(key); // none, or one that no longer applies
    } else {
      schedule(initial);
    }

    // Closing or reloading the tab can cut a save off, so have the browser ask first.
    function handleBeforeUnload(event: BeforeUnloadEvent) {
      if (unsaved.current || isRunning.current) {
        event.preventDefault();
        void flush();
      }
    }
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
      void flush(); // moving to another page in the app
    };
  }, [key, initial, initialSaved, schedule, flush]);

  return { initial, status, error, schedule, flush };
}
