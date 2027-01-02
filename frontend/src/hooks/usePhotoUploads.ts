import { useCallback, useEffect, useRef, useSyncExternalStore } from "react";
import { compressPhoto } from "../utils/compressPhoto";
import { trackSave } from "./useAutosave";

export interface PhotoUpload {
  // Kept for retries, so a photo whose response got lost isn't added twice.
  id: string;
  file: File;
}

interface UploadState {
  progress: { current: number; total: number } | null; // null when nothing is uploading
  failed: (PhotoUpload & { error: string })[];
}

// One place that photos are added to. Kept outside React, because uploads carry on after
// the user moves to another page, and must still be there when they come back.
interface Queue {
  state: UploadState;
  notify: Set<() => void>;
  // Takes added photos while the place is on the page; otherwise they wait in undelivered.
  deliver: ((added: unknown) => void) | null;
  undelivered: unknown[];
}

const queues = new Map<string, Queue>();

function getQueue(key: string): Queue {
  let queue = queues.get(key);
  if (!queue) {
    queue = { state: { progress: null, failed: [] }, notify: new Set(), deliver: null, undelivered: [] };
    queues.set(key, queue);
  }
  return queue;
}

function update(queue: Queue, changes: Partial<UploadState>) {
  queue.state = { ...queue.state, ...changes };
  queue.notify.forEach((notify) => notify());
}

// Hands over the photos that are waiting, and then each new one until the returned function is called.
function receive(queue: Queue, deliver: (added: unknown) => void): () => void {
  queue.deliver = deliver;
  queue.undelivered.splice(0).forEach(deliver);
  return () => {
    queue.deliver = null;
  };
}

// Closing or reloading the tab would cut an upload off, so have the browser ask first.
window.addEventListener("beforeunload", (event) => {
  if ([...queues.values()].some(({ state }) => state.progress !== null)) {
    event.preventDefault();
  }
});

function useUploadState(queue: Queue): UploadState {
  return useSyncExternalStore(
    useCallback(
      (notify) => {
        queue.notify.add(notify);
        return () => queue.notify.delete(notify);
      },
      [queue],
    ),
    () => queue.state,
  );
}

// The key for photos of a climb itself.
export const climbUploadsKey = (climbId: number) => `climb.${climbId}`;

// Whether photos are being uploaded to a place, for something that has to wait for them.
export function useIsUploading(key: string): boolean {
  return useUploadState(getQueue(key)).progress !== null;
}

// Waits for all the uploads to these places. Returns whether any photos were added that the page
// may not be showing.
export async function settleUploads(keys: string[]): Promise<boolean> {
  const active = keys.map(getQueue).filter(({ state, undelivered }) => state.progress || undelivered.length > 0);
  await Promise.all(
    active.map(
      (queue) =>
        new Promise<void>((resolve) => {
          const check = () => {
            if (queue.state.progress === null) {
              queue.notify.delete(check);
              resolve();
            }
          };
          queue.notify.add(check);
          check();
        }),
    ),
  );
  return active.length > 0;
}

// Uploads photos one at a time. The key names the place they go; no two on a page may share one.
// onAdded may be given a photo that the page has already loaded.
export function usePhotoUploads<T>(
  key: string,
  upload: (photo: Blob, uploadId: string) => Promise<T>,
  onAdded: (added: T) => void,
) {
  const queue = getQueue(key);
  const { progress, failed } = useUploadState(queue);

  const onAddedRef = useRef(onAdded);
  useEffect(() => {
    onAddedRef.current = onAdded;
  }, [onAdded]);

  useEffect(() => receive(queue, (added) => onAddedRef.current(added as T)), [queue]);

  const dismiss = (id: string) => update(queue, { failed: queue.state.failed.filter((item) => item.id !== id) });

  async function start(uploads: PhotoUpload[]) {
    for (const [index, { id, file }] of uploads.entries()) {
      update(queue, { progress: { current: index + 1, total: uploads.length } });
      try {
        // Tracked, so a page that is opened meanwhile loads its data after this photo is in.
        const added = await trackSave(compressPhoto(file).then((photo) => upload(photo, id)));
        if (queue.deliver) {
          queue.deliver(added);
        } else {
          queue.undelivered.push(added);
        }
      } catch (err) {
        const error = err instanceof Error ? err.message : "Could not upload the photo.";
        update(queue, { failed: [...queue.state.failed, { id, file, error }] });
      }
    }
    update(queue, { progress: null });
  }

  function retry(failedUpload: PhotoUpload) {
    dismiss(failedUpload.id);
    void start([failedUpload]);
  }

  return { progress, failed, start, retry, dismiss };
}
