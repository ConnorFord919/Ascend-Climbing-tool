import { useState } from "react";
import type { Photo } from "../../types/photo";
import Button from "../Button";
import ConfirmDialog from "../ConfirmDialog";
import AddPhotoButton from "./AddPhotoButton";
import PhotoThumbnail from "./PhotoThumbnail";

interface NotePhotosProps<T> {
  photos: Photo[];
  limit: number; // see PHOTO_LIMITS
  caption: string;
  // What to say before deleting one.
  deleteMessage: string;
  // Nothing can be added or deleted meanwhile.
  isBusy: boolean;
  onDelete: (photoId: number) => void;
  // These go to AddPhotoButton.
  uploadsKey: string;
  upload: (photo: Blob, uploadId: string) => Promise<T>;
  onAdded: (added: T) => void;
}

// The photos that go with one note, up to a limit.
function NotePhotos<T>({
  photos,
  limit,
  caption,
  deleteMessage,
  isBusy,
  onDelete,
  uploadsKey,
  upload,
  onAdded,
}: NotePhotosProps<T>) {
  const [deletingId, setDeletingId] = useState<number | null>(null);

  return (
    <>
      {photos.map((photo) => (
        <div key={photo.id} className="flex flex-col items-start gap-2">
          <PhotoThumbnail photo={photo} caption={caption} />
          <Button variant="link" onClick={() => setDeletingId(photo.id)} disabled={isBusy}>
            Delete photo
          </Button>
        </div>
      ))}
      <div className="flex flex-wrap items-center gap-2">
        <AddPhotoButton
          uploadsKey={uploadsKey}
          upload={upload}
          onAdded={onAdded}
          room={isBusy ? 0 : Math.max(limit - photos.length, 0)}
          className="rounded border border-dashed border-charcoal-brown-300 px-3 py-1 text-sm text-charcoal-brown-600"
        />
      </div>
      {deletingId !== null && (
        <ConfirmDialog
          title="Delete this photo?"
          message={deleteMessage}
          confirmLabel="Delete photo"
          onConfirm={() => onDelete(deletingId)}
          onClose={() => setDeletingId(null)}
        />
      )}
    </>
  );
}

export default NotePhotos;
