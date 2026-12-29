import { useRef, useState } from "react";
import { PHOTO_RULES } from "../../config";
import { usePhotoUploads } from "../../hooks/usePhotoUploads";
import { createUploadId } from "../../utils/uploadId";

interface AddPhotoButtonProps<T> {
  className: string;
  // Names the place photos are added to (see usePhotoUploads).
  uploadsKey: string;
  // Stores one photo, already shrunk; a thrown Error's message is shown to the user.
  upload: (photo: Blob, uploadId: string) => Promise<T>;
  // Shows the stored photo. It may be one that is already shown.
  onAdded: (added: T) => void;
  // How many more photos fit. At 0 the button is hidden, but not the uploads that failed.
  room?: number;
}

// Picks photos and uploads them, showing progress and any that failed.
function AddPhotoButton<T>({ className, uploadsKey, upload, onAdded, room = Infinity }: AddPhotoButtonProps<T>) {
  const inputRef = useRef<HTMLInputElement>(null);
  const { progress, failed, start, retry, dismiss } = usePhotoUploads(uploadsKey, upload, onAdded);
  const isUploading = progress !== null;
  const [isOverRoom, setIsOverRoom] = useState(false);

  function handlePick(input: HTMLInputElement) {
    const uploads = Array.from(input.files ?? [], (file) => ({ id: createUploadId(), file }));
    input.value = ""; // so picking the same file again counts as a change
    setIsOverRoom(uploads.length > room);
    if (uploads.length > 0) {
      void start(uploads.slice(0, room));
    }
  }

  return (
    <>
      {room > 0 && (
        <button
          type="button"
          disabled={isUploading}
          onClick={() => inputRef.current?.click()}
          className={`${className} cursor-pointer hover:bg-charcoal-brown-50 disabled:cursor-default disabled:opacity-60`}
        >
          + Photo
        </button>
      )}
      <input
        ref={inputRef}
        type="file"
        aria-label="Choose photos"
        accept={PHOTO_RULES.accept}
        multiple={room > 1}
        hidden
        onChange={(e) => handlePick(e.target)}
      />
      <span role="status" className="text-sm text-charcoal-brown-600 empty:hidden">
        {progress &&
          (progress.total === 1 ? "Uploading photo…" : `Uploading photo ${progress.current} of ${progress.total}…`)}
      </span>
      {isOverRoom && (
        <p role="alert" className="text-sm text-red-700">
          Not all the photos you chose fit, so the rest weren't added.
        </p>
      )}
      {failed.length > 0 && (
        <ul role="alert" className="flex w-full flex-col gap-1 text-sm text-red-700">
          {failed.map((item) => (
            <li key={item.id} className="wrap-break-word">
              {item.file.name} wasn't added: {item.error}{" "}
              <button
                type="button"
                disabled={isUploading}
                onClick={() => retry(item)}
                className="cursor-pointer font-semibold underline disabled:cursor-default disabled:opacity-60"
              >
                Retry
              </button>{" "}
              <button type="button" onClick={() => dismiss(item.id)} className="cursor-pointer underline">
                Dismiss
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

export default AddPhotoButton;
