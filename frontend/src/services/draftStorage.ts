// The only code that reads or writes unsaved edits. sessionStorage outlives the editor
// (moving to another page, being signed out when the token expires) but not the tab.
// Keys name a record by id, and ids are never shared between users, so one user's
// drafts can't turn up in another's editor.
const PREFIX = "ascend.draft.";

export interface Draft<T> {
  // What the server had when the edit was made, to tell whether it has changed since.
  base: T;
  value: T;
}

export function getDraft<T>(key: string): Draft<T> | null {
  const stored = sessionStorage.getItem(PREFIX + key);
  return stored === null ? null : (JSON.parse(stored) as Draft<T>);
}

export function setDraft<T>(key: string, draft: Draft<T>): void {
  try {
    sessionStorage.setItem(PREFIX + key, JSON.stringify(draft));
  } catch {
    // Storage is full. The edit is still in the editor and still being saved.
  }
}

export function clearDraft(key: string): void {
  sessionStorage.removeItem(PREFIX + key);
}
